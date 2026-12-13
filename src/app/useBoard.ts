import { useEffect, useState } from 'react';
import { Editor } from '@/editor/Editor';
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

/**
 * Opens a board: loads its saved edits, joins the other tabs that have it open, and saves changes a moment
 * after they stop. Every tab saves the same converged state, so it does not matter which one wins.
 */
export function useBoard(id: string, identity: Identity): [BoardState, (patch: Partial<BoardMeta>) => void] {
  const [state, setState] = useState<BoardState>({ status: 'loading' });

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
      const sync =
        typeof BroadcastChannel === 'undefined' ? null : new Sync(doc, new BroadcastChannel(`flowboard:${id}`));

      let timer = 0;
      let current = meta;
      const save = () => {
        timer = 0;
        current = { ...current, updatedAt: Date.now(), shapes: doc.shapes().length };
        void saveContent(id, doc.snapshot());
        void saveBoard(current);
      };
      const unsubscribe = doc.subscribe(() => {
        if (!timer) timer = window.setTimeout(save, SAVE_DELAY);
      });

      // presence: who else is here, where their pointer is, what they selected
      const announce = () => sync?.announce({ ...identity, cursor: editor.pointer, selection: [...editor.selection] });
      let last = 0;
      const offRender = editor.onRender(() => {
        const now = performance.now();
        if (now - last > 50) {
          last = now;
          announce();
        }
      });
      const offPeers = sync?.onPeers(() => {
        editor.peers = [...sync.peers.values()] as Peer[];
        editor.changed();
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
        offRender();
        offPeers?.();
        clearInterval(heartbeat);
        sync?.close();
      };
    })();
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [id, identity]);

  const rename = (patch: Partial<BoardMeta>) => {
    if (state.status !== 'ready') return;
    const meta = { ...state.meta, ...patch, updatedAt: Date.now() };
    setState({ ...state, meta });
    void saveBoard(meta);
  };

  return [state, rename];
}
