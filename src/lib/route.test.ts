import { describe, expect, it } from 'vitest';
import { parseRoute } from './route';

describe('parseRoute', () => {
  it('tells the list from a board', () => {
    expect(parseRoute('')).toEqual({ name: 'boards' });
    expect(parseRoute('#/')).toEqual({ name: 'boards' });
    expect(parseRoute('#/b/k3j9x0')).toEqual({ name: 'board', id: 'k3j9x0' });
    expect(parseRoute('#/b/')).toEqual({ name: 'boards' });
  });
});
