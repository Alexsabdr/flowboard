import { boxFromPoints, containsBox, containsPoint, union, type Box } from '@/geometry/box';
import { routeConnector } from '@/geometry/connector';
import { handleCursor, handlePoint, HANDLES, mapBox, resizeBox, type Handle } from '@/geometry/resize';
import { simplify } from '@/geometry/simplify';
import { GRID, snapToGrid, snapToShapes } from '@/geometry/snap';
import { boundsOf } from '@/geometry/box';
import { distance, type Vec } from '@/geometry/vec';
import { duplicate } from '@/model/clipboard';
import { createShape, isBlock, type End, type Shape, type ShapeKind, type ShapePatch } from '@/model/types';
import { HANDLE_SIZE, shapeBounds } from '@/render/draw';
import { boxOf } from '@/geometry/shapes';
import type { Editor } from './Editor';
import type { PointerInput, Tool, ToolName } from './types';

/** How far a press may wander before it counts as a drag rather than a click, in screen pixels. */
const DRAG_THRESHOLD = 3;

const selectionBox = (editor: Editor): Box | null => {
  const shapes = editor.selected();
  if (!shapes.length || (shapes.length === 1 && shapes[0].kind === 'connector')) return null;
  const area = union(shapes.map((s) => shapeBounds(s, editor.lookup)))!;
  const pad = 4 / editor.camera.zoom;
  return { x: area.x - pad, y: area.y - pad, w: area.w + pad * 2, h: area.h + pad * 2 };
};

function handleAt(editor: Editor, p: Vec): Handle | null {
  const box = selectionBox(editor);
  if (!box || editor.selected().some((s) => s.locked)) return null;
  const reach = (HANDLE_SIZE / 2 + 3) / editor.camera.zoom;
  return HANDLES.find((h) => distance(handlePoint(box, h), p) <= reach) ?? null;
}

function connectorEndAt(editor: Editor, p: Vec): { id: string; end: 'from' | 'to' } | null {
  const [only] = editor.selected();
  if (editor.selection.size !== 1 || only?.kind !== 'connector' || only.locked) return null;
  const route = routeConnector(only, editor.lookup);
  const reach = 8 / editor.camera.zoom;
  if (distance(route[0], p) <= reach) return { id: only.id, end: 'from' };
  if (distance(route[route.length - 1], p) <= reach) return { id: only.id, end: 'to' };
  return null;
}

/** An end of a line being dragged: it sticks to a shape under the pointer, otherwise stays free. */
function endAt(editor: Editor, p: Vec, other: string | null): End {
  const target = editor.blockAt(p, other);
  editor.target = target?.id ?? null;
  return { shape: target?.id ?? null, point: p };
}

export type Side = 'top' | 'right' | 'bottom' | 'left';
const SIDES: Side[] = ['top', 'right', 'bottom', 'left'];
/** Ports sit this far outside a shape, in screen pixels, so they never cover its edge. */
const PORT_OFFSET = 14;

/** The four "pull a line from here" dots around a hovered shape. */
export function portPoints(box: Box, zoom: number): Record<Side, Vec> {
  const d = PORT_OFFSET / zoom;
  return {
    top: { x: box.x + box.w / 2, y: box.y - d },
    right: { x: box.x + box.w + d, y: box.y + box.h / 2 },
    bottom: { x: box.x + box.w / 2, y: box.y + box.h + d },
    left: { x: box.x - d, y: box.y + box.h / 2 },
  };
}

function portAt(editor: Editor, p: Vec): { id: string; side: Side } | null {
  const shape = editor.ports ? editor.doc.get(editor.ports) : undefined;
  if (!shape || editor.selection.size > 1) return null;
  const points = portPoints(boxOf(shape), editor.camera.zoom);
  const side = SIDES.find((s) => distance(points[s], p) <= 7 / editor.camera.zoom);
  return side ? { id: shape.id, side } : null;
}

/**
 * A click on a port continues the diagram: a copy of the shape appears on that side, already connected,
 * ready for its text. A flowchart becomes click, type, click, type.
 */
function continueFrom(editor: Editor, id: string, side: Side) {
  const shape = editor.doc.get(id)!;
  const gap = 80;
  const x = side === 'right' ? shape.x + shape.w + gap : side === 'left' ? shape.x - shape.w - gap : shape.x;
  const y = side === 'bottom' ? shape.y + shape.h + gap : side === 'top' ? shape.y - shape.h - gap : shape.y;
  editor.history.transact(() => {
    const { id: _, text: __, z: ___, locked: ____, ...look } = shape;
    const next = editor.create(shape.kind, { ...look, x, y, text: '' });
    editor.create('connector', {
      from: { shape: id, point: { x: 0, y: 0 } },
      to: { shape: next, point: { x: 0, y: 0 } },
      route: editor.style.route,
    });
    editor.select([next]);
    editor.ports = null;
    editor.startEditing(next);
  });
}

type Drag =
  | { kind: 'none' }
  | { kind: 'pending'; start: Vec; screen: Vec; shape: Shape | null; additive: boolean; duplicate: boolean }
  | { kind: 'move'; start: Vec; originals: Shape[] }
  | { kind: 'resize'; handle: Handle; area: Box; offset: Vec; originals: Shape[] }
  | { kind: 'marquee'; start: Vec; base: Set<string> }
  | { kind: 'end'; id: string; end: 'from' | 'to' }
  | { kind: 'port'; id: string; side: Side; screen: Vec; moved: boolean };

function selectTool(editor: Editor): Tool {
  let drag: Drag = { kind: 'none' };

  const beginMove = (start: Vec, copy: boolean) => {
    editor.history.begin();
    let originals = editor.selected().filter((s) => !s.locked);
    if (copy && originals.length) {
      // Alt-drag leaves the originals and moves fresh copies
      const copies = duplicate(originals, { x: 0, y: 0 }, editor.topZ());
      editor.update(copies);
      editor.selection = new Set(copies.map((c) => c.id));
      originals = editor.selected();
    }
    drag = { kind: 'move', start, originals };
  };

  const move = (e: PointerInput, d: Extract<Drag, { kind: 'move' }>) => {
    let dx = e.world.x - d.start.x;
    let dy = e.world.y - d.start.y;
    // Shift keeps the move on one axis
    if (e.shift) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    const blocks = d.originals.filter((s) => s.kind !== 'connector');
    editor.guides = [];
    if (editor.settings.snap && !e.mod && blocks.length) {
      const area = union(blocks.map((s) => shapeBounds(s, editor.lookup)))!;
      const moved = { ...area, x: area.x + dx, y: area.y + dy };
      const view = { x: moved.x - 400, y: moved.y - 400, w: moved.w + 800, h: moved.h + 800 };
      const others = editor
        .shapesIn(view)
        .filter((s) => isBlock(s) && !editor.selection.has(s.id))
        .map((s) => shapeBounds(s, editor.lookup));
      const snap = snapToShapes(moved, others, 6 / editor.camera.zoom);
      // where no neighbour lines up, fall back to the grid
      const onX = snap.guides.some((g) => g.axis === 'x');
      const onY = snap.guides.some((g) => g.axis === 'y');
      dx += onX ? snap.dx : editor.settings.grid ? snapToGrid(moved.x, GRID / 2) - moved.x : 0;
      dy += onY ? snap.dy : editor.settings.grid ? snapToGrid(moved.y, GRID / 2) - moved.y : 0;
      editor.guides = snap.guides;
    }
    editor.update(
      d.originals.map((s) => {
        if (s.kind !== 'connector') return { id: s.id, fields: { x: s.x + dx, y: s.y + dy } };
        const shift = (end: End): End =>
          end.shape ? end : { shape: null, point: { x: end.point.x + dx, y: end.point.y + dy } };
        return { id: s.id, fields: { from: shift(s.from), to: shift(s.to) } };
      }),
    );
  };

  const resize = (e: PointerInput, d: Extract<Drag, { kind: 'resize' }>) => {
    const pointer = { x: e.world.x - d.offset.x, y: e.world.y - d.offset.y };
    const keepRatio = e.shift || d.originals.length > 1 || d.originals.some((s) => s.kind === 'path');
    // with the grid on, the dragged edge lands on a grid line, so sizes come out round
    const snapped =
      editor.settings.grid && editor.settings.snap && !e.mod
        ? { x: snapToGrid(pointer.x, GRID / 2), y: snapToGrid(pointer.y, GRID / 2) }
        : pointer;
    const next = resizeBox(d.area, d.handle, snapped, { keepRatio, fromCenter: e.alt });
    editor.update(
      d.originals
        .filter((s) => s.kind !== 'connector')
        .map((s) => {
          const bounds = shapeBounds(s, editor.lookup);
          const box = mapBox(bounds, d.area, next);
          if (s.kind !== 'path') return { id: s.id, fields: { x: box.x, y: box.y, w: box.w, h: box.h } };
          // a pen stroke scales its points; its origin is its bounds' corner
          const sx = bounds.w ? box.w / bounds.w : 1;
          const sy = bounds.h ? box.h / bounds.h : 1;
          const points = s.points.map((p) => ({ x: (s.x + p.x - bounds.x) * sx, y: (s.y + p.y - bounds.y) * sy }));
          return { id: s.id, fields: { x: box.x, y: box.y, w: box.w, h: box.h, points } };
        }),
    );
  };

  return {
    hover(e) {
      if (handleAt(editor, e.world)) return handleCursor[handleAt(editor, e.world)!];
      if (connectorEndAt(editor, e.world)) return 'crosshair';
      if (portAt(editor, e.world)) return 'crosshair';
      const shape = editor.shapeAt(e.world);
      editor.hover = shape?.id ?? null;
      if (shape && isBlock(shape) && !shape.locked) editor.ports = shape.id;
      else if (editor.ports) {
        // keep the ports while the pointer travels from the shape out to one of them
        const kept = editor.doc.get(editor.ports);
        const reach = (PORT_OFFSET + 12) / editor.camera.zoom;
        if (!kept || !containsPoint(boxOf(kept), e.world, reach)) editor.ports = null;
      }
      return shape ? (shape.locked ? 'default' : 'move') : 'default';
    },

    down(e) {
      const port = portAt(editor, e.world);
      if (port) {
        drag = { kind: 'port', ...port, screen: e.screen, moved: false };
        return;
      }
      const end = connectorEndAt(editor, e.world);
      if (end) {
        editor.history.begin();
        drag = { kind: 'end', ...end };
        return;
      }
      const handle = handleAt(editor, e.world);
      if (handle) {
        const box = selectionBox(editor)!;
        const pad = 4 / editor.camera.zoom;
        const area = { x: box.x + pad, y: box.y + pad, w: box.w - pad * 2, h: box.h - pad * 2 };
        const grip = handlePoint(area, handle);
        editor.history.begin();
        drag = {
          kind: 'resize',
          handle,
          area,
          offset: { x: e.world.x - grip.x, y: e.world.y - grip.y },
          originals: editor.selected(),
        };
        return;
      }
      const shape = editor.shapeAt(e.world) ?? null;
      // a press inside the selection's box moves the whole selection, even between its shapes
      const box = selectionBox(editor);
      const insideSelection = !shape && box && editor.selection.size > 1 && containsPoint(box, e.world);
      if (shape && !editor.selection.has(shape.id) && !e.shift) editor.select([shape.id]);
      drag = {
        kind: 'pending',
        start: e.world,
        screen: e.screen,
        shape: shape ?? (insideSelection ? editor.selected()[0] : null),
        additive: e.shift,
        duplicate: e.alt,
      };
    },

    move(e) {
      if (drag.kind === 'pending') {
        if (distance(drag.screen, e.screen) < DRAG_THRESHOLD) return;
        if (drag.shape) {
          if (drag.additive && !editor.selection.has(drag.shape.id))
            editor.select([...editor.selection, drag.shape.id]);
          beginMove(drag.start, drag.duplicate);
        } else {
          drag = { kind: 'marquee', start: drag.start, base: drag.additive ? new Set(editor.selection) : new Set() };
        }
      }
      switch (drag.kind) {
        case 'move':
          return move(e, drag);
        case 'resize':
          return resize(e, drag);
        case 'marquee': {
          const area = boxFromPoints(drag.start, e.world);
          editor.marquee = area;
          const inside = editor.shapesIn(area).filter((s) => containsBox(area, shapeBounds(s, editor.lookup)));
          editor.select([...drag.base, ...inside.map((s) => s.id)]);
          return;
        }
        case 'port': {
          if (!drag.moved && distance(drag.screen, e.screen) < DRAG_THRESHOLD) return;
          drag.moved = true;
          editor.draft = createShape('connector', 'draft', {
            from: { shape: drag.id, point: e.world },
            to: endAt(editor, e.world, drag.id),
            stroke: editor.style.stroke,
            route: editor.style.route,
            arrowEnd: true,
          });
          return;
        }
        case 'end': {
          const c = editor.doc.get(drag.id)!;
          const other = drag.end === 'from' ? c.to.shape : c.from.shape;
          editor.update([{ id: drag.id, fields: { [drag.end]: endAt(editor, e.world, other) } }]);
          return;
        }
      }
    },

    up(e) {
      if (drag.kind === 'pending') {
        // a plain click: toggle with Shift, otherwise select just this
        if (drag.shape && drag.additive) {
          const next = new Set(editor.selection);
          if (next.has(drag.shape.id)) next.delete(drag.shape.id);
          else next.add(drag.shape.id);
          editor.select(next);
        } else if (drag.shape) editor.select([drag.shape.id]);
        else if (!drag.additive) editor.select([]);
      }
      if (drag.kind === 'port') {
        const d = drag;
        drag = { kind: 'none' };
        editor.draft = null;
        if (!d.moved) continueFrom(editor, d.id, d.side);
        else {
          const to = endAt(editor, e.world, d.id);
          const line = editor.create('connector', {
            from: { shape: d.id, point: e.world },
            to,
            route: editor.style.route,
          });
          editor.select([line]);
        }
      }
      if (drag.kind === 'move' || drag.kind === 'resize' || drag.kind === 'end') editor.history.end();
      drag = { kind: 'none' };
      this.cancel();
    },

    cancel() {
      if (drag.kind === 'move' || drag.kind === 'resize' || drag.kind === 'end') {
        // Escape mid-drag puts everything back where it was
        editor.history.end();
        editor.undo();
      }
      drag = { kind: 'none' };
      editor.marquee = null;
      editor.guides = [];
      editor.target = null;
      editor.draft = null;
    },
  };
}

function handTool(editor: Editor): Tool {
  let last: Vec | null = null;
  return {
    hover: () => 'grab',
    down(e) {
      last = e.screen;
      editor.cursor = 'grabbing';
    },
    move(e) {
      if (!last) return;
      editor.panBy(e.screen.x - last.x, e.screen.y - last.y);
      last = e.screen;
    },
    up() {
      last = null;
      editor.cursor = 'grab';
    },
    cancel() {
      last = null;
    },
  };
}

const DEFAULT_SIZE: Partial<Record<ShapeKind, { w: number; h: number }>> = {
  rect: { w: 160, h: 96 },
  ellipse: { w: 140, h: 100 },
  diamond: { w: 140, h: 110 },
  note: { w: 168, h: 168 },
  text: { w: 200, h: 32 },
};

/** Rectangles, ellipses, diamonds, notes and text: drag out a box, or click for the default size. */
function boxTool(editor: Editor, kind: ShapeKind): Tool {
  let start: Vec | null = null;
  let startScreen: Vec | null = null;
  const boxFor = (e: PointerInput): Box => {
    let box = boxFromPoints(start!, e.world);
    if (e.shift) {
      const side = Math.max(box.w, box.h);
      box = {
        x: e.world.x < start!.x ? start!.x - side : start!.x,
        y: e.world.y < start!.y ? start!.y - side : start!.y,
        w: side,
        h: side,
      };
    }
    if (editor.settings.grid && editor.settings.snap && !e.mod) {
      const x = snapToGrid(box.x, GRID / 2);
      const y = snapToGrid(box.y, GRID / 2);
      box = { x, y, w: snapToGrid(box.x + box.w, GRID / 2) - x, h: snapToGrid(box.y + box.h, GRID / 2) - y };
    }
    return box;
  };
  return {
    hover: () => 'crosshair',
    down(e) {
      start = e.world;
      startScreen = e.screen;
    },
    move(e) {
      if (!start || !startScreen || distance(startScreen, e.screen) < DRAG_THRESHOLD) return;
      const { route: _, fontSize: __, ...look } = editor.style;
      // notes and text keep their own look; the other shapes take the current style
      editor.draft = createShape(
        kind,
        'draft',
        kind === 'note' || kind === 'text' ? boxFor(e) : { ...look, ...boxFor(e) },
      );
    },
    up(e) {
      if (!start || !startScreen) return;
      const size = DEFAULT_SIZE[kind]!;
      const dragged = distance(startScreen, e.screen) >= DRAG_THRESHOLD;
      let box = dragged ? boxFor(e) : { x: start.x - size.w / 2, y: start.y - size.h / 2, ...size };
      if (box.w < 12 || box.h < 12) box = { ...box, w: Math.max(box.w, size.w), h: Math.max(box.h, size.h) };
      editor.draft = null;
      start = null;
      const id = editor.create(kind, box);
      editor.toolDone();
      editor.select([id]);
      if (kind === 'text' || kind === 'note') editor.startEditing(id);
    },
    cancel() {
      start = null;
      editor.draft = null;
    },
  };
}

function penTool(editor: Editor): Tool {
  let points: Vec[] = [];
  return {
    hover: () => 'crosshair',
    down(e) {
      points = [e.world];
    },
    move(e) {
      if (!points.length) return;
      points.push(e.world);
      editor.draft = createShape('path', 'draft', {
        stroke: editor.style.stroke,
        strokeWidth: Math.max(editor.style.strokeWidth, 2.5),
        points,
      });
    },
    up() {
      if (!points.length) return;
      // drop the points that add nothing at this zoom: a stroke of 300 points syncs as 30
      const simple = simplify(points, 0.5 / editor.camera.zoom);
      const b = boundsOf(simple);
      editor.draft = null;
      points = [];
      editor.create('path', {
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        points: simple.map((p) => ({ x: p.x - b.x, y: p.y - b.y })),
      });
    },
    cancel() {
      points = [];
      editor.draft = null;
    },
  };
}

function connectorTool(editor: Editor): Tool {
  let from: End | null = null;
  let fromScreen: Vec | null = null;
  const draftFor = (to: End): ShapePatch => ({
    from: from!,
    to,
    stroke: editor.style.stroke,
    strokeWidth: editor.style.strokeWidth,
    dash: editor.style.dash,
    route: editor.style.route,
  });
  return {
    hover(e) {
      editor.target = editor.blockAt(e.world)?.id ?? null;
      return 'crosshair';
    },
    down(e) {
      from = endAt(editor, e.world, null);
      fromScreen = e.screen;
    },
    move(e) {
      if (!from) return;
      const to = endAt(editor, e.world, from.shape);
      editor.draft = createShape('connector', 'draft', draftFor(to));
    },
    up(e) {
      if (!from || !fromScreen) return;
      const to = endAt(editor, e.world, from.shape);
      const tooShort = distance(fromScreen, e.screen) < 12 && !to.shape;
      editor.draft = null;
      editor.target = null;
      if (!tooShort) {
        const id = editor.create('connector', draftFor(to));
        editor.toolDone();
        editor.select([id]);
      }
      from = null;
    },
    cancel() {
      from = null;
      editor.draft = null;
      editor.target = null;
    },
  };
}

export function createTools(editor: Editor): Record<ToolName, Tool> {
  return {
    select: selectTool(editor),
    hand: handTool(editor),
    rect: boxTool(editor, 'rect'),
    ellipse: boxTool(editor, 'ellipse'),
    diamond: boxTool(editor, 'diamond'),
    note: boxTool(editor, 'note'),
    text: boxTool(editor, 'text'),
    pen: penTool(editor),
    connector: connectorTool(editor),
  };
}
