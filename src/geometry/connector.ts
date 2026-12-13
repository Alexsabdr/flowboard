import type { End, Shape } from '@/model/types';
import { boundsOf, center, type Box } from './box';
import { boxOf } from './shapes';
import type { Vec } from './vec';

/** A small gap between an arrow's tip and the shape it points at, so the head stays readable. */
const GAP = 5;

/**
 * Where the ray from the shape's centre toward `target` leaves the shape's outline.
 * Each outline has its own formula: a box is left through a side, an ellipse along its curve,
 * a diamond through one of its edges (|x|/a + |y|/b = 1).
 */
export function borderPoint(shape: Shape, target: Vec, gap = GAP): Vec {
  const b = boxOf(shape);
  const c = center(b);
  const dx = target.x - c.x;
  const dy = target.y - c.y;
  if (dx === 0 && dy === 0) return c;
  const a = b.w / 2 + gap;
  const h = b.h / 2 + gap;
  let t: number;
  if (shape.kind === 'ellipse') t = 1 / Math.sqrt((dx * dx) / (a * a) + (dy * dy) / (h * h));
  else if (shape.kind === 'diamond') t = 1 / (Math.abs(dx) / a + Math.abs(dy) / h);
  else t = Math.min(dx === 0 ? Infinity : a / Math.abs(dx), dy === 0 ? Infinity : h / Math.abs(dy));
  return { x: c.x + dx * t, y: c.y + dy * t };
}

type Side = 'left' | 'right' | 'top' | 'bottom';

/** The side of a box that faces a point: elbow lines leave from the middle of it. */
function facingSide(b: Box, target: Vec): Side {
  const c = center(b);
  const dx = (target.x - c.x) / Math.max(b.w, 1);
  const dy = (target.y - c.y) / Math.max(b.h, 1);
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'bottom' : 'top';
}

function sidePoint(b: Box, side: Side, gap = GAP): Vec {
  const c = center(b);
  switch (side) {
    case 'left':
      return { x: b.x - gap, y: c.y };
    case 'right':
      return { x: b.x + b.w + gap, y: c.y };
    case 'top':
      return { x: c.x, y: b.y - gap };
    case 'bottom':
      return { x: c.x, y: b.y + b.h + gap };
  }
}

const horizontal = (s: Side) => s === 'left' || s === 'right';

export type ShapeLookup = (id: string) => Shape | undefined;

/** The point an end is aimed from: the shape's centre when attached, the point itself when free. */
function anchor(end: End, lookup: ShapeLookup): { point: Vec; shape: Shape | null } {
  const shape = end.shape ? lookup(end.shape) : undefined;
  return shape ? { point: center(boxOf(shape)), shape } : { point: end.point, shape: null };
}

/**
 * The polyline a connector is drawn along. Attached ends follow their shapes, so moving a box
 * re-routes every line touching it without any of those lines being edited.
 */
export function routeConnector(c: Pick<Shape, 'from' | 'to' | 'route'>, lookup: ShapeLookup): Vec[] {
  const from = anchor(c.from, lookup);
  const to = anchor(c.to, lookup);

  if (c.route === 'straight') {
    const a = from.shape ? borderPoint(from.shape, to.point) : from.point;
    const b = to.shape ? borderPoint(to.shape, from.point) : to.point;
    return [a, b];
  }

  const fromSide = from.shape ? facingSide(boxOf(from.shape), to.point) : null;
  const toSide = to.shape ? facingSide(boxOf(to.shape), from.point) : null;
  const a = from.shape && fromSide ? sidePoint(boxOf(from.shape), fromSide) : from.point;
  const b = to.shape && toSide ? sidePoint(boxOf(to.shape), toSide) : to.point;
  // leave along the starting side's direction; free ends go along the longer distance
  const firstHorizontal = fromSide ? horizontal(fromSide) : Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  const lastHorizontal = toSide ? horizontal(toSide) : firstHorizontal;

  if (firstHorizontal && lastHorizontal) {
    const mx = (a.x + b.x) / 2;
    return [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b];
  }
  if (!firstHorizontal && !lastHorizontal) {
    const my = (a.y + b.y) / 2;
    return [a, { x: a.x, y: my }, { x: b.x, y: my }, b];
  }
  // one turn: out horizontally, in vertically, or the other way round
  return firstHorizontal ? [a, { x: b.x, y: a.y }, b] : [a, { x: a.x, y: b.y }, b];
}

export const routeBounds = (route: Vec[]): Box => boundsOf(route);

/** The middle of a route by length: where a connector's label sits. */
export function routeMiddle(route: Vec[]): Vec {
  const lengths = route.slice(1).map((p, i) => Math.hypot(p.x - route[i].x, p.y - route[i].y));
  let half = lengths.reduce((s, l) => s + l, 0) / 2;
  for (let i = 0; i < lengths.length; i++) {
    if (half <= lengths[i] && lengths[i] > 0) {
      const t = half / lengths[i];
      return { x: route[i].x + (route[i + 1].x - route[i].x) * t, y: route[i].y + (route[i + 1].y - route[i].y) * t };
    }
    half -= lengths[i];
  }
  return route[0] ?? { x: 0, y: 0 };
}
