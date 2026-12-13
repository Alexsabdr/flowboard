import { describe, expect, it } from 'vitest';
import { fitBox, MAX_ZOOM, toScreen, toWorld, zoomAt } from './camera';

describe('camera', () => {
  const camera = { x: 100, y: 50, zoom: 2 };

  it('converts between screen and sheet', () => {
    expect(toWorld(camera, { x: 20, y: 10 })).toEqual({ x: 110, y: 55 });
    expect(toScreen(camera, { x: 110, y: 55 })).toEqual({ x: 20, y: 10 });
  });

  it('keeps the point under the cursor in place while zooming', () => {
    const cursor = { x: 300, y: 200 };
    const before = toWorld(camera, cursor);
    const after = zoomAt(camera, cursor, 1.7);
    expect(toWorld(after, cursor).x).toBeCloseTo(before.x);
    expect(toWorld(after, cursor).y).toBeCloseTo(before.y);
    expect(zoomAt(camera, cursor, 1000).zoom).toBe(MAX_ZOOM);
  });

  it('fits a box in view without magnifying past 1:1', () => {
    const fit = fitBox({ x: 0, y: 0, w: 2000, h: 1000 }, 1000, 600);
    expect(fit.zoom).toBeCloseTo(0.436, 2);
    expect(fitBox({ x: 0, y: 0, w: 10, h: 10 }, 1000, 600).zoom).toBe(1);
  });
});
