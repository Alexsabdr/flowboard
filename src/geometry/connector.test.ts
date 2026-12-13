import { describe, expect, it } from 'vitest';
import { createShape, type Shape } from '@/model/types';
import { borderPoint, routeConnector, routeMiddle } from './connector';

const shapes: Record<string, Shape> = {
  a: createShape('rect', 'a', { x: 0, y: 0, w: 100, h: 60 }),
  b: createShape('ellipse', 'b', { x: 300, y: 200, w: 100, h: 60 }),
};
const lookup = (id: string) => shapes[id];

describe('connectors', () => {
  it('meets each outline where the line from the centre crosses it', () => {
    const rect = shapes.a;
    expect(borderPoint(rect, { x: 500, y: 30 }, 0)).toEqual({ x: 100, y: 30 });
    expect(borderPoint(rect, { x: 50, y: -400 }, 0)).toEqual({ x: 50, y: 0 });
    const circle = createShape('ellipse', 'c', { x: 0, y: 0, w: 100, h: 100 });
    const p = borderPoint(circle, { x: 200, y: 200 }, 0);
    expect(Math.hypot(p.x - 50, p.y - 50)).toBeCloseTo(50);
    const diamond = createShape('diamond', 'd', { x: 0, y: 0, w: 100, h: 100 });
    const q = borderPoint(diamond, { x: 200, y: 200 }, 0);
    expect(q.x).toBeCloseTo(75);
    expect(q.y).toBeCloseTo(75);
  });

  it('routes a straight line from border to border and follows a moved shape', () => {
    const route = routeConnector(
      { from: { shape: 'a', point: { x: 0, y: 0 } }, to: { shape: 'b', point: { x: 0, y: 0 } }, route: 'straight' },
      lookup,
    );
    expect(route).toHaveLength(2);
    expect(route[0].x).toBeGreaterThan(100);
    const moved: Record<string, Shape> = { ...shapes, b: { ...shapes.b, x: 600 } };
    const again = routeConnector(
      { from: { shape: 'a', point: { x: 0, y: 0 } }, to: { shape: 'b', point: { x: 0, y: 0 } }, route: 'straight' },
      (id) => moved[id],
    );
    expect(again[1].x).toBeGreaterThan(route[1].x);
  });

  it('routes an elbow line with right angles only', () => {
    const route = routeConnector(
      { from: { shape: 'a', point: { x: 0, y: 0 } }, to: { shape: 'b', point: { x: 0, y: 0 } }, route: 'elbow' },
      lookup,
    );
    for (let i = 1; i < route.length; i++) {
      const horizontal = route[i].y === route[i - 1].y;
      const vertical = route[i].x === route[i - 1].x;
      expect(horizontal || vertical).toBe(true);
    }
    // the target is further down than across, measured in box sizes: the line leaves from the bottom
    expect(route[0]).toEqual({ x: 50, y: 65 });
  });

  it('finds the middle of a route by length', () => {
    expect(
      routeMiddle([
        { x: 0, y: 0 },
        { x: 0, y: 10 },
        { x: 30, y: 10 },
      ]),
    ).toEqual({ x: 10, y: 10 });
  });
});
