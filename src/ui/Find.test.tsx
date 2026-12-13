import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithEditor } from '@/test/renderBoard';
import { Find } from './Find';

describe('Find', () => {
  it('walks through matches with Enter, selecting each', () => {
    const { editor } = renderWithEditor(<Find onClose={() => {}} />);
    let first = '';
    let second = '';
    act(() => {
      first = editor.create('note', { x: 0, y: 0, text: 'Позвонить в склад' });
      second = editor.create('rect', { x: 3000, y: 2000, text: 'Склад закрыт' });
      editor.create('rect', { x: 0, y: 400, text: 'Другое' });
    });
    const input = screen.getByRole('textbox', { name: 'Найти на доске' });
    fireEvent.change(input, { target: { value: 'склад' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect([...editor.selection]).toEqual([first]);
    expect(screen.getByText('1 из 2')).toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect([...editor.selection]).toEqual([second]);
    // the match far away was brought into view
    expect(editor.camera.x).toBeGreaterThan(2000);
  });

  it('says when nothing is found', () => {
    renderWithEditor(<Find onClose={() => {}} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'нет такого' } });
    expect(screen.getByText('нет')).toBeInTheDocument();
  });
});
