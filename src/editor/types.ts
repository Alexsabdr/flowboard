import type { Vec } from '@/geometry/vec';

export type ToolName = 'select' | 'hand' | 'rect' | 'ellipse' | 'diamond' | 'note' | 'text' | 'pen' | 'connector';

/** A pointer event reduced to what tools need, with the sheet point already worked out. */
export interface PointerInput {
  screen: Vec;
  world: Vec;
  shift: boolean;
  alt: boolean;
  /** Ctrl, or Cmd on a Mac. */
  mod: boolean;
  button: number;
}

/** A tool reacts to one press-drag-release at a time. */
export interface Tool {
  down(e: PointerInput): void;
  move(e: PointerInput): void;
  up(e: PointerInput): void;
  cancel(): void;
  /** The cursor while hovering, before any button is pressed. */
  hover?(e: PointerInput): string;
}

export interface KeyInput {
  key: string;
  code: string;
  shift: boolean;
  alt: boolean;
  mod: boolean;
}
