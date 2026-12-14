import { describe, expect, it } from 'vitest';
import { Doc } from '@/model/doc';
import { Editor } from './Editor';
import type { PointerInput } from './types';

function setup() {
  const editor = new Editor(new Doc('me'));
  editor.setSize(1000, 700);
  editor.setCamera({ x: 0, y: 0, zoom: 1 });
  editor.setSettings({ grid: false, snap: false });
  return editor;
}

const at = (x: number, y: number, mods: Partial<PointerInput> = {}): PointerInput => ({
  screen: { x, y },
  world: { x, y },
  shift: false,
  alt: false,
  mod: false,
  button: 0,
  ...mods,
});

function drag(editor: Editor, from: [number, number], to: [number, number], mods: Partial<PointerInput> = {}) {
  editor.pointerDown(at(...from, mods));
  const steps = 5;
  for (let i = 1; i <= steps; i++) {
    const x = from[0] + ((to[0] - from[0]) * i) / steps;
    const y = from[1] + ((to[1] - from[1]) * i) / steps;
    editor.pointerMove(at(x, y, mods));
  }
  editor.pointerUp(at(...to, mods));
}

const click = (editor: Editor, x: number, y: number, mods: Partial<PointerInput> = {}) => {
  editor.pointerDown(at(x, y, mods));
  editor.pointerUp(at(x, y, mods));
};

const key = (code: string, extra: Partial<{ key: string; shift: boolean; mod: boolean }> = {}) => ({
  key: extra.key ?? code,
  code,
  shift: false,
  alt: false,
  mod: false,
  ...extra,
});

describe('Editor', () => {
  it('draws a rectangle by dragging and selects it', () => {
    const editor = setup();
    editor.setTool('rect');
    drag(editor, [100, 100], [300, 220]);
    const [shape] = editor.doc.shapes();
    expect(shape).toMatchObject({ kind: 'rect', x: 100, y: 100, w: 200, h: 120 });
    expect(editor.tool).toBe('select');
    expect([...editor.selection]).toEqual([shape.id]);
  });

  it('places a default-size shape on a click', () => {
    const editor = setup();
    editor.setTool('ellipse');
    click(editor, 400, 300);
    expect(editor.doc.shapes()[0]).toMatchObject({ x: 330, y: 250, w: 140, h: 100 });
  });

  it('moves the selection, and Escape mid-drag puts it back', () => {
    const editor = setup();
    const id = editor.create('rect', { x: 0, y: 0, w: 100, h: 100 });
    drag(editor, [50, 50], [150, 80]);
    expect(editor.doc.get(id)).toMatchObject({ x: 100, y: 30 });

    editor.pointerDown(at(150, 80));
    editor.pointerMove(at(400, 400));
    editor.keyDown(key('Escape'));
    expect(editor.doc.get(id)).toMatchObject({ x: 100, y: 30 });
  });

  it('undoes a whole drag in one step', () => {
    const editor = setup();
    const id = editor.create('rect', { x: 0, y: 0, w: 100, h: 100 });
    drag(editor, [50, 50], [250, 50]);
    editor.keyDown(key('KeyZ', { mod: true }));
    expect(editor.doc.get(id)!.x).toBe(0);
    editor.keyDown(key('KeyZ', { mod: true, shift: true }));
    expect(editor.doc.get(id)!.x).toBe(200);
  });

  it('selects with a marquee only what it covers', () => {
    const editor = setup();
    const a = editor.create('rect', { x: 100, y: 100, w: 50, h: 50 });
    editor.create('rect', { x: 400, y: 100, w: 50, h: 50 });
    drag(editor, [80, 80], [300, 300]);
    expect([...editor.selection]).toEqual([a]);
  });

  it('resizes from a handle', () => {
    const editor = setup();
    const id = editor.create('rect', { x: 100, y: 100, w: 100, h: 100 });
    editor.select([id]);
    // the bottom-right grip sits 4 px outside the shape
    drag(editor, [204, 204], [304, 254]);
    expect(editor.doc.get(id)).toMatchObject({ x: 100, y: 100, w: 200, h: 150 });
  });

  it('connects two shapes, and the line follows when one moves', () => {
    const editor = setup();
    const a = editor.create('rect', { x: 0, y: 0, w: 100, h: 100 });
    const b = editor.create('rect', { x: 400, y: 0, w: 100, h: 100 });
    editor.setTool('connector');
    drag(editor, [50, 50], [450, 50]);
    const line = editor.doc.shapes().find((s) => s.kind === 'connector')!;
    expect(line.from.shape).toBe(a);
    expect(line.to.shape).toBe(b);

    // deleting a shape takes its lines with it
    editor.select([b]);
    editor.keyDown(key('Delete'));
    expect(editor.doc.get(line.id)).toBeUndefined();
  });

  it('duplicates with Alt-drag and leaves the original', () => {
    const editor = setup();
    const id = editor.create('note', { x: 0, y: 0 });
    editor.select([id]);
    drag(editor, [50, 50], [350, 50], { alt: true });
    const shapes = editor.doc.shapes();
    expect(shapes).toHaveLength(2);
    expect(editor.doc.get(id)!.x).toBe(0);
    expect(shapes.find((s) => s.id !== id)!.x).toBe(300);
  });

  it('copies and pastes under the pointer', () => {
    const editor = setup();
    const id = editor.create('rect', { x: 0, y: 0, w: 100, h: 100, text: 'Склад' });
    editor.select([id]);
    const text = editor.copy()!;
    editor.pointerMove(at(600, 400));
    expect(editor.paste(text)).toBe(true);
    const copy = editor.selected()[0];
    expect(copy).toMatchObject({ x: 550, y: 350, text: 'Склад' });
    expect(editor.paste('не наши данные')).toBe(false);
  });

  it('snaps a moved shape to its neighbour and shows a guide', () => {
    const editor = setup();
    editor.setSettings({ snap: true });
    editor.create('rect', { x: 0, y: 0, w: 100, h: 100 });
    const b = editor.create('rect', { x: 300, y: 200, w: 100, h: 100 });
    editor.select([b]);
    editor.pointerDown(at(350, 250));
    editor.pointerMove(at(352, 160));
    editor.pointerMove(at(352, 153));
    // the top edge would be at 103: it snaps to the neighbour's bottom at 100
    expect(editor.doc.get(b)!.y).toBe(100);
    expect(editor.guides.length).toBeGreaterThan(0);
    editor.pointerUp(at(352, 153));
    expect(editor.guides).toEqual([]);
  });

  it('switches tools by key, whatever the keyboard layout', () => {
    const editor = setup();
    editor.keyDown(key('KeyR', { key: 'к' }));
    expect(editor.tool).toBe('rect');
    editor.keyDown(key('Escape'));
    expect(editor.tool).toBe('select');
  });

  it('removes an empty text box when editing ends', () => {
    const editor = setup();
    editor.setTool('text');
    click(editor, 100, 100);
    expect(editor.editing).not.toBeNull();
    editor.commitEditing();
    expect(editor.doc.shapes()).toHaveLength(0);
  });

  it('continues a diagram from a port: a connected copy on that side, ready for text', () => {
    const editor = setup();
    const a = editor.create('rect', { x: 0, y: 0, w: 100, h: 60, text: 'Шаг 1' });
    editor.pointerMove(at(50, 30));
    // the right port sits 14 px outside the right edge, at mid-height
    click(editor, 114, 30);
    const next = editor.selected()[0];
    expect(next).toMatchObject({ kind: 'rect', x: 180, y: 0, w: 100, text: '' });
    expect(editor.editing).toBe(next.id);
    const line = editor.doc.shapes().find((s) => s.kind === 'connector')!;
    expect([line.from.shape, line.to.shape]).toEqual([a, next.id]);
    // one undo takes back both the shape and its line
    editor.commitEditing();
    editor.undo();
    expect(editor.doc.shapes()).toHaveLength(1);
  });

  it('pulls a line from a port onto another shape', () => {
    const editor = setup();
    const a = editor.create('rect', { x: 0, y: 0, w: 100, h: 60 });
    const b = editor.create('ellipse', { x: 300, y: 0, w: 100, h: 60 });
    editor.pointerMove(at(50, 30));
    drag(editor, [114, 30], [350, 30]);
    const line = editor.doc.shapes().find((s) => s.kind === 'connector')!;
    expect([line.from.shape, line.to.shape]).toEqual([a, b]);
  });

  it('walks the shapes with Tab in reading order, lines skipped', () => {
    const editor = setup();
    const b = editor.create('rect', { x: 300, y: 0 });
    const c = editor.create('rect', { x: 0, y: 300 });
    const a = editor.create('rect', { x: 0, y: 0 });
    editor.create('connector', { from: { shape: a, point: { x: 0, y: 0 } }, to: { shape: b, point: { x: 0, y: 0 } } });
    const order = [1, 2, 3, 4].map(() => {
      editor.keyDown(key('Tab', { key: 'Tab' }));
      return [...editor.selection][0];
    });
    expect(order).toEqual([a, b, c, a]);
    editor.keyDown(key('Tab', { key: 'Tab', shift: true }));
    expect([...editor.selection]).toEqual([c]);
  });

  it("follows a peer's view until you move yourself", () => {
    const editor = setup();
    const peer = { id: 'p', name: 'Лиса', color: '#c2552d', cursor: null, selection: [], seenAt: 0 };
    editor.setPeers([{ ...peer, view: { x: 1000, y: 500, w: 2000, h: 1400 } }]);
    editor.follow('p');
    // our screen is 1000 px wide: their 2000-unit view fits at 50%
    expect(editor.camera).toEqual({ zoom: 0.5, x: 1000, y: 500 });
    editor.setPeers([{ ...peer, view: { x: 0, y: 0, w: 1000, h: 700 } }]);
    expect(editor.camera).toEqual({ zoom: 1, x: 0, y: 0 });
    editor.wheel({ x: 0, y: 0 }, 0, 10, false);
    expect(editor.getState().following).toBeNull();
  });

  it('keeps a locked tool after drawing, and pans with arrows when nothing is selected', () => {
    const editor = setup();
    editor.setTool('rect', true);
    click(editor, 100, 100);
    click(editor, 400, 100);
    expect(editor.tool).toBe('rect');
    expect(editor.doc.shapes()).toHaveLength(2);
    editor.setTool('select');
    editor.select([]);
    editor.keyDown(key('ArrowRight', { key: 'ArrowRight' }));
    expect(editor.camera.x).toBe(40);
  });

  it('resizes to the grid when it is on, and freely with Ctrl', () => {
    const editor = setup();
    editor.setSettings({ grid: true, snap: true });
    const id = editor.create('rect', { x: 100, y: 100, w: 100, h: 100 });
    editor.select([id]);
    drag(editor, [204, 204], [287, 263]);
    expect(editor.doc.get(id)).toMatchObject({ w: 180, h: 160 });
    drag(editor, [284, 264], [297, 271], { mod: true });
    expect(editor.doc.get(id)).toMatchObject({ w: 193, h: 167 });
  });

  it('does not delete a locked shape', () => {
    const editor = setup();
    const locked = editor.create('rect', { locked: true });
    const free = editor.create('rect', { x: 300 });
    editor.selectAll();
    editor.keyDown(key('Delete'));
    expect(editor.doc.get(locked)).toBeDefined();
    expect(editor.doc.get(free)).toBeUndefined();
  });

  it('drops a half-drawn shape on Escape', () => {
    const editor = setup();
    editor.setTool('pen');
    editor.pointerDown(at(10, 10));
    editor.pointerMove(at(80, 40));
    expect(editor.draft).not.toBeNull();
    editor.keyDown(key('Escape'));
    editor.pointerUp(at(80, 40));
    expect(editor.draft).toBeNull();
    expect(editor.doc.shapes()).toHaveLength(0);
  });

  it('fits the board when a remembered view would show nothing', () => {
    const editor = new Editor(new Doc('me'));
    editor.create('rect', { x: 0, y: 0, w: 100, h: 100 });
    editor.restoreCamera({ x: 5000, y: 5000, zoom: 1 });
    editor.setSize(375, 700);
    expect(editor.shapesIn(editor.view())).toHaveLength(1);
  });

  it('turns pasted text into a sticky, and a list into one sticky per line', () => {
    const editor = setup();
    editor.pointerMove(at(500, 300));
    expect(editor.pasteText('Позвонить клиенту')).toBe(true);
    expect(editor.selected()[0]).toMatchObject({ kind: 'note', text: 'Позвонить клиенту', x: 416, y: 216 });
    editor.pasteText('- первое\n2. второе\n\n• третье');
    expect(editor.selected().map((s) => s.text)).toEqual(['первое', 'второе', 'третье']);
    editor.undo();
    expect(editor.doc.shapes()).toHaveLength(1);
    expect(editor.pasteText('   ')).toBe(false);
  });
});
