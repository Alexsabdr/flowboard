import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { Doc } from './doc';
import { deleteBoard, listBoards, loadContent, resetConnection, saveBoard, saveContent } from './storage';

describe('storage', () => {
  beforeEach(async () => {
    resetConnection();
    await new Promise<void>((resolve) => {
      const r = indexedDB.deleteDatabase('flowboard');
      r.onsuccess = r.onerror = r.onblocked = () => resolve();
    });
  });

  it('keeps boards newest first, with their content', async () => {
    await saveBoard({ id: 'a', title: 'Старая', createdAt: 1, updatedAt: 1, shapes: 0 });
    await saveBoard({ id: 'b', title: 'Новая', createdAt: 2, updatedAt: 5, shapes: 1 });
    expect((await listBoards()).map((b) => b.title)).toEqual(['Новая', 'Старая']);

    const doc = new Doc('p');
    doc.update([{ id: 's', fields: { kind: 'note', text: 'идея' } }]);
    await saveContent('b', doc.snapshot());
    const copy = new Doc('q');
    copy.receive(await loadContent('b'));
    expect(copy.get('s')!.text).toBe('идея');
  });

  it('deletes a board with its content', async () => {
    await saveBoard({ id: 'a', title: 'А', createdAt: 1, updatedAt: 1, shapes: 0 });
    await saveContent('a', []);
    await deleteBoard('a');
    expect(await listBoards()).toEqual([]);
    expect(await loadContent('a')).toEqual([]);
  });
});
