import { isNewer, type Doc, type Stamp } from './doc';
import type { ShapeField, ShapePatch } from './types';

interface FieldChange {
  before: unknown;
  after: unknown;
  /** The stamp our edit got: if the field carries another one now, someone changed it after us. */
  stamp: Stamp;
}

type Entry = Map<string, Map<ShapeField, FieldChange>>;

/**
 * Undo and redo for one person in a shared document. A step remembers, per field, the value before and
 * after; undo sets the "before" values back as new edits, so other tabs simply receive them.
 * A field someone else changed in the meantime is left alone: undo takes back your edit, not theirs.
 */
export class History {
  private done: Entry[] = [];
  private undone: Entry[] = [];
  private open: Entry | null = null;
  private depth = 0;
  private replaying = false;

  constructor(
    private readonly doc: Doc,
    private readonly limit = 200,
  ) {}

  /** Groups everything in `work` into one step: a whole drag is undone at once, not pixel by pixel. */
  transact<T>(work: () => T): T {
    this.begin();
    try {
      return work();
    } finally {
      this.end();
    }
  }

  begin() {
    if (this.depth++ === 0) this.open = new Map();
  }

  end() {
    if (--this.depth > 0 || !this.open) return;
    const entry = this.open;
    this.open = null;
    // drop fields that came back to where they started, and empty steps
    for (const [id, fields] of entry) {
      for (const [field, change] of fields) if (Object.is(change.before, change.after)) fields.delete(field);
      if (fields.size === 0) entry.delete(id);
    }
    if (entry.size === 0) return;
    this.done.push(entry);
    if (this.done.length > this.limit) this.done.shift();
    this.undone = [];
  }

  /** Edits the document and records them. Outside a transaction each call is a step of its own. */
  update(patches: { id: string; fields: ShapePatch }[]) {
    if (this.replaying) return this.doc.update(patches);
    this.begin();
    const before = patches.map(({ id, fields }) => {
      const shape = this.doc.get(id);
      return Object.keys(fields).map((f) => [f as ShapeField, shape ? shape[f as ShapeField] : undefined] as const);
    });
    // a shape that did not exist "was deleted" before: undoing its creation deletes it
    const ops = this.doc.update(patches);
    patches.forEach(({ id, fields }, i) => {
      const exists = before[i].some(([, v]) => v !== undefined);
      let record = this.open!.get(id);
      if (!record) this.open!.set(id, (record = new Map()));
      const stamp = ops.find((o) => o.id === id)?.stamp;
      if (!stamp) return;
      for (const [field, old] of before[i]) {
        const prev = record.get(field);
        const after = (fields as Record<string, unknown>)[field];
        record.set(field, {
          before: prev ? prev.before : exists ? old : field === 'deleted' ? true : old,
          after,
          stamp,
        });
      }
      if (!exists && !record.has('deleted')) record.set('deleted', { before: true, after: false, stamp });
    });
    this.end();
    return ops;
  }

  get canUndo() {
    return this.done.length > 0;
  }

  get canRedo() {
    return this.undone.length > 0;
  }

  undo() {
    const entry = this.done.pop();
    if (entry) this.undone.push(this.replay(entry, 'before'));
  }

  redo() {
    const entry = this.undone.pop();
    if (entry) this.done.push(this.replay(entry, 'after'));
  }

  private replay(entry: Entry, side: 'before' | 'after'): Entry {
    const patches: { id: string; fields: ShapePatch }[] = [];
    for (const [id, fields] of entry) {
      const patch: Record<string, unknown> = {};
      for (const [field, change] of fields) {
        const now = this.doc.stampOf(id, field);
        // someone else edited this field after us: their edit stays. Our own later edits belong to steps
        // that were undone already, since steps go back in order.
        if (now && now.peer !== this.doc.peer && isNewer(now, change.stamp)) continue;
        // a shape being un-created has no earlier values; deleting it is enough
        if (change[side] === undefined) continue;
        patch[field] = change[side];
      }
      if (Object.keys(patch).length) patches.push({ id, fields: patch as ShapePatch });
    }
    this.replaying = true;
    const ops = this.doc.update(patches);
    this.replaying = false;
    // the replayed edits have new stamps: remember them, so the next undo or redo recognises its own fields
    const next: Entry = new Map();
    for (const [id, fields] of entry) {
      const op = ops.find((o) => o.id === id);
      const copy = new Map<ShapeField, FieldChange>();
      for (const [field, change] of fields)
        copy.set(field, op && field in op.fields ? { ...change, stamp: op.stamp } : change);
      next.set(id, copy);
    }
    return next;
  }
}
