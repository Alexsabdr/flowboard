import { describe, expect, it } from 'vitest';
import { BoardFileError, parseBoard, serializeBoard } from './boardFile';
import { createShape } from './types';

describe('board files', () => {
  it('round-trips a board', () => {
    const shapes = [createShape('note', 'a', { text: 'Идея' }), createShape('rect', 'b', { x: 10 })];
    expect(parseBoard(serializeBoard('План', shapes))).toEqual({ title: 'План', shapes });
  });

  it('fills in missing fields and drops what it does not know', () => {
    const file = JSON.stringify({
      type: 'flowboard/board',
      version: 1,
      shapes: [{ id: 'a', kind: 'rect', x: 5 }, { id: 'b', kind: 'hexagon' }, null],
    });
    const board = parseBoard(file);
    expect(board.title).toBe('Из файла');
    expect(board.shapes).toHaveLength(1);
    expect(board.shapes[0]).toMatchObject({ x: 5, w: 160, fill: '#fbf9f3' });
  });

  it('explains what is wrong with a file', () => {
    expect(() => parseBoard('не json')).toThrow(BoardFileError);
    expect(() => parseBoard('{"type":"other"}')).toThrow('Это не файл Flowboard.');
    expect(() => parseBoard('{"type":"flowboard/board","version":9,"shapes":[]}')).toThrow(/новой версией/);
  });
});
