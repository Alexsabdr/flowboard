import { describe, expect, it } from 'vitest';
import { SpatialIndex } from './spatial';

describe('SpatialIndex', () => {
  it('finds shapes near an area, including ones spanning several cells', () => {
    const index = new SpatialIndex(100);
    index.set('a', { x: 10, y: 10, w: 20, h: 20 });
    index.set('b', { x: 500, y: 500, w: 20, h: 20 });
    index.set('wide', { x: -300, y: 40, w: 1000, h: 10 });
    expect([...index.query({ x: 0, y: 0, w: 50, h: 50 })].sort()).toEqual(['a', 'wide']);
    expect([...index.query({ x: 490, y: 490, w: 5, h: 5 })]).toEqual([]);
  });

  it('moves and forgets shapes', () => {
    const index = new SpatialIndex(100);
    index.set('a', { x: 10, y: 10, w: 20, h: 20 });
    index.set('a', { x: 900, y: 900, w: 20, h: 20 });
    expect(index.query({ x: 0, y: 0, w: 50, h: 50 }).size).toBe(0);
    index.delete('a');
    expect(index.query({ x: 890, y: 890, w: 50, h: 50 }).size).toBe(0);
  });

  it('stays fast with many shapes', () => {
    const index = new SpatialIndex();
    for (let i = 0; i < 20_000; i++)
      index.set(`s${i}`, { x: (i % 200) * 50, y: Math.floor(i / 200) * 50, w: 40, h: 40 });
    const start = performance.now();
    for (let i = 0; i < 1000; i++) index.query({ x: i * 7, y: i * 3, w: 10, h: 10 });
    expect(performance.now() - start).toBeLessThan(200);
  });
});
