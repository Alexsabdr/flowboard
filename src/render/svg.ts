import { union, type Box } from '@/geometry/box';
import { routeConnector, routeMiddle, type ShapeLookup } from '@/geometry/connector';
import { boxOf, diamondPoints } from '@/geometry/shapes';
import type { Vec } from '@/geometry/vec';
import type { Shape } from '@/model/types';
import { shapeBounds } from './draw';
import type { Palette } from './palette';
import { LINE_HEIGHT, wrapText } from './text';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => Math.round(v * 100) / 100;
const pts = (list: Vec[]) => list.map((p) => `${n(p.x)},${n(p.y)}`).join(' ');

/** Roughly the canvas font's widths; an SVG is laid out before any font is loaded, so it guesses. */
const approxMeasure = (size: number) => (t: string) => t.length * size * 0.55;

function arrow(tip: Vec, from: Vec, size: number, color: string) {
  const a = Math.atan2(tip.y - from.y, tip.x - from.x);
  const p = (angle: number, len: number) => ({ x: tip.x - len * Math.cos(angle), y: tip.y - len * Math.sin(angle) });
  return `<polygon points="${pts([tip, p(a - 0.42, size), p(a, size * 0.72), p(a + 0.42, size)])}" fill="${color}"/>`;
}

function text(s: Shape, box: Box, color: string): string {
  if (!s.text) return '';
  const pad = s.kind === 'text' ? 2 : 12;
  const width = s.kind === 'diamond' ? box.w * 0.6 : box.w - pad * 2;
  const lines = wrapText(s.text, width, approxMeasure(s.fontSize));
  const lh = s.fontSize * LINE_HEIGHT;
  const topAligned = s.kind === 'note' || s.kind === 'text';
  const top = topAligned ? box.y + pad : box.y + box.h / 2 - (lines.length * lh) / 2;
  const x = topAligned ? box.x + pad : box.x + box.w / 2;
  const anchor = topAligned ? 'start' : 'middle';
  return `<text font-size="${s.fontSize}" fill="${color}" text-anchor="${anchor}" dominant-baseline="middle">${lines
    .map((l, i) => `<tspan x="${n(x)}" y="${n(top + i * lh + lh / 2)}">${esc(l)}</tspan>`)
    .join('')}</text>`;
}

function shapeSvg(s: Shape, lookup: ShapeLookup, p: Palette): string {
  const stroke = s.stroke === 'transparent' ? 'none' : p.tone(s.stroke);
  const fill = s.fill === 'transparent' ? 'none' : p.tone(s.fill);
  const dash = s.dash ? ` stroke-dasharray="${s.strokeWidth * 4} ${s.strokeWidth * 3}"` : '';
  const line = `stroke="${stroke}" stroke-width="${s.strokeWidth}"${dash}`;
  const ink = p.tone(s.stroke === 'transparent' ? '#26303b' : s.stroke);
  const b = boxOf(s);
  switch (s.kind) {
    case 'path':
      return `<polyline points="${pts(s.points.map((q) => ({ x: q.x + s.x, y: q.y + s.y })))}" fill="none" ${line} stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'connector': {
      const route = routeConnector(s, lookup);
      const head = 8 + s.strokeWidth * 2.5;
      let out = `<polyline points="${pts(route)}" fill="none" ${line} stroke-linejoin="round"/>`;
      if (s.arrowEnd) out += arrow(route[route.length - 1], route[route.length - 2], head, stroke);
      if (s.arrowStart) out += arrow(route[0], route[1], head, stroke);
      if (s.text) {
        const m = routeMiddle(route);
        const w = approxMeasure(s.fontSize - 2)(s.text) + 12;
        out += `<rect x="${n(m.x - w / 2)}" y="${n(m.y - s.fontSize * 0.8)}" width="${n(w)}" height="${n(s.fontSize * 1.6)}" rx="4" fill="${p.sheet}"/>`;
        out += `<text x="${n(m.x)}" y="${n(m.y)}" font-size="${s.fontSize - 2}" fill="${stroke}" text-anchor="middle" dominant-baseline="middle">${esc(s.text)}</text>`;
      }
      return out;
    }
    case 'ellipse':
      return `<ellipse cx="${n(b.x + b.w / 2)}" cy="${n(b.y + b.h / 2)}" rx="${n(b.w / 2)}" ry="${n(b.h / 2)}" fill="${fill}" ${line}/>${text(s, b, ink)}`;
    case 'diamond':
      return `<polygon points="${pts(diamondPoints(b))}" fill="${fill}" ${line}/>${text(s, b, ink)}`;
    case 'note': {
      const fold = Math.min(18, b.w / 5, b.h / 5);
      const outline = [
        { x: b.x, y: b.y },
        { x: b.x + b.w, y: b.y },
        { x: b.x + b.w, y: b.y + b.h - fold },
        { x: b.x + b.w - fold, y: b.y + b.h },
        { x: b.x, y: b.y + b.h },
      ];
      return `<polygon points="${pts(outline)}" fill="${fill}" filter="url(#lift)"/>${text(s, b, ink)}`;
    }
    case 'text':
      return text(s, b, ink);
    default:
      return `<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" rx="6" fill="${fill}" ${line}/>${text(s, b, ink)}`;
  }
}

/** The board as a standalone SVG file: vector, so it stays sharp in a slide or a printout. */
export function toSvg(shapes: Shape[], lookup: ShapeLookup, p: Palette, margin = 32): string {
  const area = union(shapes.map((s) => shapeBounds(s, lookup))) ?? { x: 0, y: 0, w: 100, h: 100 };
  const view = { x: area.x - margin, y: area.y - margin, w: area.w + margin * 2, h: area.h + margin * 2 };
  const body = shapes.map((s) => shapeSvg(s, lookup, p)).join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(view.x)} ${n(view.y)} ${n(view.w)} ${n(view.h)}" width="${Math.ceil(view.w)}" height="${Math.ceil(view.h)}" font-family="Onest, system-ui, sans-serif">
  <defs><filter id="lift" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="${p.shadow}"/></filter></defs>
  <rect x="${n(view.x)}" y="${n(view.y)}" width="${n(view.w)}" height="${n(view.h)}" fill="${p.sheet}"/>
  ${body}
</svg>`;
}
