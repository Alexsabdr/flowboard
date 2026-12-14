import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { listBoards, loadContent, resetConnection, saveBoard, saveContent } from '@/model/storage';
import { Boards } from './Boards';

const noop = () => {};

describe('Boards', () => {
  beforeEach(async () => {
    resetConnection();
    await new Promise<void>((resolve) => {
      const r = indexedDB.deleteDatabase('flowboard');
      r.onsuccess = r.onerror = r.onblocked = () => resolve();
    });
    window.location.hash = '';
  });

  it('starts empty and creates a board from a template', async () => {
    render(<Boards scheme="light" setScheme={noop} />);
    expect(await screen.findByText(/Пока ни одной/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Схема процесса/ }));
    await waitFor(() => expect(window.location.hash).toMatch(/^#\/b\/\w+$/));
    const [board] = await listBoards();
    expect(board).toMatchObject({ title: 'Схема процесса', shapes: 10 });
  });

  it('lists boards newest first and deletes one after a second confirmation', async () => {
    await saveBoard({ id: 'old', title: 'Старый план', createdAt: 1, updatedAt: 1, shapes: 0 });
    await saveBoard({ id: 'new', title: 'Новый план', createdAt: 2, updatedAt: Date.now(), shapes: 3 });
    await saveContent('new', []);
    render(<Boards scheme="light" setScheme={noop} />);

    const links = await screen.findAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      expect.stringContaining('Новый план'),
      expect.stringContaining('Старый план'),
    ]);
    expect(links[0]).toHaveTextContent('только что · 3 фигуры');

    fireEvent.click(screen.getByRole('button', { name: 'Удалить «Старый план»' }));
    const alert = screen.getByRole('alert');
    fireEvent.click(within(alert).getByRole('button', { name: 'Удалить' }));
    await waitFor(() => expect(screen.queryByText('Старый план')).toBeNull());
    expect((await listBoards()).map((b) => b.id)).toEqual(['new']);
  });

  it('copies a board with its shapes', async () => {
    await saveBoard({ id: 'a', title: 'План', createdAt: 1, updatedAt: 1, shapes: 1 });
    await saveContent('a', [{ id: 's', fields: { kind: 'note', text: 'да' }, stamp: { clock: 1, peer: 'x' } }]);
    render(<Boards scheme="light" setScheme={noop} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Копия «План»' }));
    expect(await screen.findByText('План (копия)')).toBeInTheDocument();
    const copy = (await listBoards()).find((b) => b.title === 'План (копия)')!;
    expect(await loadContent(copy.id)).toHaveLength(1);
  });
});
