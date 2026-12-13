import type { Box } from './box';
import type { Vec } from './vec';

/** The eight grips around a selection: n, ne, e… as on a compass. */
export type Handle = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

export const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

export function handlePoint(b: Box, h: Handle): Vec {
  const x = h.includes('w') ? b.x : h.includes('e') ? b.x + b.w : b.x + b.w / 2;
  const y = h.includes('n') ? b.y : h.includes('s') ? b.y + b.h : b.y + b.h / 2;
  return { x, y };
}

export const handleCursor: Record<Handle, string> = {
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
};

export interface ResizeOptions {
  /** Keep the proportions (Shift). */
  keepRatio?: boolean;
  /** Grow from the centre (Alt). */
  fromCenter?: boolean;
  min?: number;
}

/**
 * The box after dragging grip `h` from where it started to `pointer`. The opposite side stays put; dragging
 * past it flips the box rather than giving it a negative size.
 */
export function resizeBox(start: Box, h: Handle, pointer: Vec, opts: ResizeOptions = {}): Box {
  const min = opts.min ?? 8;
  let left = start.x;
  let right = start.x + start.w;
  let top = start.y;
  let bottom = start.y + start.h;
  const cx = start.x + start.w / 2;
  const cy = start.y + start.h / 2;

  if (h.includes('w')) left = pointer.x;
  if (h.includes('e')) right = pointer.x;
  if (h.includes('n')) top = pointer.y;
  if (h.includes('s')) bottom = pointer.y;

  if (opts.fromCenter) {
    if (h.includes('w')) right = 2 * cx - left;
    if (h.includes('e')) left = 2 * cx - right;
    if (h.includes('n')) bottom = 2 * cy - top;
    if (h.includes('s')) top = 2 * cy - bottom;
  }

  let x = Math.min(left, right);
  let y = Math.min(top, bottom);
  let w = Math.max(Math.abs(right - left), min);
  let hgt = Math.max(Math.abs(bottom - top), min);

  if (opts.keepRatio && start.w > 0 && start.h > 0) {
    const ratio = start.w / start.h;
    const sideOnly = h.length === 1;
    // a side grip drives the other dimension; a corner follows whichever moved further
    if (h === 'n' || h === 's' || (!sideOnly && hgt * ratio > w)) w = hgt * ratio;
    else hgt = w / ratio;
    if (opts.fromCenter) {
      x = cx - w / 2;
      y = cy - hgt / 2;
    } else {
      x = h.includes('w')
        ? left < right
          ? right - w
          : right
        : h.includes('e')
          ? right > left
            ? left
            : left - w
          : cx - w / 2;
      y = h.includes('n')
        ? top < bottom
          ? bottom - hgt
          : bottom
        : h.includes('s')
          ? bottom > top
            ? top
            : top - hgt
          : cy - hgt / 2;
    }
  }
  return { x, y, w, h: hgt };
}

/** Maps a shape's box from the selection's old box onto the new one: resizing several shapes at once. */
export function mapBox(shape: Box, from: Box, to: Box): Box {
  const sx = from.w ? to.w / from.w : 1;
  const sy = from.h ? to.h / from.h : 1;
  return { x: to.x + (shape.x - from.x) * sx, y: to.y + (shape.y - from.y) * sy, w: shape.w * sx, h: shape.h * sy };
}
