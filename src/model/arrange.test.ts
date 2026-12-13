import { describe, expect, it } from 'vitest';
import { align, distribute } from './arrange';
import { createShape } from './types';

const a = createShape('rect', 'a', { x: 0, y: 0, w: 100, h: 40 });
const b = createShape('rect', 'b', { x: 150, y: 60, w: 50, h: 80 });
const c = createShape('rect', 'c', { x: 400, y: 10, w: 20, h: 20 });

describe('arrange', () => {
  it('aligns to the edges and centres of the selection', () => {
    expect(align([a, b], 'left').map((m) => m.x)).toEqual([0, 0]);
    expect(align([a, b], 'right').map((m) => m.x)).toEqual([100, 150]);
    expect(align([a, b], 'middle').map((m) => m.y)).toEqual([50, 30]);
    expect(align([a], 'left')).toEqual([]);
  });

  it('spaces shapes evenly between the outermost two', () => {
    const moves = distribute([c, a, b], 'x');
    // total span 420, widths 170: two gaps of 125
    expect(moves.map((m) => [m.id, m.x])).toEqual([
      ['a', 0],
      ['b', 225],
      ['c', 400],
    ]);
  });
});
