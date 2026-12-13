import { createShape, type Shape, type ShapeField, type ShapePatch } from './types';

/**
 * A Lamport stamp: a counter that only grows, plus the peer that made the change. Ordering by
 * (clock, peer) gives every tab the same answer to "which edit came last", without a server.
 */
export interface Stamp {
  clock: number;
  peer: string;
}

export const isNewer = (a: Stamp, b: Stamp) => (a.clock !== b.clock ? a.clock > b.clock : a.peer > b.peer);

/** One edit: some fields of one shape, all with one stamp. Creating a shape is an edit that sets `kind`. */
export interface Op {
  id: string;
  fields: ShapePatch;
  stamp: Stamp;
}

/** A shape as stored: its values and, for every field, the stamp of the edit that set it. */
export interface ShapeRecord {
  value: Shape;
  stamps: Partial<Record<ShapeField, Stamp>>;
}

export interface Change {
  ids: Set<string>;
  /** Local edits go out to other tabs and into the undo history; remote ones do neither. */
  origin: 'local' | 'remote';
  ops: Op[];
}

type Listener = (change: Change) => void;

/**
 * The board document: a map of last-writer-wins registers, one per field of every shape.
 * Edits from any tab can arrive in any order, any number of times, and every tab ends with the same board.
 */
export class Doc {
  private records = new Map<string, ShapeRecord>();
  private clock = 0;
  private listeners = new Set<Listener>();
  private sorted: Shape[] | null = null;
  /** Edits to shapes not created here yet: kept until the creating edit arrives. */
  private pending = new Map<string, Op[]>();
  /** Grows with every change: lets React and the renderer skip work when nothing moved. */
  version = 0;

  constructor(readonly peer: string) {}

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  get(id: string): Shape | undefined {
    const record = this.records.get(id);
    return record && !record.value.deleted ? record.value : undefined;
  }

  stampOf(id: string, field: ShapeField): Stamp | undefined {
    return this.records.get(id)?.stamps[field];
  }

  /** Live shapes, bottom to top. */
  shapes(): Shape[] {
    if (!this.sorted) {
      this.sorted = [...this.records.values()]
        .map((r) => r.value)
        .filter((s) => !s.deleted)
        .sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : 1));
    }
    return this.sorted;
  }

  /** Applies an edit if it is newer than what each field holds. Returns whether anything changed. */
  private merge(op: Op): boolean {
    this.clock = Math.max(this.clock, op.stamp.clock);
    let record = this.records.get(op.id);
    if (!record) {
      if (!op.fields.kind) {
        // the edit overtook the shape's creation on the way here: hold it until the shape exists
        this.pending.set(op.id, [...(this.pending.get(op.id) ?? []), op]);
        return false;
      }
      record = { value: createShape(op.fields.kind, op.id), stamps: {} };
      this.records.set(op.id, record);
      const waiting = this.pending.get(op.id);
      this.pending.delete(op.id);
      waiting?.forEach((w) => this.merge(w));
    }
    let changed = false;
    const value = { ...record.value };
    for (const [field, v] of Object.entries(op.fields) as [ShapeField, never][]) {
      const current = record.stamps[field];
      if (current && !isNewer(op.stamp, current)) continue;
      value[field] = v;
      record.stamps[field] = op.stamp;
      changed = true;
    }
    if (changed) record.value = value;
    return changed;
  }

  private emit(ids: Set<string>, origin: Change['origin'], ops: Op[]) {
    if (ids.size === 0) return;
    this.sorted = null;
    this.version++;
    this.listeners.forEach((l) => l({ ids, origin, ops }));
  }

  /** Edits made here. Several patches made together share one notification. */
  update(patches: { id: string; fields: ShapePatch }[]): Op[] {
    const ops: Op[] = [];
    const ids = new Set<string>();
    for (const { id, fields } of patches) {
      const op = { id, fields, stamp: { clock: ++this.clock, peer: this.peer } };
      if (this.merge(op)) {
        ops.push(op);
        ids.add(id);
      }
    }
    this.emit(ids, 'local', ops);
    return ops;
  }

  /** Edits from another tab. */
  receive(ops: Op[]) {
    const ids = new Set<string>();
    const applied = ops.filter((op) => this.merge(op) && ids.add(op.id));
    this.emit(ids, 'remote', applied);
  }

  /** Everything this tab knows, as edits: a tab that joins late replays them to catch up. */
  snapshot(): Op[] {
    const ops: Op[] = [];
    for (const [id, record] of this.records) {
      // fields set by one edit travel together
      const groups = new Map<string, Op>();
      for (const [field, stamp] of Object.entries(record.stamps) as [ShapeField, Stamp][]) {
        const key = `${stamp.clock}:${stamp.peer}`;
        let op = groups.get(key);
        if (!op) groups.set(key, (op = { id, fields: {}, stamp }));
        (op.fields as Record<string, unknown>)[field] = record.value[field];
      }
      // the field that creates the shape must come with the earliest edit
      const list = [...groups.values()];
      if (!list.some((o) => 'kind' in o.fields) && list[0]) list[0].fields.kind = record.value.kind;
      ops.push(...list);
    }
    return ops.sort((a, b) => a.stamp.clock - b.stamp.clock);
  }
}
