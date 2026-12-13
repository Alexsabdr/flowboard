import { describe, expect, it } from 'vitest';
import { Doc } from '@/model/doc';
import { Editor } from '@/editor/Editor';

/**
 * Not a benchmark, a tripwire: if hit tests or "what is on screen" start walking every shape, these
 * go from a few milliseconds to seconds and the test says so long before anyone notices a laggy drag.
 */
describe('a board with 10 000 shapes', () => {
  const doc = new Doc('perf');
  doc.update(
    Array.from({ length: 10_000 }, (_, i) => ({
      id: `s${i}`,
      fields: {
        kind: i % 3 ? 'rect' : 'note',
        x: (i % 100) * 200,
        y: Math.floor(i / 100) * 200,
        w: 160,
        h: 120,
        z: i,
      } as const,
    })),
  );
  const editor = new Editor(doc);
  editor.setSize(1400, 900);
  editor.setCamera({ x: 5000, y: 5000, zoom: 1 });

  it('finds what is on screen quickly', () => {
    const start = performance.now();
    let visible = 0;
    for (let i = 0; i < 100; i++) visible = editor.shapesIn({ x: 5000 + i * 10, y: 5000, w: 1400, h: 900 }).length;
    expect(visible).toBeLessThan(100);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('hit-tests under the pointer quickly', () => {
    const start = performance.now();
    for (let i = 0; i < 2000; i++) editor.shapeAt({ x: 5050 + (i % 50), y: 5050 });
    expect(editor.shapeAt({ x: 5050, y: 5050 })?.id).toBe('s2525');
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
