import type { Vec } from '@/geometry/vec';

export type ShapeKind = 'rect' | 'ellipse' | 'diamond' | 'note' | 'text' | 'path' | 'connector';

/** Where a connector ends: stuck to a shape (and following it), or free on the sheet. */
export interface End {
  shape: string | null;
  /** The point itself when free; ignored while attached. */
  point: Vec;
}

/**
 * One flat record for every kind of shape. Flat on purpose: the document merges edits field by field,
 * so two people changing the colour and the text of one box at once keep both changes.
 */
export interface Shape {
  id: string;
  kind: ShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Stacking order; fractional, so a shape can go between two others without renumbering. */
  z: number;
  stroke: string;
  fill: string;
  strokeWidth: number;
  dash: boolean;
  text: string;
  fontSize: number;
  /** Pen strokes: points relative to x, y. */
  points: Vec[];
  from: End;
  to: End;
  /** Connector line: straight or with right angles. */
  route: 'straight' | 'elbow';
  arrowStart: boolean;
  arrowEnd: boolean;
  locked: boolean;
  /** Deletion is a field too: undoing it, or a concurrent edit, simply sets it back. */
  deleted: boolean;
}

export type ShapeField = Exclude<keyof Shape, 'id'>;
export type ShapePatch = Partial<Omit<Shape, 'id'>>;

export const INK = {
  graphite: '#26303b',
  ink: '#1f4e8c',
  red: '#c2552d',
  green: '#2f7a55',
  ochre: '#b98a1e',
  violet: '#6a4c9c',
} as const;

export const FILLS = {
  none: 'transparent',
  paper: '#fbf9f3',
  blue: '#dbe6f3',
  rose: '#f5ddd3',
  mint: '#d7ecdf',
  sand: '#f3e6c4',
  lilac: '#e6def2',
} as const;

const EMPTY_END: End = { shape: null, point: { x: 0, y: 0 } };

/** Defaults by kind: a sticky note is yellow and borderless, text has no frame, a connector has an arrow. */
export function createShape(kind: ShapeKind, id: string, patch: ShapePatch = {}): Shape {
  const base: Shape = {
    id,
    kind,
    x: 0,
    y: 0,
    w: 160,
    h: 96,
    z: 0,
    stroke: INK.graphite,
    fill: FILLS.paper,
    strokeWidth: 1.5,
    dash: false,
    text: '',
    fontSize: 16,
    points: [],
    from: EMPTY_END,
    to: EMPTY_END,
    route: 'straight',
    arrowStart: false,
    arrowEnd: false,
    locked: false,
    deleted: false,
  };
  const byKind: Partial<Record<ShapeKind, ShapePatch>> = {
    note: { w: 168, h: 168, fill: FILLS.sand, stroke: 'transparent', fontSize: 18 },
    text: { w: 200, h: 32, fill: FILLS.none, stroke: 'transparent', fontSize: 20 },
    ellipse: { w: 140, h: 100 },
    diamond: { w: 140, h: 110 },
    path: { fill: FILLS.none, strokeWidth: 2.5 },
    connector: { fill: FILLS.none, arrowEnd: true },
  };
  return { ...base, ...byKind[kind], ...patch, id, kind };
}

/** Kinds that carry text in the middle and can be connected to. */
export const isBlock = (s: Shape) =>
  s.kind === 'rect' || s.kind === 'ellipse' || s.kind === 'diamond' || s.kind === 'note' || s.kind === 'text';
