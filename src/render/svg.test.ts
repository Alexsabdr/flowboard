import { describe, expect, it } from 'vitest';
import { createShape } from '@/model/types';
import { LIGHT } from './palette';
import { toSvg } from './svg';

describe('toSvg', () => {
  const box = createShape('rect', 'a', { x: 0, y: 0, w: 100, h: 60, text: 'Склад & <логистика>' });
  const other = createShape('ellipse', 'b', { x: 300, y: 0, w: 100, h: 60 });
  const line = createShape('connector', 'c', {
    from: { shape: 'a', point: { x: 0, y: 0 } },
    to: { shape: 'b', point: { x: 0, y: 0 } },
    text: 'да',
  });
  const all = [box, other, line];
  const lookup = (id: string) => all.find((s) => s.id === id);

  it('frames everything with a margin and escapes text', () => {
    const svg = toSvg(all, lookup, LIGHT);
    expect(svg).toContain('viewBox="-32 -32 464 124"');
    expect(svg).toContain('>Склад &amp;<');
    expect(svg).toContain('>&lt;логистика&gt;<');
    expect(svg).toContain('<ellipse');
    expect(svg.match(/<polygon/g)).toHaveLength(1); // the arrow head
    expect(svg).toContain('>да</text>');
  });

  it('is a valid XML document', () => {
    const doc = new DOMParser().parseFromString(toSvg(all, lookup, LIGHT), 'image/svg+xml');
    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.documentElement.tagName).toBe('svg');
  });
});
