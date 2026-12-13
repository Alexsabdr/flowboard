import { describe, expect, it } from 'vitest';
import { findShapes } from './search';
import { createShape } from './types';

describe('findShapes', () => {
  const shapes = [
    createShape('note', 'c', { x: 0, y: 300, text: 'Ёжик в тумане' }),
    createShape('rect', 'b', { x: 400, y: 5, text: 'ежедневный отчёт' }),
    createShape('rect', 'a', { x: 0, y: 0, text: 'ЕЖЕНЕДЕЛЬНО' }),
    createShape('rect', 'z', { x: 0, y: 100, text: 'другое' }),
  ];

  it('ignores case and ё, and goes in reading order', () => {
    expect(findShapes(shapes, 'еж').map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });

  it('finds nothing for an empty query', () => {
    expect(findShapes(shapes, '  ')).toEqual([]);
  });
});
