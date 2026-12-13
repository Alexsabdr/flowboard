import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Editor } from '@/editor/Editor';
import { Doc } from '@/model/doc';
import { EditorContext } from '@/ui/useEditor';

/** Renders board panels around a fresh editor, sized like a laptop screen. */
export function renderWithEditor(ui: ReactNode, editor = new Editor(new Doc('test'))) {
  editor.setSize(1200, 800);
  editor.setCamera({ x: 0, y: 0, zoom: 1 });
  return { editor, ...render(<EditorContext.Provider value={editor}>{ui}</EditorContext.Provider>) };
}
