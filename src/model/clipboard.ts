import { newId } from './ids';
import type { Shape, ShapePatch } from './types';

const MARK = 'flowboard/shapes@1';

/** What goes to the system clipboard: plain JSON with a mark, so a paste of other text is told apart. */
export function serialize(shapes: Shape[]): string {
  return JSON.stringify({ type: MARK, shapes });
}

export function parse(text: string): Shape[] | null {
  try {
    const data = JSON.parse(text);
    return data?.type === MARK && Array.isArray(data.shapes) ? data.shapes : null;
  } catch {
    return null;
  }
}

/**
 * Copies of shapes with new ids, shifted by `offset`. Connectors between copied shapes are re-attached to
 * the copies; a connector to a shape that was not copied keeps its end where it was, but free.
 */
export function duplicate(shapes: Shape[], offset: { x: number; y: number }, z: number, makeId = () => newId()) {
  const ids = new Map(shapes.map((s) => [s.id, makeId()]));
  const end = (e: Shape['from']) =>
    e.shape && ids.has(e.shape)
      ? { shape: ids.get(e.shape)!, point: e.point }
      : { shape: null, point: { x: e.point.x + offset.x, y: e.point.y + offset.y } };
  return [...shapes]
    .sort((a, b) => a.z - b.z)
    .map((s, i) => {
      const { id, ...rest } = s;
      const fields: ShapePatch = {
        ...rest,
        x: s.x + offset.x,
        y: s.y + offset.y,
        z: z + i,
        from: end(s.from),
        to: end(s.to),
        deleted: false,
        locked: false,
      };
      return { id: ids.get(id)!, fields };
    });
}
