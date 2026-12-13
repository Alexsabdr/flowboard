import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Editor, EditorState } from '@/editor/Editor';
import { LIGHT, type Palette } from '@/render/palette';

export const EditorContext = createContext<Editor | null>(null);

/** The canvas colours of the current scheme: swatches show a colour as the board draws it. */
export const PaletteContext = createContext<Palette>(LIGHT);

export const usePalette = () => useContext(PaletteContext);

export function useEditor(): Editor {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error('useEditor outside a board');
  return editor;
}

/** The bits of editor state the panels show; re-renders only when they change, not on every mouse move. */
export function useEditorState(): EditorState {
  const editor = useEditor();
  return useSyncExternalStore(editor.subscribe, editor.getState);
}
