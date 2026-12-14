import type { Vec } from '@/geometry/vec';

/**
 * Peers report their pointer about twenty times a second; drawn as is, their cursors jump. This eases each
 * drawn cursor toward its latest reported spot, frame by frame, and says when they have all arrived so the
 * canvas can stop asking for frames.
 */
export class CursorSmoother {
  private shown = new Map<string, Vec>();

  /** `dt` in milliseconds since the last frame; returns the positions to draw and whether any still moves. */
  step(targets: Map<string, Vec | null>, dt: number): { positions: Map<string, Vec>; moving: boolean } {
    // close the gap by the same share per unit of time, whatever the frame rate
    const k = 1 - Math.pow(0.001, Math.min(dt, 100) / 250);
    const positions = new Map<string, Vec>();
    let moving = false;
    for (const [id, target] of targets) {
      if (!target) continue;
      const from = this.shown.get(id) ?? target;
      const next = { x: from.x + (target.x - from.x) * k, y: from.y + (target.y - from.y) * k };
      if (Math.hypot(target.x - next.x, target.y - next.y) < 0.5) {
        positions.set(id, target);
      } else {
        positions.set(id, next);
        moving = true;
      }
    }
    this.shown = positions;
    return { positions, moving };
  }
}
