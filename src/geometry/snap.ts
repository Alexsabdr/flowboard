import type { Box } from './box';

export const GRID = 20;

export const snapToGrid = (v: number, grid = GRID) => Math.round(v / grid) * grid;

/** A guide line to draw while snapping: vertical at `x` or horizontal at `y`, spanning `from`–`to`. */
export interface Guide {
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
}

export interface SnapResult {
  dx: number;
  dy: number;
  guides: Guide[];
}

const lines = (b: Box, axis: 'x' | 'y') =>
  axis === 'x' ? [b.x, b.x + b.w / 2, b.x + b.w] : [b.y, b.y + b.h / 2, b.y + b.h];

/**
 * Smart guides: nudges a moving box so one of its edges or its centre lines up with an edge or centre of
 * another shape, if one is within `threshold`. Each axis snaps on its own, to the nearest candidate.
 */
export function snapToShapes(moving: Box, others: Box[], threshold: number): SnapResult {
  const result: SnapResult = { dx: 0, dy: 0, guides: [] };
  for (const axis of ['x', 'y'] as const) {
    let best: { delta: number; at: number } | null = null;
    for (const other of others) {
      for (const target of lines(other, axis)) {
        for (const line of lines(moving, axis)) {
          const delta = target - line;
          if (Math.abs(delta) <= threshold && (!best || Math.abs(delta) < Math.abs(best.delta)))
            best = { delta, at: target };
        }
      }
    }
    if (!best) continue;
    if (axis === 'x') result.dx = best.delta;
    else result.dy = best.delta;
    // the guide runs across every shape that shares the line, the moved one included
    const snapped = axis === 'x' ? { ...moving, x: moving.x + best.delta } : { ...moving, y: moving.y + best.delta };
    const sharing = [snapped, ...others].filter((b) => lines(b, axis).some((l) => Math.abs(l - best!.at) < 0.5));
    const span = sharing.flatMap((b) => (axis === 'x' ? [b.y, b.y + b.h] : [b.x, b.x + b.w]));
    result.guides.push({ axis, at: best.at, from: Math.min(...span), to: Math.max(...span) });
  }
  return result;
}
