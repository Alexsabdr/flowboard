import { describe, expect, it } from 'vitest';
import { createShape } from '@/model/types';
import { describeSelection } from './describe';

describe('describeSelection', () => {
  const a = createShape('rect', 'a', { text: 'Склад' });
  const b = createShape('diamond', 'b', { text: 'Есть?', locked: true });
  const line = createShape('connector', 'c', {
    from: { shape: 'a', point: { x: 0, y: 0 } },
    to: { shape: null, point: { x: 0, y: 0 } },
  });
  const lookup = (id: string) => [a, b, line].find((s) => s.id === id);

  it('names one shape with its text', () => {
    expect(describeSelection([a], lookup)).toBe('Прямоугольник «Склад»');
    expect(describeSelection([b], lookup)).toBe('Ромб «Есть?», закреплено');
  });

  it('says where a line goes', () => {
    expect(describeSelection([line], lookup)).toBe('Связь от «Склад» к пустого места');
  });

  it('counts several', () => {
    expect(describeSelection([a, b, line], lookup)).toBe('Выбрано 3 фигуры');
    expect(describeSelection([], lookup)).toBe('Ничего не выбрано');
  });
});
