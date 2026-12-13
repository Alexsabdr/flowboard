import { describe, expect, it } from 'vitest';
import { snapToGrid, snapToShapes } from './snap';

describe('snapping', () => {
  it('rounds to the grid', () => {
    expect(snapToGrid(29)).toBe(20);
    expect(snapToGrid(31)).toBe(40);
    expect(snapToGrid(-11)).toBe(-20);
  });

  it('lines a moving box up with the nearest edge or centre of another', () => {
    const other = { x: 0, y: 0, w: 100, h: 100 };
    // left edge 3 px right of the other's left edge, top 50 px away: only x snaps
    const r = snapToShapes({ x: 3, y: 150, w: 40, h: 40 }, [other], 6);
    expect(r.dx).toBe(-3);
    expect(r.dy).toBe(0);
    expect(r.guides).toEqual([{ axis: 'x', at: 0, from: 0, to: 190 }]);
  });

  it('matches centres too', () => {
    const r = snapToShapes({ x: 300, y: 28, w: 40, h: 40 }, [{ x: 0, y: 0, w: 100, h: 100 }], 6);
    // the moving centre is at 48, the other's at 50
    expect(r.dy).toBe(2);
  });

  it('does nothing when nothing is close', () => {
    expect(snapToShapes({ x: 500, y: 500, w: 10, h: 10 }, [{ x: 0, y: 0, w: 100, h: 100 }], 6)).toEqual({
      dx: 0,
      dy: 0,
      guides: [],
    });
  });
});
