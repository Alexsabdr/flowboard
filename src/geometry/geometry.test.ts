import { describe, expect, it } from 'vitest';
import { boxFromPoints, containsBox, intersects, union } from './box';
import { distanceToSegment } from './vec';

describe('geometry', () => {
  it('builds a box from corners in any order', () => {
    expect(boxFromPoints({ x: 10, y: 20 }, { x: 4, y: 2 })).toEqual({ x: 4, y: 2, w: 6, h: 18 });
  });

  it('unites, intersects and contains boxes', () => {
    const a = { x: 0, y: 0, w: 10, h: 10 };
    const b = { x: 20, y: 5, w: 5, h: 20 };
    expect(union([a, b])).toEqual({ x: 0, y: 0, w: 25, h: 25 });
    expect(union([])).toBeNull();
    expect(intersects(a, b)).toBe(false);
    expect(intersects(a, { x: 9, y: 9, w: 5, h: 5 })).toBe(true);
    expect(containsBox({ x: -1, y: -1, w: 12, h: 12 }, a)).toBe(true);
    expect(containsBox(a, { x: 5, y: 5, w: 6, h: 1 })).toBe(false);
  });

  it('measures the distance to a segment, clamped to its ends', () => {
    expect(distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(3);
    expect(distanceToSegment({ x: 13, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(5);
    expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBe(5);
  });
});
