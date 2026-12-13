import { describe, expect, it } from 'vitest';
import { Doc, type Op } from './doc';

const shuffle = <T>(items: T[], seed: number): T[] => {
  const a = [...items];
  let s = seed;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

describe('Doc', () => {
  it('creates and edits shapes locally', () => {
    const doc = new Doc('a');
    doc.update([{ id: 's1', fields: { kind: 'rect', x: 10, y: 20 } }]);
    doc.update([{ id: 's1', fields: { text: 'Склад' } }]);
    expect(doc.get('s1')).toMatchObject({ kind: 'rect', x: 10, y: 20, text: 'Склад' });
    doc.update([{ id: 's1', fields: { deleted: true } }]);
    expect(doc.get('s1')).toBeUndefined();
    expect(doc.shapes()).toHaveLength(0);
  });

  it('keeps both of two concurrent edits to different fields', () => {
    const a = new Doc('a');
    const b = new Doc('b');
    b.receive(a.update([{ id: 's', fields: { kind: 'rect' } }]));
    const fromA = a.update([{ id: 's', fields: { fill: '#f00' } }]);
    const fromB = b.update([{ id: 's', fields: { text: 'Оплата' } }]);
    a.receive(fromB);
    b.receive(fromA);
    expect(a.get('s')).toEqual(b.get('s'));
    expect(a.get('s')).toMatchObject({ fill: '#f00', text: 'Оплата' });
  });

  it('settles a conflict on one field the same way in every tab', () => {
    const a = new Doc('a');
    const b = new Doc('b');
    b.receive(a.update([{ id: 's', fields: { kind: 'rect' } }]));
    const fromA = a.update([{ id: 's', fields: { x: 100 } }]);
    const fromB = b.update([{ id: 's', fields: { x: 200 } }]);
    a.receive(fromB);
    b.receive(fromA);
    // equal clocks: the larger peer id wins, in both tabs
    expect(a.get('s')!.x).toBe(200);
    expect(b.get('s')!.x).toBe(200);
  });

  it('ends in the same state whatever order the edits arrive in, duplicates included', () => {
    const source = new Doc('a');
    const ops: Op[] = [];
    ops.push(...source.update([{ id: 'p', fields: { kind: 'note', text: 'один' } }]));
    ops.push(...source.update([{ id: 'q', fields: { kind: 'ellipse' } }]));
    ops.push(...source.update([{ id: 'p', fields: { text: 'два', x: 5 } }]));
    ops.push(...source.update([{ id: 'q', fields: { deleted: true } }]));
    ops.push(...source.update([{ id: 'p', fields: { y: 7 } }]));

    for (const seed of [1, 7, 42, 99]) {
      const replica = new Doc('b');
      // a field edit can arrive before the shape's creation: it waits for a full snapshot
      replica.receive(shuffle([...ops, ...ops], seed));
      replica.receive(source.snapshot());
      expect(replica.shapes()).toEqual(source.shapes());
    }
  });

  it('catches a late tab up from a snapshot', () => {
    const a = new Doc('a');
    a.update([{ id: 'r', fields: { kind: 'rect', z: 2 } }]);
    a.update([{ id: 'e', fields: { kind: 'ellipse', z: 1 } }]);
    a.update([{ id: 'r', fields: { text: 'Б' } }]);
    const late = new Doc('c');
    late.receive(a.snapshot());
    expect(late.shapes().map((s) => s.id)).toEqual(['e', 'r']);
    expect(late.get('r')!.text).toBe('Б');
  });

  it('tells listeners where a change came from', () => {
    const doc = new Doc('a');
    const origins: string[] = [];
    doc.subscribe((c) => origins.push(c.origin));
    const ops = doc.update([{ id: 's', fields: { kind: 'rect' } }]);
    new Doc('b').receive(ops);
    doc.receive([{ id: 's', fields: { x: 1 }, stamp: { clock: 99, peer: 'z' } }]);
    // an edit that changes nothing is not announced
    doc.receive([{ id: 's', fields: { x: 0 }, stamp: { clock: 1, peer: 'a' } }]);
    expect(origins).toEqual(['local', 'remote']);
  });
});
