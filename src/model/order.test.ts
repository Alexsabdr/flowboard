import { describe, expect, it } from 'vitest';
import { reorder } from './order';
import { createShape } from './types';

const stack = (...ids: string[]) => ids.map((id, i) => createShape('rect', id, { z: i }));
const order = (shapes: ReturnType<typeof stack>, changes: { id: string; z: number }[]) => {
  const z = new Map(changes.map((c) => [c.id, c.z]));
  return [...shapes].sort((a, b) => (z.get(a.id) ?? a.z) - (z.get(b.id) ?? b.z)).map((s) => s.id);
};

describe('reorder', () => {
  const shapes = stack('a', 'b', 'c', 'd');

  it('brings to front and sends to back, keeping the chosen order', () => {
    expect(order(shapes, reorder(shapes, new Set(['a', 'b']), 'front'))).toEqual(['c', 'd', 'a', 'b']);
    expect(order(shapes, reorder(shapes, new Set(['d', 'c']), 'back'))).toEqual(['c', 'd', 'a', 'b']);
  });

  it('steps one shape forward or backward', () => {
    expect(order(shapes, reorder(shapes, new Set(['a']), 'forward'))).toEqual(['b', 'a', 'c', 'd']);
    expect(order(shapes, reorder(shapes, new Set(['d']), 'backward'))).toEqual(['a', 'b', 'd', 'c']);
    expect(order(shapes, reorder(shapes, new Set(['b']), 'backward'))).toEqual(['b', 'a', 'c', 'd']);
  });

  it('changes nothing when there is nowhere to go', () => {
    expect(reorder(shapes, new Set(['d']), 'forward')).toEqual([]);
    expect(reorder(shapes, new Set(), 'front')).toEqual([]);
  });
});
