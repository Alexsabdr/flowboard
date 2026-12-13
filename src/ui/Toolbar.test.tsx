import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithEditor } from '@/test/renderBoard';
import { Toolbar } from './Toolbar';

describe('Toolbar', () => {
  it('shows the current tool and switches on click or key', () => {
    const { editor } = renderWithEditor(<Toolbar />);
    expect(screen.getByRole('button', { name: 'Выбор' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Стикер' }));
    expect(editor.tool).toBe('note');
    expect(screen.getByRole('button', { name: 'Стикер' })).toHaveAttribute('aria-pressed', 'true');
    act(() => void editor.keyDown({ key: 'r', code: 'KeyR', shift: false, alt: false, mod: false }));
    expect(screen.getByRole('button', { name: 'Прямоугольник' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Прямоугольник' })).toHaveAttribute('aria-keyshortcuts', 'R');
  });
});
