import type { Shape } from '@/model/types';
import { boundsOf, containsPoint, type Box } from './box';
import { distanceToSegment, sub, type Vec } from './vec';

export const boxOf = (s: Pick<Shape, 'x' | 'y' | 'w' | 'h'>): Box => ({ x: s.x, y: s.y, w: s.w, h: s.h });

/** The diamond's corners, clockwise from the top. */
export function diamondPoints(b: Box): Vec[] {
  return [
    { x: b.x + b.w / 2, y: b.y },
    { x: b.x + b.w, y: b.y + b.h / 2 },
    { x: b.x + b.w / 2, y: b.y + b.h },
    { x: b.x, y: b.y + b.h / 2 },
  ];
}

function insidePolygon(p: Vec, poly: Vec[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function nearPolyline(p: Vec, points: Vec[], tolerance: number): boolean {
  for (let i = 1; i < points.length; i++) if (distanceToSegment(p, points[i - 1], points[i]) <= tolerance) return true;
  return points.length === 1 && Math.hypot(p.x - points[0].x, p.y - points[0].y) <= tolerance;
}

/**
 * Whether a point on the sheet touches a shape. Filled shapes are hit anywhere inside; a shape with no fill
 * only near its outline, so you can click through an empty frame to what lies under it.
 * `tolerance` is in sheet units: the caller divides screen pixels by the zoom.
 */
export function hitShape(s: Shape, p: Vec, tolerance: number, route: Vec[] = []): boolean {
  const box = boxOf(s);
  const filled = s.fill !== 'transparent' || s.kind === 'text' || s.kind === 'note';
  switch (s.kind) {
    case 'path':
      return nearPolyline(sub(p, { x: s.x, y: s.y }), s.points, tolerance + s.strokeWidth / 2);
    case 'connector':
      return nearPolyline(p, route, tolerance + s.strokeWidth / 2);
    case 'ellipse': {
      const rx = box.w / 2;
      const ry = box.h / 2;
      const dx = p.x - (box.x + rx);
      const dy = p.y - (box.y + ry);
      // the ellipse equation, widened and narrowed by the tolerance for the outline
      const outer = (dx * dx) / (rx + tolerance) ** 2 + (dy * dy) / (ry + tolerance) ** 2 <= 1;
      if (!outer) return false;
      if (filled) return true;
      const ix = Math.max(rx - tolerance, 0.01);
      const iy = Math.max(ry - tolerance, 0.01);
      return (dx * dx) / (ix * ix) + (dy * dy) / (iy * iy) >= 1;
    }
    case 'diamond': {
      const poly = diamondPoints(box);
      if (filled && insidePolygon(p, poly)) return true;
      return nearPolyline(p, [...poly, poly[0]], tolerance);
    }
    default: {
      if (!containsPoint(box, p, tolerance)) return false;
      if (filled) return true;
      const inner = { x: box.x + tolerance, y: box.y + tolerance, w: box.w - tolerance * 2, h: box.h - tolerance * 2 };
      return inner.w <= 0 || inner.h <= 0 || !containsPoint(inner, p);
    }
  }
}

/** Bounds of a pen stroke in sheet coordinates. */
export const pathBounds = (s: Pick<Shape, 'x' | 'y' | 'points'>): Box => {
  const b = boundsOf(s.points);
  return { ...b, x: b.x + s.x, y: b.y + s.y };
};

