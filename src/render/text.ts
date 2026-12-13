export type Measure = (text: string) => number;

/**
 * Breaks text into lines that fit `width`: by words, and inside a word too when it alone is wider than the
 * box (a long URL in a sticky note). Explicit line breaks are kept.
 */
export function wrapText(text: string, width: number, measure: Measure): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/(\s+)/).filter((w) => w.length);
    let line = '';
    for (const word of words) {
      const candidate = line + word;
      if (measure(candidate) <= width || line === '') {
        if (measure(candidate) <= width) {
          line = candidate;
          continue;
        }
        // a single word wider than the box: cut it by characters
        let piece = '';
        for (const ch of word) {
          if (measure(piece + ch) > width && piece) {
            lines.push(piece);
            piece = '';
          }
          piece += ch;
        }
        line = piece;
        continue;
      }
      lines.push(line.trimEnd());
      line = word.trim() ? word : '';
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

/** Lines that do not fit the height are cut, the last one ends with an ellipsis. */
export function clampLines(lines: string[], maxLines: number, measure: Measure, width: number): string[] {
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, Math.max(maxLines, 1));
  let last = kept[kept.length - 1];
  while (last && measure(last + '…') > width) last = last.slice(0, -1);
  kept[kept.length - 1] = last + '…';
  return kept;
}

export const LINE_HEIGHT = 1.3;
