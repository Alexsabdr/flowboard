import type { Shape } from './types';

/** Case and «ё» do not matter: «еж» finds «Ёж». */
export const normalize = (s: string) => s.toLocaleLowerCase('ru').replace(/ё/g, 'е');

/** Shapes whose text contains the query, in reading order: top to bottom, then left to right. */
export function findShapes(shapes: Shape[], query: string): Shape[] {
  const q = normalize(query.trim());
  if (!q) return [];
  return shapes
    .filter((s) => s.text && normalize(s.text).includes(q))
    .sort((a, b) => (Math.abs(a.y - b.y) < 20 ? a.x - b.x : a.y - b.y));
}
