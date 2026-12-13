import { describe, expect, it } from 'vitest';
import { createShape } from '@/model/types';
import { hitShape } from './shapes';

describe('hitShape', () => {
  const rect = createShape('rect', 'r', { x: 0, y: 0, w: 100, h: 50 });

  it('hits a filled rectangle anywhere inside, and only near the frame of an empty one', () => {
    expect(hitShape(rect, { x: 50, y: 25 }, 4)).toBe(true);
    const frame = { ...rect, fill: 'transparent' };
    expect(hitShape(frame, { x: 50, y: 25 }, 4)).toBe(false);
    expect(hitShape(frame, { x: 2, y: 25 }, 4)).toBe(true);
    expect(hitShape(frame, { x: -3, y: 25 }, 4)).toBe(true);
    expect(hitShape(frame, { x: -6, y: 25 }, 4)).toBe(false);
  });

  it('follows the curve of an ellipse and the edges of a diamond', () => {
    const ellipse = createShape('ellipse', 'e', { x: 0, y: 0, w: 100, h: 100 });
    expect(hitShape(ellipse, { x: 50, y: 50 }, 2)).toBe(true);
    expect(hitShape(ellipse, { x: 5, y: 5 }, 2)).toBe(false); // a corner of the box, outside the circle

    const diamond = createShape('diamond', 'd', { x: 0, y: 0, w: 100, h: 100 });
    expect(hitShape(diamond, { x: 50, y: 50 }, 2)).toBe(true);
    expect(hitShape(diamond, { x: 10, y: 10 }, 2)).toBe(false);
  });

  it('hits a pen stroke and a connector near the line only', () => {
    const pen = createShape('path', 'p', {
      x: 100,
      y: 100,
      points: [
        { x: 0, y: 0 },
        { x: 50, y: 0 },
      ],
    });
    expect(hitShape(pen, { x: 125, y: 102 }, 2)).toBe(true);
    expect(hitShape(pen, { x: 125, y: 110 }, 2)).toBe(false);
    const line = createShape('connector', 'c');
    const route = [
      { x: 0, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 },
    ];
    expect(hitShape(line, { x: 50, y: 101 }, 3, route)).toBe(true);
    expect(hitShape(line, { x: 50, y: 50 }, 3, route)).toBe(false);
  });
});
