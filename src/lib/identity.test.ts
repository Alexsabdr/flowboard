import { describe, expect, it } from 'vitest';
import { initials, PEER_COLORS, pickIdentity, resolveColor } from './identity';

describe('identity', () => {
  it('picks a name and a colour from the lists', () => {
    const id = pickIdentity(() => 0);
    expect(id).toEqual({ name: 'Выдра', color: PEER_COLORS[0] });
    expect(initials('Выдра')).toBe('Вы');
  });

  it('makes only one of two clashing tabs change colour', () => {
    const red = PEER_COLORS[0];
    expect(resolveColor({ id: 'b', color: red }, [{ id: 'a', color: red }])).toBe(PEER_COLORS[1]);
    expect(resolveColor({ id: 'a', color: red }, [{ id: 'b', color: red }])).toBe(red);
    expect(resolveColor({ id: 'a', color: red }, [{ id: 'b', color: PEER_COLORS[3] }])).toBe(red);
  });
});
