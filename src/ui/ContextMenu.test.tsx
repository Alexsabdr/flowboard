import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithEditor } from '@/test/renderBoard';
import { ContextMenu } from './ContextMenu';

describe('ContextMenu', () => {
  it('acts on the shape under the pointer', () => {
    const { editor } = renderWithEditor(<ContextMenu />);
    let id = '';
    act(() => {
      id = editor.create('rect', { x: 100, y: 100, w: 100, h: 100 });
      editor.openMenu({ x: 150, y: 150 });
    });
    expect([...editor.selection]).toEqual([id]);
    fireEvent.click(screen.getByRole('menuitem', { name: /Удалить/ }));
    expect(editor.doc.get(id)).toBeUndefined();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('offers board actions on empty paper and closes with Escape', () => {
    const { editor } = renderWithEditor(<ContextMenu />);
    act(() => editor.openMenu({ x: 600, y: 400 }));
    expect(screen.getByRole('menuitem', { name: /Стикер здесь/ })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
