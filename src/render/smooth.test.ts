import { describe, expect, it } from 'vitest';
import { CursorSmoother } from './smooth';

describe('CursorSmoother', () => {
  it('shows a new cursor where it is, then eases toward each new spot', () => {
    const smoother = new CursorSmoother();
    const first = smoother.step(new Map([['p', { x: 0, y: 0 }]]), 16);
    expect(first.positions.get('p')).toEqual({ x: 0, y: 0 });
    expect(first.moving).toBe(false);

    const next = smoother.step(new Map([['p', { x: 100, y: 0 }]]), 16);
    const x = next.positions.get('p')!.x;
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(100);
    expect(next.moving).toBe(true);
  });

  it('arrives within a few hundred milliseconds whatever the frame rate', () => {
    for (const dt of [8, 16, 33]) {
      const smoother = new CursorSmoother();
      smoother.step(new Map([['p', { x: 0, y: 0 }]]), dt);
      let moving = true;
      let time = 0;
      while (moving && time < 2000) {
        moving = smoother.step(new Map([['p', { x: 300, y: 0 }]]), dt).moving;
        time += dt;
      }
      expect(time).toBeLessThan(500);
    }
  });

  it('forgets peers that left', () => {
    const smoother = new CursorSmoother();
    smoother.step(new Map([['p', { x: 0, y: 0 }]]), 16);
    expect(smoother.step(new Map(), 16).positions.size).toBe(0);
  });
});
