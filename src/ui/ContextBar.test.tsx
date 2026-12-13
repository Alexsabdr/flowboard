import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FILLS } from '@/model/types';
import { renderWithEditor } from '@/test/renderBoard';
import { ContextBar } from './ContextBar';

describe('ContextBar', () => {
  it('appears for a selection and changes its fill', () => {
    const { editor } = renderWithEditor(<ContextBar />);
    expect(screen.queryByRole('toolbar')).toBeNull();
    let id = '';
    act(() => {
      id = editor.create('rect', { x: 100, y: 200 });
      editor.select([id]);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Заливка' }));
    fireEvent.click(screen.getByRole('button', { name: 'Мята' }));
    expect(editor.doc.get(id)!.fill).toBe(FILLS.mint);
    // the next shape drawn takes the same fill
    expect(editor.style.fill).toBe(FILLS.mint);
  });

  it('offers line options only for lines', () => {
    const { editor } = renderWithEditor(<ContextBar />);
    act(() => {
      const id = editor.create('connector', {
        from: { shape: null, point: { x: 0, y: 0 } },
        to: { shape: null, point: { x: 200, y: 100 } },
      });
      editor.select([id]);
    });
    expect(screen.queryByRole('button', { name: 'Заливка' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Стрелка в начале' }));
    expect(editor.selected()[0].arrowStart).toBe(true);
  });

  it('only offers to unlock a locked shape', () => {
    const { editor } = renderWithEditor(<ContextBar />);
    act(() => {
      editor.select([editor.create('note', { locked: true })]);
    });
    expect(screen.getByText('Закреплено')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Удалить/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Открепить/ }));
    expect(editor.selected()[0].locked).toBe(false);
  });
});
