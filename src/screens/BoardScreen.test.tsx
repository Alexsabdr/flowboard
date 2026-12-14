import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getBoard, resetConnection, saveBoard, saveContent } from '@/model/storage';
import { TEMPLATES } from '@/model/templates';
import { BoardScreen } from './BoardScreen';

const noop = () => {};

describe('BoardScreen', () => {
  beforeAll(() => {
    // jsdom draws nothing; the screen must cope with a canvas that has no context
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  beforeEach(async () => {
    resetConnection();
    await new Promise<void>((resolve) => {
      const r = indexedDB.deleteDatabase('flowboard');
      r.onsuccess = r.onerror = r.onblocked = () => resolve();
    });
  });

  it('opens a saved board with its title and shapes', async () => {
    await saveBoard({ id: 'b1', title: 'Схема склада', createdAt: 1, updatedAt: 1, shapes: 10 });
    await saveContent('b1', TEMPLATES.find((t) => t.id === 'flow')!.build());
    render(<BoardScreen id="b1" scheme="light" setScheme={noop} />);
    expect(await screen.findByRole('application', { name: 'Доска «Схема склада»' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Название доски' })).toHaveValue('Схема склада');
    expect(screen.getByTitle('10 фигур')).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Схема склада — Flowboard'));
  });

  it('saves a new title', async () => {
    await saveBoard({ id: 'b2', title: 'Без названия', createdAt: 1, updatedAt: 1, shapes: 0 });
    render(<BoardScreen id="b2" scheme="light" setScheme={noop} />);
    const input = await screen.findByRole('textbox', { name: 'Название доски' });
    fireEvent.change(input, { target: { value: 'Ретро за май' } });
    fireEvent.blur(input);
    await waitFor(async () => expect((await getBoard('b2'))?.title).toBe('Ретро за май'));
  });

  it('tools follow the keyboard, and «?» opens the shortcuts', async () => {
    await saveBoard({ id: 'b3', title: 'Пусто', createdAt: 1, updatedAt: 1, shapes: 0 });
    render(<BoardScreen id="b3" scheme="light" setScheme={noop} />);
    expect(await screen.findByText('Чистый лист')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'n', code: 'KeyN' });
    expect(screen.getByRole('button', { name: 'Стикер' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(window, { key: '?', code: 'Slash', shiftKey: true });
    expect(screen.getByRole('heading', { name: 'Клавиши' })).toBeInTheDocument();
  });

  it('explains a board that is not in this browser', async () => {
    render(<BoardScreen id="nope" scheme="light" setScheme={noop} />);
    expect(await screen.findByText(/Такой доски здесь нет/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'К списку досок' })).toHaveAttribute('href', '#/');
  });
});
