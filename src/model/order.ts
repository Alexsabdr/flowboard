import type { Shape } from './types';

/**
 * Stacking with fractional z: moving a shape between two others takes the midpoint, so one edit to one field
 * changes the order. Renumbering everything would turn a click on "bring forward" into an edit of every shape.
 */
export function zBetween(below: number | undefined, above: number | undefined): number {
  if (below === undefined && above === undefined) return 0;
  if (below === undefined) return above! - 1;
  if (above === undefined) return below + 1;
  return (below + above) / 2;
}

export type Reorder = 'front' | 'back' | 'forward' | 'backward';

/** New z values for the selected shapes; their order among themselves is kept. */
export function reorder(all: Shape[], selected: Set<string>, how: Reorder): { id: string; z: number }[] {
  const sorted = [...all].sort((a, b) => a.z - b.z);
  const chosen = sorted.filter((s) => selected.has(s.id));
  const rest = sorted.filter((s) => !selected.has(s.id));
  if (chosen.length === 0) return [];

  let below: number | undefined;
  let above: number | undefined;
  if (how === 'front') below = rest.at(-1)?.z ?? chosen.at(-1)!.z;
  else if (how === 'back') above = rest[0]?.z ?? chosen[0].z;
  else {
    // step over the nearest other shape in the chosen direction
    const pivot =
      how === 'forward' ? rest.findIndex((s) => s.z > chosen.at(-1)!.z) : rest.findLastIndex((s) => s.z < chosen[0].z);
    if (pivot === -1) return [];
    below = how === 'forward' ? rest[pivot].z : rest[pivot - 1]?.z;
    above = how === 'forward' ? rest[pivot + 1]?.z : rest[pivot].z;
  }

  // spread the chosen shapes evenly inside the gap
  const lo = below ?? (above as number) - chosen.length - 1;
  const hi = above ?? (below as number) + chosen.length + 1;
  return chosen.map((s, i) => ({ id: s.id, z: lo + ((hi - lo) * (i + 1)) / (chosen.length + 1) }));
}
