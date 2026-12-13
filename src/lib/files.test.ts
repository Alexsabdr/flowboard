import { describe, expect, it } from 'vitest';
import { fileName } from './files';

describe('fileName', () => {
  it('keeps Cyrillic and drops characters files cannot have', () => {
    expect(fileName('План: Q1 / Q2?', 'svg')).toBe('План Q1 Q2.svg');
    expect(fileName('   ', 'png')).toBe('доска.png');
  });
});
