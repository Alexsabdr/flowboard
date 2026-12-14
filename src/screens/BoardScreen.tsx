import { useCallback, useEffect, useMemo, useState } from 'react';
import { useBoard } from '@/app/useBoard';
import type { Editor } from '@/editor/Editor';
import { loadIdentity, resolveColor, saveIdentity, type Identity } from '@/lib/identity';
import type { Scheme } from '@/lib/scheme';
import { DARK, LIGHT } from '@/render/palette';
import { Canvas } from '@/ui/Canvas';
import { ContextBar } from '@/ui/ContextBar';
import { ContextMenu } from '@/ui/ContextMenu';
import { TextEditor } from '@/ui/TextEditor';
import { Toolbar } from '@/ui/Toolbar';
import { EditorContext, PaletteContext, useEditorState } from '@/ui/useEditor';
import { Zoom } from '@/ui/Zoom';
import { Minimap } from '@/ui/Minimap';
import { Shortcuts } from '@/ui/Shortcuts';
import { Find } from '@/ui/Find';
import { Announcer } from '@/ui/Announcer';
import { EmptyHint } from '@/ui/EmptyHint';
import { Following } from '@/ui/Following';
import { TopBar } from '@/ui/TopBar';
import styles from './BoardScreen.module.css';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** Keyboard and clipboard for the whole page while a board is open; text fields keep their own keys. */
function useBoardKeys(editor: Editor | null, onHelp: () => void, onFind: () => void) {
  useEffect(() => {
    if (!editor) return;
    const typing = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const down = (e: KeyboardEvent) => {
      if ((isMac ? e.metaKey : e.ctrlKey) && e.code === 'KeyF') {
        e.preventDefault();
        onFind();
        return;
      }
      if (typing(e.target)) return;
      if (e.key === '?') {
        e.preventDefault();
        onHelp();
        return;
      }
      const used = editor.keyDown({
        key: e.key,
        code: e.code,
        shift: e.shiftKey,
        alt: e.altKey,
        mod: isMac ? e.metaKey : e.ctrlKey,
      });
      if (used) e.preventDefault();
    };
    const up = (e: KeyboardEvent) =>
      editor.keyUp({ key: e.key, code: e.code, shift: e.shiftKey, alt: e.altKey, mod: e.metaKey || e.ctrlKey });
    const copy = (e: ClipboardEvent) => {
      if (typing(e.target)) return;
      const text = editor.copy();
      if (!text) return;
      e.clipboardData?.setData('text/plain', text);
      e.preventDefault();
      if (e.type === 'cut') editor.deleteSelection();
    };
    const paste = (e: ClipboardEvent) => {
      if (typing(e.target)) return;
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (editor.paste(text)) e.preventDefault();
      else if (text.trim()) {
        // plain text from elsewhere becomes a sticky note under the pointer
        const at = editor.pointer ?? editor.toWorld({ x: editor.size.width / 2, y: editor.size.height / 2 });
        const id = editor.create('note', { x: at.x - 84, y: at.y - 84, text: text.trim().slice(0, 2000) });
        editor.select([id]);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('copy', copy);
    window.addEventListener('cut', copy);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('copy', copy);
      window.removeEventListener('cut', copy);
      window.removeEventListener('paste', paste);
    };
  }, [editor, onHelp, onFind]);
}

function MinimapToggle() {
  const { settings } = useEditorState();
  return settings.minimap ? <Minimap /> : null;
}

export function BoardScreen({ id, scheme, setScheme }: { id: string; scheme: Scheme; setScheme: (s: Scheme) => void }) {
  const [identity, setIdentityState] = useState(loadIdentity);
  const setIdentity = useCallback((next: Identity) => {
    saveIdentity(next);
    setIdentityState(next);
  }, []);
  const [board, update] = useBoard(id, identity);
  const editor = board.status === 'ready' ? board.editor : null;

  useEffect(() => {
    if (!editor) return;
    const off = editor.subscribe(() => {
      const color = resolveColor({ id: editor.doc.peer, color: identity.color }, editor.peers);
      if (color !== identity.color) setIdentity({ ...identity, color });
    });
    return () => void off();
  }, [editor, identity, setIdentity]);
  const palette = useMemo(() => (scheme === 'dark' ? DARK : LIGHT), [scheme]);
  const [help, setHelp] = useState(false);
  const openHelp = useCallback(() => setHelp(true), []);
  const [find, setFind] = useState(false);
  const openFind = useCallback(() => setFind(true), []);
  useBoardKeys(editor, openHelp, openFind);

  useEffect(() => {
    if (board.status === 'ready') document.title = `${board.meta.title} — Flowboard`;
  }, [board]);

  if (board.status === 'loading') return <div className={styles.status}>Открываю доску…</div>;
  if (board.status === 'missing')
    return (
      <div className={styles.status}>
        <p>Такой доски здесь нет. Доски хранятся в этом браузере — возможно, её открывали на другом устройстве.</p>
        <a href="#/">К списку досок</a>
      </div>
    );

  return (
    <EditorContext.Provider value={board.editor}>
      <PaletteContext.Provider value={palette}>
        <main className={styles.screen}>
          <h1 className="visually-hidden">{board.meta.title}</h1>
          <Canvas palette={palette} label={`Доска «${board.meta.title}»`} />
          <EmptyHint />
          <TextEditor />
          <TopBar
            title={board.meta.title}
            onRename={(title) => update({ title })}
            identity={identity}
            onIdentity={setIdentity}
            scheme={scheme}
            setScheme={setScheme}
            onHelp={openHelp}
          />
          {help && <Shortcuts onClose={() => setHelp(false)} />}
          {find && <Find onClose={() => setFind(false)} />}
          <Toolbar />
          <ContextBar />
          <ContextMenu />
          <Announcer />
          <Following />
          <Zoom />
          <MinimapToggle />
        </main>
      </PaletteContext.Provider>
    </EditorContext.Provider>
  );
}
