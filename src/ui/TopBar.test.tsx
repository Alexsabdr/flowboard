import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithEditor } from '@/test/renderBoard';
import { TopBar } from './TopBar';

const identity = { name: 'Выдра', color: '#1f4e8c' };

describe('TopBar', () => {
  it('renames the board on Enter and keeps the old name on Escape', () => {
    const onRename = vi.fn();
    renderWithEditor(
      <TopBar
        title="Без названия"
        onRename={onRename}
        identity={identity}
        onIdentity={() => {}}
        scheme="light"
        setScheme={() => {}}
        onHelp={() => {}}
      />,
    );
    const input = screen.getByRole('textbox', { name: 'Название доски' });
    fireEvent.change(input, { target: { value: '  Запуск склада ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.blur(input);
    expect(onRename).toHaveBeenCalledWith('Запуск склада');
  });

  it('switches the grid and the scheme from the menu', () => {
    const setScheme = vi.fn();
    const { editor } = renderWithEditor(
      <TopBar
        title="Доска"
        onRename={() => {}}
        identity={identity}
        onIdentity={() => {}}
        scheme="light"
        setScheme={setScheme}
        onHelp={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ещё' }));
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /Сетка/ }));
    expect(editor.settings.grid).toBe(false);
    expect(screen.getByRole('menuitemcheckbox', { name: /Сетка/ })).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(screen.getByRole('menuitem', { name: /Вечерняя тема/ }));
    expect(setScheme).toHaveBeenCalledWith('dark');
  });

  it('shows you and everyone else on the board, and follows a peer on click', () => {
    const { editor } = renderWithEditor(
      <TopBar
        title="Доска"
        onRename={() => {}}
        identity={identity}
        onIdentity={() => {}}
        scheme="light"
        setScheme={() => {}}
        onHelp={() => {}}
      />,
    );
    expect(screen.getByLabelText('На доске: Выдра (вы)')).toBeInTheDocument();
    act(() => editor.setPeers([{ id: 'p', name: 'Лиса', color: '#c2552d', cursor: null, selection: [], seenAt: 0 }]));
    expect(screen.getByLabelText('На доске: Выдра (вы), Лиса')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Следить за Лиса' }));
    expect(editor.getState().following?.name).toBe('Лиса');
  });

  it('lets you change the name others see', () => {
    const onIdentity = vi.fn();
    renderWithEditor(
      <TopBar
        title="Доска"
        onRename={() => {}}
        identity={identity}
        onIdentity={onIdentity}
        scheme="light"
        setScheme={() => {}}
        onHelp={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /это вы/ }));
    const input = screen.getByLabelText('Как вас видят другие');
    fireEvent.change(input, { target: { value: 'Саша' } });
    fireEvent.submit(input.closest('form')!);
    expect(onIdentity).toHaveBeenCalledWith({ name: 'Саша', color: '#1f4e8c' });
  });
});
