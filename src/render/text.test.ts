import { describe, expect, it } from 'vitest';
import { clampLines, wrapText } from './text';

// every character is 10 px wide
const measure = (t: string) => t.length * 10;

describe('wrapText', () => {
  it('wraps by words and keeps explicit breaks', () => {
    expect(wrapText('один два три', 70, measure)).toEqual(['один', 'два три']);
    expect(wrapText('а\nб', 100, measure)).toEqual(['а', 'б']);
    expect(wrapText('', 100, measure)).toEqual(['']);
  });

  it('cuts a word that is wider than the box', () => {
    expect(wrapText('https://example', 50, measure)).toEqual(['https', '://ex', 'ample']);
  });

  it('ends cut text with an ellipsis', () => {
    expect(clampLines(['раз', 'два', 'три'], 2, measure, 40)).toEqual(['раз', 'два…']);
    expect(clampLines(['раз'], 2, measure, 40)).toEqual(['раз']);
  });
});
