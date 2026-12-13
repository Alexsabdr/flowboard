import { describe, expect, it } from 'vitest';
import { mapBox, resizeBox } from './resize';

const box = { x: 100, y: 100, w: 200, h: 100 };

describe('resizeBox', () => {
  it('moves only the dragged sides', () => {
    expect(resizeBox(box, 'e', { x: 350, y: 999 })).toEqual({ x: 100, y: 100, w: 250, h: 100 });
    expect(resizeBox(box, 'nw', { x: 50, y: 80 })).toEqual({ x: 50, y: 80, w: 250, h: 120 });
  });

  it('flips instead of going negative, and keeps a minimum size', () => {
    expect(resizeBox(box, 'e', { x: 40, y: 0 })).toEqual({ x: 40, y: 100, w: 60, h: 100 });
    expect(resizeBox(box, 'e', { x: 101, y: 0 }).w).toBe(8);
  });

  it('keeps proportions with Shift', () => {
    const r = resizeBox(box, 'se', { x: 500, y: 120 }, { keepRatio: true });
    expect(r).toEqual({ x: 100, y: 100, w: 400, h: 200 });
    const side = resizeBox(box, 's', { x: 0, y: 300 }, { keepRatio: true });
    expect(side.w / side.h).toBeCloseTo(2);
    expect(side.x + side.w / 2).toBe(200);
  });

  it('grows from the centre with Alt', () => {
    expect(resizeBox(box, 'e', { x: 350, y: 0 }, { fromCenter: true })).toEqual({ x: 50, y: 100, w: 300, h: 100 });
  });
});

describe('mapBox', () => {
  it('scales a member of the selection with it', () => {
    expect(mapBox({ x: 150, y: 100, w: 50, h: 50 }, box, { x: 100, y: 100, w: 400, h: 200 })).toEqual({
      x: 200,
      y: 100,
      w: 100,
      h: 100,
    });
  });
});
