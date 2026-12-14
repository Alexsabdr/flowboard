import { useEffect, useRef, useState } from 'react';
import { Editor, type Settings } from '@/editor/Editor';
import { visibleBox, type Camera } from '@/geometry/camera';
import { Doc } from '@/model/doc';
import { newId } from '@/model/ids';
import { getBoard, loadContent, saveBoard, saveContent, type BoardMeta } from '@/model/storage';
import { Sync, type Peer } from '@/model/sync';
import type { Identity } from '@/lib/identity';

export type BoardState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; editor: Editor; sync: Sync | null; meta: BoardMeta };

const SAVE_DELAY = 400;

/** Where you were looking is yours, not the board's: kept per browser, never synced. */
function loadCamera(id: string): Camera | null {
  try {
    const c = JSON.parse(localStorage.getItem(`flowboard.camera.${id}`) ?? 'null');
    return c && [c.x, c.y, c.zoom].every(Number.isFinite) && c.zoom > 0 ? c : null;
  } catch {
    return null;
  }
}

const SETTINGS_KEY = 'flowboard.settings';

/** Grid, snapping and the minimap are a habit of the person, so they apply to every board. */
function loadSettings(): Partial<Settings> {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}

function saveCamera(id: string, camera: Camera) {
  localStorage.setItem(`flowboard.camera.${id}`, JSON.stringify(camera));
}

/**
 * Opens a board: loads its saved edits, joins the other tabs that have it open, and saves changes a moment
 * after they stop. Every tab saves the same converged state, so it does not matter which one wins.
 */
export function useBoard(id: string, identity: Identity): [BoardState, (patch: Partial<BoardMeta>) => void] {
  const [state, setState] = useState<BoardState>({ status: 'loading' });
  // a new name or colour goes out with the next presence message; it must not reopen the board
  const who = useRef(identity);
  useEffect(() => {
    who.current = identity;
  }, [identity]);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    (async () => {
      const meta = await getBoard(id);
      if (cancelled) return;
      if (!meta) {
        setState({ status: 'missing' });
        return;
      }
      const doc = new Doc(newId(8));
      doc.receive(await loadContent(id));
      if (cancelled) return;
      const editor = new Editor(doc);
      editor.setSettings(loadSettings());
      const camera = loadCamera(id);
      if (camera) editor.restoreCamera(camera);
      const sync =
        typeof BroadcastChannel === 'undefined' ? null : new Sync(doc, new BroadcastChannel(`flowboard:${id}`));

      let timer = 0;
      let current = meta;
      const save = () => {
        timer = 0;
        current = { ...current, updatedAt: Date.now(), shapes: doc.shapes().length };
        Promise.all([saveContent(id, doc.snapshot()), saveBoard(current)]).then(
          () => !timer && editor.setSaveState('saved'),
          () => editor.setSaveState('error'),
        );
      };
      const unsubscribe = doc.subscribe(() => {
        editor.setSaveState('pending');
        if (!timer) timer = window.setTimeout(save, SAVE_DELAY);
      });
      // closing the tab inside the save delay would lose the last edit
      const flush = () => {
        if (timer) {
          clearTimeout(timer);
          save();
        }
      };
      window.addEventListener('pagehide', flush);

      // presence: who else is here, where their pointer is, what they selected
      const announce = () =>
        sync?.announce({
          ...who.current,
          cursor: editor.pointer,
          selection: [...editor.selection],
          view: visibleBox(editor.camera, editor.size.width, editor.size.height),
        });
      let last = 0;
      const offRender = editor.onRender(() => {
        const now = performance.now();
        if (now - last > 50) {
          last = now;
          announce();
        }
      });
      let cameraTimer = 0;
      const offCamera = editor.subscribe(() => {
        clearTimeout(cameraTimer);
        cameraTimer = window.setTimeout(() => {
          saveCamera(id, editor.camera);
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(editor.settings));
        }, 300);
      });
      const offPeers = sync?.onPeers(() => {
        editor.setPeers([...sync.peers.values()] as Peer[]);
      });
      const heartbeat = window.setInterval(() => {
        announce();
        sync?.prune();
      }, 2000);
      announce();

      setState({ status: 'ready', editor, sync, meta });
      cleanup = () => {
        if (timer) {
          clearTimeout(timer);
          save();
        }
        unsubscribe();
        window.removeEventListener('pagehide', flush);
        offRender();
        offCamera();
        clearTimeout(cameraTimer);
        offPeers?.();
        clearInterval(heartbeat);
        sync?.close();
      };
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [id]);

  const rename = (patch: Partial<BoardMeta>) => {
    if (state.status !== 'ready') return;
    const meta = { ...state.meta, ...patch, updatedAt: Date.now() };
    setState({ ...state, meta });
    void saveBoard(meta);
  };

  return [state, rename];
}
