import { describe, expect, it } from 'vitest';
import { duplicate, parse, serialize } from './clipboard';
import { createShape } from './types';

describe('clipboard', () => {
  it('round-trips shapes and ignores other text', () => {
    const shapes = [createShape('note', 'n', { text: 'Купить' })];
    expect(parse(serialize(shapes))).toEqual(shapes);
    expect(parse('просто текст')).toBeNull();
    expect(parse('{"a":1}')).toBeNull();
  });

  it('re-attaches connectors between copied shapes and frees the others', () => {
    const a = createShape('rect', 'a', { x: 0, y: 0 });
    const b = createShape('rect', 'b', { x: 300, y: 0 });
    const inside = createShape('connector', 'c1', {
      from: { shape: 'a', point: { x: 0, y: 0 } },
      to: { shape: 'b', point: { x: 0, y: 0 } },
    });
    const outside = createShape('connector', 'c2', {
      from: { shape: 'a', point: { x: 0, y: 0 } },
      to: { shape: 'zzz', point: { x: 500, y: 9 } },
    });
    let n = 0;
    const copies = duplicate([a, b, inside, outside], { x: 20, y: 20 }, 10, () => `new${n++}`);
    const byOld = Object.fromEntries(copies.map((c, i) => [['a', 'b', 'c1', 'c2'][i], c]));
    expect(byOld.c1.fields.from!.shape).toBe(byOld.a.id);
    expect(byOld.c1.fields.to!.shape).toBe(byOld.b.id);
    expect(byOld.c2.fields.to).toEqual({ shape: null, point: { x: 520, y: 29 } });
    expect(byOld.a.fields.x).toBe(20);
  });
});
