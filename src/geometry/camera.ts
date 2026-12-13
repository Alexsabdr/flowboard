import type { Box } from './box';
import type { Vec } from './vec';

/** What part of the sheet the screen shows: the sheet point at the screen's top-left, and the zoom. */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;

export const toWorld = (c: Camera, p: Vec): Vec => ({ x: c.x + p.x / c.zoom, y: c.y + p.y / c.zoom });
export const toScreen = (c: Camera, p: Vec): Vec => ({ x: (p.x - c.x) * c.zoom, y: (p.y - c.y) * c.zoom });

/** Zooms keeping the sheet point under `screen` where it is: the cursor stays on what it points at. */
export function zoomAt(c: Camera, screen: Vec, factor: number): Camera {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, c.zoom * factor));
  const anchor = toWorld(c, screen);
  return { zoom, x: anchor.x - screen.x / zoom, y: anchor.y - screen.y / zoom };
}

export const pan = (c: Camera, dx: number, dy: number): Camera => ({
  ...c,
  x: c.x - dx / c.zoom,
  y: c.y - dy / c.zoom,
});

/** The part of the sheet visible in a viewport of the given size. */
export const visibleBox = (c: Camera, width: number, height: number): Box => ({
  x: c.x,
  y: c.y,
  w: width / c.zoom,
  h: height / c.zoom,
});

/** A camera that shows `box` whole, centred, with a margin; never closer than 1:1, so a lone shape is not huge. */
export function fitBox(box: Box, width: number, height: number, margin = 64): Camera {
  const zoom = Math.min(
    1,
    Math.max(MIN_ZOOM, Math.min((width - margin * 2) / Math.max(box.w, 1), (height - margin * 2) / Math.max(box.h, 1))),
  );
  return { zoom, x: box.x + box.w / 2 - width / 2 / zoom, y: box.y + box.h / 2 - height / 2 / zoom };
}
