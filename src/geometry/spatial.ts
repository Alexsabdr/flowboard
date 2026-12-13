import { intersects, type Box } from './box';

/**
 * A uniform grid of buckets over the sheet. Hit tests and drawing ask it which shapes are near a point or
 * inside the view, instead of checking every shape: with thousands of shapes that is the difference
 * between a smooth drag and a stutter.
 */
export class SpatialIndex {
  private cells = new Map<string, Set<string>>();
  private boxes = new Map<string, Box>();

  constructor(private readonly size = 256) {}

  private keys(b: Box): string[] {
    const keys: string[] = [];
    const x0 = Math.floor(b.x / this.size);
    const y0 = Math.floor(b.y / this.size);
    const x1 = Math.floor((b.x + b.w) / this.size);
    const y1 = Math.floor((b.y + b.h) / this.size);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) keys.push(`${x}:${y}`);
    return keys;
  }

  set(id: string, box: Box) {
    this.delete(id);
    this.boxes.set(id, box);
    for (const key of this.keys(box)) {
      let cell = this.cells.get(key);
      if (!cell) this.cells.set(key, (cell = new Set()));
      cell.add(id);
    }
  }

  delete(id: string) {
    const box = this.boxes.get(id);
    if (!box) return;
    for (const key of this.keys(box)) this.cells.get(key)?.delete(id);
    this.boxes.delete(id);
  }

  /** Ids whose boxes touch `area`. */
  query(area: Box): Set<string> {
    const found = new Set<string>();
    for (const key of this.keys(area)) {
      for (const id of this.cells.get(key) ?? [])
        if (!found.has(id) && intersects(this.boxes.get(id)!, area)) found.add(id);
    }
    return found;
  }
}
