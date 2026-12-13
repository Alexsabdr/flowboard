import { distanceToSegment, type Vec } from './vec';

/**
 * Ramer–Douglas–Peucker: drops points of a pen stroke that lie within `epsilon` of the line through their
 * neighbours. A quick scribble records hundreds of points; most of them add nothing but weight to sync.
 */
export function simplify(points: Vec[], epsilon: number): Vec[] {
  if (points.length < 3) return points;
  let index = 0;
  let max = 0;
  const first = points[0];
  const last = points[points.length - 1];
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i], first, last);
    if (d > max) {
      max = d;
      index = i;
    }
  }
  if (max <= epsilon) return [first, last];
  const left = simplify(points.slice(0, index + 1), epsilon);
  const right = simplify(points.slice(index), epsilon);
  return [...left.slice(0, -1), ...right];
}
