import { describe, expect, it } from 'vitest';
import { Doc } from './doc';
import { memoryChannels, PEER_TIMEOUT, Sync } from './sync';

describe('Sync', () => {
  it('carries edits between tabs both ways', () => {
    const channel = memoryChannels();
    const a = new Doc('a');
    const b = new Doc('b');
    new Sync(a, channel());
    new Sync(b, channel());
    a.update([{ id: 's', fields: { kind: 'rect', text: 'из A' } }]);
    expect(b.get('s')!.text).toBe('из A');
    b.update([{ id: 's', fields: { x: 40 } }]);
    expect(a.get('s')!.x).toBe(40);
  });

  it('catches a tab opened later up with what the others have', () => {
    const channel = memoryChannels();
    const a = new Doc('a');
    new Sync(a, channel());
    a.update([{ id: 's', fields: { kind: 'note', text: 'было до тебя' } }]);
    const late = new Doc('late');
    new Sync(late, channel());
    expect(late.get('s')!.text).toBe('было до тебя');
  });

  it('does not echo remote edits back', () => {
    const channel = memoryChannels();
    const a = new Doc('a');
    const b = new Doc('b');
    new Sync(a, channel());
    new Sync(b, channel());
    const spy = channel();
    let seen = 0;
    spy.addEventListener('message', (e) => e.data.type === 'ops' && seen++);
    a.update([{ id: 's', fields: { kind: 'rect' } }]);
    expect(seen).toBe(1);
  });

  it('tracks who is here and forgets tabs that went quiet', () => {
    const channel = memoryChannels();
    let now = 1000;
    const a = new Sync(new Doc('a'), channel(), () => now);
    const b = new Sync(new Doc('b'), channel(), () => now);
    b.announce({ name: 'Лиса', color: '#c2552d', cursor: { x: 1, y: 2 }, selection: [] });
    expect(a.peers.get('b')).toMatchObject({ name: 'Лиса', cursor: { x: 1, y: 2 } });
    now += PEER_TIMEOUT + 1;
    a.prune();
    expect(a.peers.size).toBe(0);

    b.announce({ name: 'Лиса', color: '#c2552d', cursor: null, selection: [] });
    b.close();
    expect(a.peers.size).toBe(0);
  });
});
