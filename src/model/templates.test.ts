import { describe, expect, it } from 'vitest';
import { Doc } from './doc';
import { TEMPLATES } from './templates';

describe('templates', () => {
  it('build boards whose connectors point at real shapes', () => {
    for (const t of TEMPLATES) {
      const doc = new Doc('x');
      doc.receive(t.build());
      for (const s of doc.shapes().filter((s) => s.kind === 'connector')) {
        expect(doc.get(s.from.shape!), `${t.id}: ${s.id}`).toBeDefined();
        expect(doc.get(s.to.shape!), `${t.id}: ${s.id}`).toBeDefined();
      }
    }
  });

  it('give each template something to look at, except the blank one', () => {
    const sizes = TEMPLATES.map((t) => {
      const doc = new Doc('x');
      doc.receive(t.build());
      return [t.id, doc.shapes().length > 0];
    });
    expect(sizes).toEqual([
      ['blank', false],
      ['flow', true],
      ['retro', true],
    ]);
  });
});
