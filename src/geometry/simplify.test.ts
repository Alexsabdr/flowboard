import { describe, expect, it } from 'vitest';
import { simplify } from './simplify';

describe('simplify', () => {
  it('reduces a straight scribble to its ends', () => {
    const line = Array.from({ length: 50 }, (_, i) => ({ x: i, y: (i % 2) * 0.3 }));
    expect(simplify(line, 1)).toEqual([line[0], line[49]]);
  });

  it('keeps the corners of a shape', () => {
    const l = [
      ...Array.from({ length: 10 }, (_, i) => ({ x: 0, y: i * 10 })),
      ...Array.from({ length: 10 }, (_, i) => ({ x: (i + 1) * 10, y: 90 })),
    ];
    expect(simplify(l, 1)).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 90 },
      { x: 100, y: 90 },
    ]);
  });
});
