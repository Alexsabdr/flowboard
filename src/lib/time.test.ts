import { describe, expect, it } from 'vitest';
import { ago, plural } from './time';

describe('time', () => {
  it('picks the Russian plural form', () => {
    const forms: [string, string, string] = ['фигура', 'фигуры', 'фигур'];
    expect([1, 2, 5, 11, 12, 21, 22, 25, 111].map((n) => plural(n, forms))).toEqual([
      'фигура',
      'фигуры',
      'фигур',
      'фигур',
      'фигур',
      'фигура',
      'фигуры',
      'фигур',
      'фигур',
    ]);
  });

  it('says how long ago', () => {
    const now = new Date(2026, 11, 14, 12).getTime();
    expect(ago(now - 10_000, now)).toBe('только что');
    expect(ago(now - 3 * 60_000, now)).toBe('3 минуты назад');
    expect(ago(now - 21 * 3_600_000, now)).toBe('21 час назад');
    expect(ago(now - 30 * 3_600_000, now)).toBe('вчера');
    expect(ago(new Date(2026, 10, 2).getTime(), now)).toBe('2 ноября');
  });
});
