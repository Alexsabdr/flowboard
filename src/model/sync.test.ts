import { describe, expect, it } from 'vitest';
import { Doc } from './doc';
import { History } from './history';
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

  it('keeps three tabs equal while all of them edit and undo at once', () => {
    const channel = memoryChannels();
    const docs = ['a', 'b', 'c'].map((p) => new Doc(p));
    docs.forEach((d) => new Sync(d, channel()));
    const histories = docs.map((d) => new History(d));
    histories[0].update([{ id: 's', fields: { kind: 'rect', x: 0, text: '' } }]);
    histories[1].update([{ id: 's', fields: { x: 50 } }]);
    histories[2].update([{ id: 's', fields: { text: 'общий' } }]);
    histories[0].update([{ id: 's', fields: { fill: '#000' } }]);
    // b takes back its move; c's text and a's fill stay
    histories[1].undo();
    const [a, b, c] = docs.map((d) => d.get('s'));
    expect(a).toEqual(b);
    expect(b).toEqual(c);
    expect(a).toMatchObject({ x: 0, text: 'общий', fill: '#000' });
  });
});
