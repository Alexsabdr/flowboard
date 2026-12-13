import { FILLS, INK } from '@/model/types';

/** Colours the canvas needs that CSS cannot reach: read once per scheme change. */
export interface Palette {
  sheet: string;
  dot: string;
  dotStrong: string;
  accent: string;
  accentSoft: string;
  handle: string;
  text: string;
  guide: string;
  /** Stored colours as they appear in this scheme: the document keeps one value, each scheme its own look. */
  tone: (color: string) => string;
  shadow: string;
}

const DARK_TONES: Record<string, string> = {
  [INK.graphite]: '#d9dde3',
  [INK.ink]: '#86aee6',
  [INK.red]: '#ec8d68',
  [INK.green]: '#71c497',
  [INK.ochre]: '#e3bd5e',
  [INK.violet]: '#b49ae0',
  [FILLS.paper]: '#22262d',
  [FILLS.blue]: '#1e2d40',
  [FILLS.rose]: '#3a2620',
  [FILLS.mint]: '#1d3328',
  [FILLS.sand]: '#3a321d',
  [FILLS.lilac]: '#2c2540',
};

export const LIGHT: Palette = {
  sheet: '#f3efe6',
  dot: 'rgba(38, 48, 59, 0.16)',
  dotStrong: 'rgba(38, 48, 59, 0.3)',
  accent: '#e0703a',
  accentSoft: 'rgba(224, 112, 58, 0.12)',
  handle: '#fffdf8',
  text: '#26303b',
  guide: '#d2453a',
  tone: (c) => c,
  shadow: 'rgba(60, 45, 20, 0.18)',
};

export const DARK: Palette = {
  sheet: '#16191e',
  dot: 'rgba(225, 220, 205, 0.1)',
  dotStrong: 'rgba(225, 220, 205, 0.22)',
  accent: '#f08a52',
  accentSoft: 'rgba(240, 138, 82, 0.14)',
  handle: '#16191e',
  text: '#d9dde3',
  guide: '#ff6b5e',
  tone: (c) => DARK_TONES[c] ?? c,
  shadow: 'rgba(0, 0, 0, 0.45)',
};
