import type { Op } from './doc';

/** What the boards list shows; the shapes themselves are stored apart, as edits. */
export interface BoardMeta {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  shapes: number;
}

const DB = 'flowboard';
const VERSION = 1;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('boards', { keyPath: 'id' });
      // one row per board: the compacted snapshot of all its edits
      db.createObjectStore('content');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

let connection: Promise<IDBDatabase> | null = null;
const db = () => (connection ??= open());

function run<T>(store: string, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const tx = d.transaction(store, mode);
        const request = work(tx.objectStore(store));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(tx.error);
      }),
  );
}

export const listBoards = () =>
  run<BoardMeta[]>('boards', 'readonly', (s) => s.getAll()).then((all) =>
    all.sort((a, b) => b.updatedAt - a.updatedAt),
  );

export const getBoard = (id: string) => run<BoardMeta | undefined>('boards', 'readonly', (s) => s.get(id));

export const saveBoard = (meta: BoardMeta) => run('boards', 'readwrite', (s) => s.put(meta));

export const loadContent = (id: string) =>
  run<Op[] | undefined>('content', 'readonly', (s) => s.get(id)).then((o) => o ?? []);

export const saveContent = (id: string, ops: Op[]) => run('content', 'readwrite', (s) => s.put(ops, id));

export async function deleteBoard(id: string) {
  await run('boards', 'readwrite', (s) => s.delete(id));
  await run('content', 'readwrite', (s) => s.delete(id));
}

/** Tests start each case from an empty database. */
export function resetConnection() {
  connection?.then((d) => d.close());
  connection = null;
}
