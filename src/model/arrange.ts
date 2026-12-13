import { union } from '@/geometry/box';
import { boxOf } from '@/geometry/shapes';
import type { Shape } from './types';

export type Align = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';

type Move = { id: string; x: number; y: number };

/** Lines the selection up on one edge or centre of the box around all of it. */
export function align(shapes: Shape[], how: Align): Move[] {
  const area = union(shapes.map(boxOf));
  if (!area || shapes.length < 2) return [];
  return shapes.map((s) => {
    switch (how) {
      case 'left':
        return { id: s.id, x: area.x, y: s.y };
      case 'center':
        return { id: s.id, x: area.x + (area.w - s.w) / 2, y: s.y };
      case 'right':
        return { id: s.id, x: area.x + area.w - s.w, y: s.y };
      case 'top':
        return { id: s.id, x: s.x, y: area.y };
      case 'middle':
        return { id: s.id, x: s.x, y: area.y + (area.h - s.h) / 2 };
      case 'bottom':
        return { id: s.id, x: s.x, y: area.y + area.h - s.h };
    }
  });
}

/** Equal gaps between neighbours; the two outermost shapes stay where they are. */
export function distribute(shapes: Shape[], axis: 'x' | 'y'): Move[] {
  if (shapes.length < 3) return [];
  const size = axis === 'x' ? 'w' : 'h';
  const sorted = [...shapes].sort((a, b) => a[axis] - b[axis]);
  const first = sorted[0];
  const last = sorted.at(-1)!;
  const total = last[axis] + last[size] - first[axis];
  const gap = (total - sorted.reduce((sum, s) => sum + s[size], 0)) / (sorted.length - 1);
  let at = first[axis];
  return sorted.map((s) => {
    const move = { id: s.id, x: s.x, y: s.y, [axis]: at };
    at += s[size] + gap;
    return move;
  });
}
