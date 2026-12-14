import { containsBox, union, type Box } from '@/geometry/box';
import { fitBox, pan, toWorld, zoomAt, type Camera } from '@/geometry/camera';
import { routeConnector } from '@/geometry/connector';
import { boxOf, hitShape } from '@/geometry/shapes';
import type { Guide } from '@/geometry/snap';
import { SpatialIndex } from '@/geometry/spatial';
import type { Vec } from '@/geometry/vec';
import { align, distribute, type Align } from '@/model/arrange';
import { duplicate, parse, serialize } from '@/model/clipboard';
import type { Doc } from '@/model/doc';
import { History } from '@/model/history';
import { newId } from '@/model/ids';
import { reorder, type Reorder } from '@/model/order';
import { readingOrder as findReadingOrder } from '@/model/search';
import type { Peer } from '@/model/sync';
import { createShape, FILLS, INK, isBlock, type Shape, type ShapeKind, type ShapePatch } from '@/model/types';
import { shapeBounds, type GridStyle } from '@/render/draw';
import { createTools, portPoints } from './tools';
import type { KeyInput, PointerInput, Tool, ToolName } from './types';

export interface Style {
  stroke: string;
  fill: string;
  strokeWidth: number;
  dash: boolean;
  fontSize: number;
  route: Shape['route'];
}

export type SaveState = 'saved' | 'pending' | 'error';

export interface Settings {
  grid: boolean;
  snap: boolean;
  minimap: boolean;
  gridStyle: GridStyle;
}

/** What the React side shows: a new object whenever any of it changes, so it works with useSyncExternalStore. */
export interface EditorState {
  tool: ToolName;
  toolLocked: boolean;
  selection: Shape[];
  zoom: number;
  editing: string | null;
  /** Where the right-click menu is open, in screen pixels. */
  menu: Vec | null;
  /** The peer whose view this screen is following. */
  following: Peer | null;
  saveState: SaveState;
  /** A press-drag is under way: floating panels step aside. */
  dragging: boolean;
  canUndo: boolean;
  canRedo: boolean;
  settings: Settings;
  style: Style;
  count: number;
}

const TOOL_KEYS: Record<string, ToolName> = {
  KeyV: 'select',
  KeyH: 'hand',
  KeyR: 'rect',
  KeyO: 'ellipse',
  KeyD: 'diamond',
  KeyN: 'note',
  KeyT: 'text',
  KeyP: 'pen',
  KeyA: 'connector',
};

/**
 * Everything about using a board that is not drawing pixels or React: the camera, selection, tools,
 * keyboard, clipboard. Plain TypeScript, so a test can drive it with fake pointer events.
 */
export class Editor {
  readonly history: History;
  readonly index = new SpatialIndex();
  /** Connectors are not in the index: their bounds change whenever a shape they touch moves. */
  private connectors = new Set<string>();

  camera: Camera = { x: -120, y: -80, zoom: 1 };
  size = { width: 0, height: 0 };
  selection = new Set<string>();
  tool: ToolName = 'select';
  editing: string | null = null;
  hover: string | null = null;
  marquee: Box | null = null;
  guides: Guide[] = [];
  draft: Shape | null = null;
  target: string | null = null;
  /** The shape showing its four "pull a line" ports. */
  ports: string | null = null;
  menu: Vec | null = null;
  following: string | null = null;
  saveState: SaveState = 'saved';
  peers: Peer[] = [];
  pointer: Vec | null = null;
  cursor = 'default';
  settings: Settings = { grid: true, snap: true, minimap: true, gridStyle: 'dots' };
  style: Style = {
    stroke: INK.graphite,
    fill: FILLS.paper,
    strokeWidth: 1.5,
    dash: false,
    fontSize: 16,
    route: 'elbow',
  };

  /** Set by the canvas: gives the keyboard back to the board after typing. */
  private focusCanvas: (() => void) | null = null;

  setFocusTarget(focus: (() => void) | null) {
    this.focusCanvas = focus;
  }

  focus() {
    this.focusCanvas?.();
  }

  private tools: Record<ToolName, Tool>;
  private active: Tool | null = null;
  private spaceHeld = false;
  private renderListeners = new Set<() => void>();
  private stateListeners = new Set<() => void>();
  private state: EditorState | null = null;

  constructor(readonly doc: Doc) {
    this.history = new History(doc);
    this.tools = createTools(this);
    for (const s of doc.shapes()) this.reindex(s.id);
    doc.subscribe((change) => {
      for (const id of change.ids) this.reindex(id);
      // someone deleted what we had selected
      for (const id of [...this.selection]) if (!doc.get(id)) this.selection.delete(id);
      if (this.editing && !doc.get(this.editing)) this.editing = null;
      this.changed();
    });
  }

  // —— notifications ——————————————————————————————————————————————

  /** The canvas wants a new frame. */
  onRender(listener: () => void) {
    this.renderListeners.add(listener);
    return () => this.renderListeners.delete(listener);
  }

  subscribe = (listener: () => void) => {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  };

  getState = (): EditorState => {
    if (!this.state) {
      this.state = {
        tool: this.tool,
        toolLocked: this.toolLocked,
        selection: this.selected(),
        zoom: this.camera.zoom,
        editing: this.editing,
        dragging: this.active !== null,
        menu: this.menu,
        saveState: this.saveState,
        following: this.peers.find((p) => p.id === this.following) ?? null,
        canUndo: this.history.canUndo,
        canRedo: this.history.canRedo,
        settings: this.settings,
        style: this.style,
        count: this.doc.shapes().length,
      };
    }
    return this.state;
  };

  /** Only the picture changed: hover, marquee, a drag in progress. */
  render() {
    this.renderListeners.forEach((l) => l());
  }

  /** Something the toolbar or inspector shows changed too. */
  changed() {
    this.state = null;
    this.stateListeners.forEach((l) => l());
    this.render();
  }

  // —— shapes ——————————————————————————————————————————————————————

  private reindex(id: string) {
    const shape = this.doc.get(id);
    this.connectors.delete(id);
    this.index.delete(id);
    if (!shape) return;
    if (shape.kind === 'connector') this.connectors.add(id);
    else this.index.set(id, shapeBounds(shape, this.lookup));
  }

  lookup = (id: string) => this.doc.get(id);

  selected(): Shape[] {
    return this.doc.shapes().filter((s) => this.selection.has(s.id));
  }

  /** Shapes touching an area, bottom to top. */
  shapesIn(area: Box): Shape[] {
    const ids = this.index.query(area);
    for (const id of this.connectors) ids.add(id);
    // sort just the few found, rather than filtering the whole board's list
    const found: Shape[] = [];
    for (const id of ids) {
      const s = this.doc.get(id);
      if (s) found.push(s);
    }
    return found.sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : 1));
  }

  /** The topmost shape under a sheet point. Tolerance is a few screen pixels, whatever the zoom. */
  shapeAt(p: Vec, accept: (s: Shape) => boolean = () => true): Shape | undefined {
    const tolerance = 6 / this.camera.zoom;
    const near = this.shapesIn({ x: p.x - tolerance, y: p.y - tolerance, w: tolerance * 2, h: tolerance * 2 });
    for (let i = near.length - 1; i >= 0; i--) {
      const s = near[i];
      if (!accept(s)) continue;
      const route = s.kind === 'connector' ? routeConnector(s, this.lookup) : undefined;
      if (hitShape(s, p, tolerance, route)) return s;
    }
    return undefined;
  }

  portsToDraw(): Vec[] {
    const shape = this.ports && !this.active ? this.doc.get(this.ports) : undefined;
    return shape ? Object.values(portPoints(boxOf(shape), this.camera.zoom)) : [];
  }

  /** A shape a connector can stick to. */
  blockAt(p: Vec, except?: string | null) {
    return this.shapeAt(p, (s) => isBlock(s) && s.id !== except);
  }

  topZ() {
    return (this.doc.shapes().at(-1)?.z ?? 0) + 1;
  }

  /** A new shape with the current style, on top of everything. */
  create(kind: ShapeKind, patch: ShapePatch): string {
    const id = newId();
    const { route, fontSize, ...look } = this.style;
    const styled: ShapePatch =
      kind === 'note' || kind === 'text'
        ? {}
        : kind === 'path' || kind === 'connector'
          ? {
              stroke: look.stroke,
              strokeWidth: Math.max(look.strokeWidth, kind === 'path' ? 2.5 : 1.5),
              dash: look.dash,
              route,
            }
          : { ...look, fontSize };
    const base = createShape(kind, id, { ...styled, ...patch, z: this.topZ() });
    const { id: _, ...fields } = base;
    this.history.update([{ id, fields }]);
    return id;
  }

  update(patches: { id: string; fields: ShapePatch }[]) {
    this.history.update(patches);
  }

  // —— selection ———————————————————————————————————————————————————

  select(ids: Iterable<string>) {
    this.selection = new Set(ids);
    this.changed();
  }

  selectAll() {
    this.select(this.doc.shapes().map((s) => s.id));
  }

  /**
   * Tab walks through the shapes in reading order and keeps the chosen one in view: the board can be
   * explored without a mouse.
   */
  selectNext(step: 1 | -1) {
    const order = findReadingOrder(this.doc.shapes().filter((s) => s.kind !== 'connector'));
    if (!order.length) return;
    const [current] = this.selection;
    const i = order.findIndex((s) => s.id === current);
    const next = order[i === -1 ? (step > 0 ? 0 : order.length - 1) : (i + step + order.length) % order.length];
    this.select([next.id]);
    const b = shapeBounds(next, this.lookup);
    const view = {
      x: this.camera.x,
      y: this.camera.y,
      w: this.size.width / this.camera.zoom,
      h: this.size.height / this.camera.zoom,
    };
    if (!containsBox(view, b)) this.centerOn({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
  }

  deleteSelection() {
    // a locked shape is safe from a stray Delete: unlock it first
    const ids = new Set(
      this.selected()
        .filter((s) => !s.locked)
        .map((s) => s.id),
    );
    if (ids.size === 0) return;
    // lines attached to a deleted shape would point at nothing: they go with it
    for (const id of this.connectors) {
      const c = this.doc.get(id)!;
      if ((c.from.shape && ids.has(c.from.shape)) || (c.to.shape && ids.has(c.to.shape))) ids.add(id);
    }
    this.history.transact(() => this.update([...ids].map((id) => ({ id, fields: { deleted: true } }))));
    this.select([]);
  }

  /** Applies a style change to the selection and keeps it for the next shapes drawn. */
  applyStyle(patch: Partial<Style>) {
    this.style = { ...this.style, ...patch };
    const shapes = this.selected().filter((s) => !s.locked);
    if (shapes.length) {
      this.history.transact(() =>
        this.update(
          shapes.map((s) => {
            const fields: ShapePatch = { ...patch };
            // a sticky note keeps no border; a line has no fill
            if (s.kind === 'note' || s.kind === 'text') delete fields.stroke;
            if (s.kind === 'connector' || s.kind === 'path') delete fields.fill;
            if (s.kind !== 'connector') delete fields.route;
            return { id: s.id, fields };
          }),
        ),
      );
    }
    this.changed();
  }

  patchSelection(fields: ShapePatch) {
    const shapes = this.selected();
    if (shapes.length) this.history.transact(() => this.update(shapes.map((s) => ({ id: s.id, fields }))));
  }

  arrange(how: Reorder) {
    const changes = reorder(this.doc.shapes(), this.selection, how);
    if (changes.length) this.history.transact(() => this.update(changes.map(({ id, z }) => ({ id, fields: { z } }))));
  }

  align(how: Align | 'distribute-x' | 'distribute-y') {
    const shapes = this.selected().filter((s) => isBlock(s) && !s.locked);
    const moves =
      how === 'distribute-x'
        ? distribute(shapes, 'x')
        : how === 'distribute-y'
          ? distribute(shapes, 'y')
          : align(shapes, how);
    if (moves.length) this.history.transact(() => this.update(moves.map(({ id, x, y }) => ({ id, fields: { x, y } }))));
  }

  toggleLock() {
    const shapes = this.selected();
    const lock = !shapes.every((s) => s.locked);
    this.patchSelection({ locked: lock });
  }

  // —— clipboard ———————————————————————————————————————————————————

  copy(): string | null {
    const shapes = this.selected();
    return shapes.length ? serialize(shapes) : null;
  }

  /** Pastes shapes under the pointer if it is on the board, otherwise next to the originals. */
  paste(text: string): boolean {
    const shapes = parse(text);
    if (!shapes?.length) return false;
    const area = union(shapes.map((s) => shapeBounds(s, (id) => shapes.find((o) => o.id === id))))!;
    const offset = this.pointer
      ? { x: this.pointer.x - area.x - area.w / 2, y: this.pointer.y - area.y - area.h / 2 }
      : { x: 24, y: 24 };
    const copies = duplicate(shapes, offset, this.topZ());
    this.history.transact(() => this.update(copies));
    this.select(copies.map((c) => c.id));
    return true;
  }

  /**
   * Plain text from elsewhere becomes a sticky note under the pointer; a list of lines becomes a column
   * of notes, one per line — paste a list of ideas and they are ready to sort.
   */
  pasteText(text: string): boolean {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim())
      .filter(Boolean);
    if (!lines.length) return false;
    const at = this.pointer ?? this.toWorld({ x: this.size.width / 2, y: this.size.height / 2 });
    const items = lines.length > 1 && lines.length <= 30 ? lines : [text.trim().slice(0, 2000)];
    const ids = this.history.transact(() =>
      items.map((t, i) =>
        this.create('note', { x: at.x - 84 + (i % 5) * 188, y: at.y - 84 + Math.floor(i / 5) * 188, text: t }),
      ),
    );
    this.select(ids);
    return true;
  }

  duplicateSelection() {
    const shapes = this.selected();
    if (!shapes.length) return;
    const copies = duplicate(shapes, { x: 24, y: 24 }, this.topZ());
    this.history.transact(() => this.update(copies));
    this.select(copies.map((c) => c.id));
  }

  undo() {
    this.history.undo();
    this.changed();
  }

  redo() {
    this.history.redo();
    this.changed();
  }

  // —— camera ——————————————————————————————————————————————————————

  /** A camera remembered from the last visit: the board reopens where you left it, not fitted. */
  private restored = false;

  restoreCamera(camera: Camera) {
    this.camera = camera;
    this.restored = true;
  }

  view(): Box {
    return {
      x: this.camera.x,
      y: this.camera.y,
      w: this.size.width / this.camera.zoom,
      h: this.size.height / this.camera.zoom,
    };
  }

  setSize(width: number, height: number) {
    const first = this.size.width === 0 && width > 0 && !this.restored;
    this.size = { width, height };
    // a board opens showing all of itself, not wherever the sheet's origin happens to be
    if (first && this.doc.shapes().length) this.zoomToFit();
    // a remembered view from a wider screen may show nothing at all here (a phone): then fit too
    if (this.restored && this.size.width === width && this.doc.shapes().length && !this.shapesIn(this.view()).length)
      this.zoomToFit();
    this.render();
  }

  setCamera(camera: Camera) {
    this.camera = camera;
    this.changed();
  }

  toWorld(screen: Vec) {
    return toWorld(this.camera, screen);
  }

  zoomBy(factor: number, around?: Vec) {
    this.setCamera(zoomAt(this.camera, around ?? { x: this.size.width / 2, y: this.size.height / 2 }, factor));
  }

  zoomTo(zoom: number) {
    this.zoomBy(zoom / this.camera.zoom);
  }

  panBy(dx: number, dy: number) {
    this.setCamera(pan(this.camera, dx, dy));
  }

  zoomToFit() {
    const shapes = this.selection.size ? this.selected() : this.doc.shapes();
    const area = union(shapes.map((s) => shapeBounds(s, this.lookup)));
    if (area) this.setCamera(fitBox(area, this.size.width, this.size.height));
  }

  /** Brings a sheet point to the middle of the screen: the minimap and "find" use it. */
  centerOn(p: Vec) {
    const { zoom } = this.camera;
    this.setCamera({ zoom, x: p.x - this.size.width / 2 / zoom, y: p.y - this.size.height / 2 / zoom });
  }

  /** Right click: picks what is under the pointer (unless it is already selected) and opens the menu there. */
  openMenu(screen: Vec) {
    this.commitEditing();
    const shape = this.shapeAt(this.toWorld(screen));
    if (shape && !this.selection.has(shape.id)) this.selection = new Set([shape.id]);
    if (!shape) this.selection = new Set();
    this.menu = screen;
    this.changed();
  }

  closeMenu() {
    if (!this.menu) return;
    this.menu = null;
    this.changed();
  }

  setSaveState(state: SaveState) {
    if (state === this.saveState) return;
    this.saveState = state;
    this.changed();
  }

  // —— presence —————————————————————————————————————————————————————

  setPeers(peers: Peer[]) {
    this.peers = peers;
    const leader = peers.find((p) => p.id === this.following);
    if (this.following && !leader) this.following = null;
    // following: show the same middle of the board at the zoom that fits the same width
    if (leader?.view && this.size.width) {
      const zoom = Math.min(8, Math.max(0.1, this.size.width / leader.view.w));
      const cx = leader.view.x + leader.view.w / 2;
      const cy = leader.view.y + leader.view.h / 2;
      this.camera = { zoom, x: cx - this.size.width / 2 / zoom, y: cy - this.size.height / 2 / zoom };
    }
    this.changed();
  }

  follow(peer: string | null) {
    this.following = peer;
    const leader = this.peers.find((p) => p.id === peer);
    if (leader) this.setPeers(this.peers);
    else this.changed();
  }

  /** Any move of your own ends following: you have taken the wheel back. */
  private unfollow() {
    if (this.following) {
      this.following = null;
      this.changed();
    }
  }

  // —— input ———————————————————————————————————————————————————————

  /** A double-clicked tool stays in hand after drawing: ten stickers in a row without going back to the bar. */
  toolLocked = false;

  setTool(tool: ToolName, lock = false) {
    this.toolLocked = lock && tool !== 'select' && tool !== 'hand';
    this.active?.cancel();
    this.active = null;
    this.tool = tool;
    this.draft = null;
    if (tool !== 'select') {
      this.hover = null;
      this.ports = null;
    }
    this.changed();
  }

  /** A shape was just drawn: back to selecting, unless the tool is locked. */
  toolDone() {
    if (!this.toolLocked) this.setTool('select');
  }

  setSettings(patch: Partial<Settings>) {
    this.settings = { ...this.settings, ...patch };
    this.changed();
  }

  private toolFor(e: PointerInput): Tool {
    // middle button or held space pans with any tool
    if (e.button === 1 || this.spaceHeld) return this.tools.hand;
    return this.tools[this.tool];
  }

  pointerDown(e: PointerInput) {
    this.unfollow();
    this.commitEditing();
    this.menu = null;
    this.active = this.toolFor(e);
    this.active.down(e);
    this.changed();
  }

  pointerMove(e: PointerInput) {
    this.pointer = e.world;
    if (this.active) this.active.move(e);
    else this.cursor = (this.spaceHeld ? this.tools.hand : this.tools[this.tool]).hover?.(e) ?? 'default';
    this.render();
  }

  pointerUp(e: PointerInput) {
    const tool = this.active;
    this.active = null;
    tool?.up(e);
    this.changed();
  }

  /** Drops a press in progress without finishing it: a second finger came down. */
  cancelGesture() {
    this.active?.cancel();
    this.active = null;
    this.changed();
  }

  pointerLeave() {
    this.pointer = null;
    this.hover = null;
    this.ports = null;
    this.render();
  }

  get dragging() {
    return this.active !== null;
  }

  /** A trackpad pinch arrives as a wheel with Ctrl held; a plain wheel or two-finger swipe pans. */
  wheel(screen: Vec, dx: number, dy: number, mod: boolean) {
    this.unfollow();
    if (mod) this.zoomBy(Math.exp(-dy * 0.01), screen);
    else this.panBy(-dx, -dy);
  }

  /** Returns whether the key was used, so the caller can stop the browser's own handling. */
  keyDown(k: KeyInput): boolean {
    if (this.editing) return false;
    if (k.code === 'Space') {
      this.spaceHeld = true;
      this.cursor = 'grab';
      this.render();
      return true;
    }
    if (k.mod) {
      switch (k.code) {
        case 'KeyZ':
          if (k.shift) this.redo();
          else this.undo();
          return true;
        case 'KeyY':
          this.redo();
          return true;
        case 'KeyA':
          this.selectAll();
          return true;
        case 'KeyD':
          this.duplicateSelection();
          return true;
        case 'KeyL':
          this.toggleLock();
          return true;
        case 'BracketRight':
          this.arrange('front');
          return true;
        case 'BracketLeft':
          this.arrange('back');
          return true;
        case 'Digit0':
          this.zoomTo(1);
          return true;
        case 'Equal':
          this.zoomBy(1.25);
          return true;
        case 'Minus':
          this.zoomBy(0.8);
          return true;
      }
      return false;
    }
    if (k.key === 'Delete' || k.key === 'Backspace') {
      this.deleteSelection();
      return true;
    }
    if (k.key === 'Escape') {
      if (this.active) {
        this.active.cancel();
        this.active = null;
      } else if (this.tool !== 'select') this.setTool('select');
      else this.select([]);
      this.render();
      return true;
    }
    if (k.key === 'Tab') {
      this.selectNext(k.shift ? -1 : 1);
      return true;
    }
    if (k.key === 'Enter') {
      const [only] = this.selected();
      if (this.selection.size === 1 && only && !only.locked && only.kind !== 'path') this.startEditing(only.id);
      return true;
    }
    if (k.key.startsWith('Arrow')) {
      const step = k.shift ? 10 : 1;
      const dx = k.key === 'ArrowLeft' ? -step : k.key === 'ArrowRight' ? step : 0;
      const dy = k.key === 'ArrowUp' ? -step : k.key === 'ArrowDown' ? step : 0;
      const shapes = this.selected().filter((s) => !s.locked);
      if (shapes.length)
        this.history.transact(() =>
          this.update(
            shapes.map((s) => ({
              id: s.id,
              fields:
                s.kind === 'connector'
                  ? {
                      from: s.from.shape
                        ? s.from
                        : { shape: null, point: { x: s.from.point.x + dx, y: s.from.point.y + dy } },
                      to: s.to.shape ? s.to : { shape: null, point: { x: s.to.point.x + dx, y: s.to.point.y + dy } },
                    }
                  : { x: s.x + dx, y: s.y + dy },
            })),
          ),
        );
      // nothing selected: the arrows move the board instead
      if (!shapes.length) this.panBy(-dx * 40, -dy * 40);
      return true;
    }
    if (k.code === 'BracketRight') {
      this.arrange('forward');
      return true;
    }
    if (k.code === 'BracketLeft') {
      this.arrange('backward');
      return true;
    }
    if (k.shift && k.code === 'Digit1') {
      this.zoomToFit();
      return true;
    }
    if (!k.shift && !k.alt && TOOL_KEYS[k.code]) {
      this.setTool(TOOL_KEYS[k.code]);
      return true;
    }
    return false;
  }

  keyUp(k: KeyInput) {
    if (k.code === 'Space') {
      this.spaceHeld = false;
      this.cursor = 'default';
      this.render();
    }
  }

  // —— text ————————————————————————————————————————————————————————

  /** Opens the text editor on a shape. Everything typed until it closes is one undo step. */
  startEditing(id: string) {
    const shape = this.doc.get(id);
    if (!shape || shape.locked || shape.kind === 'path') return;
    this.commitEditing();
    this.history.begin();
    this.editing = id;
    this.select([id]);
  }

  /** Called on every keystroke: other tabs see the text as it is typed. */
  setText(id: string, text: string, height?: number) {
    const fields: ShapePatch = { text };
    const shape = this.doc.get(id);
    if (height !== undefined && shape && height > shape.h) fields.h = height;
    this.update([{ id, fields }]);
  }

  commitEditing() {
    const id = this.editing;
    if (!id) return;
    this.editing = null;
    const shape = this.doc.get(id);
    // a text box left empty was a misclick: it goes
    if (shape?.kind === 'text' && !shape.text.trim()) this.update([{ id, fields: { deleted: true } }]);
    this.history.end();
    this.changed();
  }
}
