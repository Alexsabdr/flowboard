import { createShape, type Shape, type ShapeKind } from './types';

const TYPE = 'flowboard/board';
const VERSION = 1;
const KINDS: ShapeKind[] = ['rect', 'ellipse', 'diamond', 'note', 'text', 'path', 'connector'];

export interface BoardFile {
  title: string;
  shapes: Shape[];
}

/** A board as a file: readable JSON, versioned, with only live shapes. */
export function serializeBoard(title: string, shapes: Shape[]): string {
  return JSON.stringify({ type: TYPE, version: VERSION, title, shapes }, null, 1);
}

export class BoardFileError extends Error {}

/**
 * Reads a board file defensively: it came from disk and may be from a newer version, hand-edited, or not
 * ours at all. Unknown kinds are dropped, missing fields filled with defaults.
 */
export function parseBoard(text: string): BoardFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BoardFileError('Это не файл доски: внутри не JSON.');
  }
  const d = data as { type?: unknown; version?: unknown; title?: unknown; shapes?: unknown };
  if (d?.type !== TYPE || !Array.isArray(d.shapes)) throw new BoardFileError('Это не файл Flowboard.');
  if (typeof d.version !== 'number' || d.version > VERSION)
    throw new BoardFileError('Файл сохранён более новой версией Flowboard.');
  const shapes = d.shapes
    .filter(
      (s): s is Shape =>
        !!s && typeof s === 'object' && KINDS.includes((s as Shape).kind) && typeof (s as Shape).id === 'string',
    )
    .map((s) => ({ ...createShape(s.kind, s.id), ...s, deleted: false }));
  return { title: typeof d.title === 'string' && d.title.trim() ? d.title.trim() : 'Из файла', shapes };
}
