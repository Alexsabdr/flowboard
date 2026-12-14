import { visibleBox, type Camera } from '@/geometry/camera';
import { routeConnector, routeMiddle, type ShapeLookup } from '@/geometry/connector';
import { union, type Box } from '@/geometry/box';
import { handlePoint, HANDLES } from '@/geometry/resize';
import { boxOf, diamondPoints, pathBounds } from '@/geometry/shapes';
import type { Guide } from '@/geometry/snap';
import type { Vec } from '@/geometry/vec';
import type { Peer } from '@/model/sync';
import type { Shape } from '@/model/types';
import type { Palette } from './palette';
import { clampLines, LINE_HEIGHT, wrapText } from './text';

export interface Scene {
  shapes: Shape[];
  lookup: ShapeLookup;
  camera: Camera;
  selection: Set<string>;
  hover: string | null;
  /** The shape whose text is open in the editor: its own text is hidden under the textarea. */
  editing: string | null;
  marquee: Box | null;
  guides: Guide[];
  peers: Peer[];
  /** A shape being drawn or a connector being dragged out, not in the document yet. */
  draft: Shape | null;
  /** The shape a dragged connector end would stick to. */
  target: string | null;
  /** Dots around a hovered shape to pull a new line from. */
  ports?: Vec[];
  grid: boolean;
  gridStyle?: GridStyle;
}

export type GridStyle = 'dots' | 'lines';

export const FONT = '"Onest Variable", system-ui, sans-serif';
export const HANDLE_SIZE = 8;

/** Bounds that include everything drawn for a shape: a pen stroke's points, a connector's route. */
export function shapeBounds(s: Shape, lookup: ShapeLookup): Box {
  if (s.kind === 'path') return pathBounds(s);
  if (s.kind === 'connector') return union(routeConnector(s, lookup).map((p) => ({ ...p, w: 0, h: 0 })))!;
  return boxOf(s);
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  camera: Camera,
  width: number,
  height: number,
  p: Palette,
  style: GridStyle,
) {
  // the step doubles as you zoom out, so the dots never turn into a grey haze
  let step = 20;
  while (step * camera.zoom < 14) step *= 2;
  const view = visibleBox(camera, width, height);
  const startX = Math.floor(view.x / step) * step;
  const startY = Math.floor(view.y / step) * step;
  if (style === 'lines') {
    // graph paper: thin lines, every fifth one darker
    ctx.lineWidth = 1 / camera.zoom;
    for (const [axis, from, to] of [
      ['x', startX, view.x + view.w],
      ['y', startY, view.y + view.h],
    ] as const) {
      for (let v = from; v < to; v += step) {
        ctx.strokeStyle = Math.round(v / step) % 5 === 0 ? p.dotStrong : p.dot;
        ctx.beginPath();
        if (axis === 'x') {
          ctx.moveTo(v, view.y);
          ctx.lineTo(v, view.y + view.h);
        } else {
          ctx.moveTo(view.x, v);
          ctx.lineTo(view.x + view.w, v);
        }
        ctx.stroke();
      }
    }
    return;
  }
  const r = Math.max(0.8, Math.min(1.4, camera.zoom)) / camera.zoom;
  for (let x = startX; x < view.x + view.w; x += step) {
    for (let y = startY; y < view.y + view.h; y += step) {
      const major = Math.round(x / step) % 5 === 0 && Math.round(y / step) % 5 === 0;
      ctx.fillStyle = major ? p.dotStrong : p.dot;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
}

function roundedRect(ctx: CanvasRenderingContext2D, b: Box, r: number) {
  const radius = Math.min(r, b.w / 2, b.h / 2);
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, radius);
}

function outline(ctx: CanvasRenderingContext2D, s: Shape) {
  const b = boxOf(s);
  switch (s.kind) {
    case 'ellipse':
      ctx.beginPath();
      ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, 0, 0, Math.PI * 2);
      break;
    case 'diamond': {
      const [a, ...rest] = diamondPoints(b);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      rest.forEach((q) => ctx.lineTo(q.x, q.y));
      ctx.closePath();
      break;
    }
    case 'note': {
      // a sticky note with its bottom-right corner turned up
      const fold = Math.min(18, b.w / 5, b.h / 5);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + b.w, b.y);
      ctx.lineTo(b.x + b.w, b.y + b.h - fold);
      ctx.lineTo(b.x + b.w - fold, b.y + b.h);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.closePath();
      break;
    }
    default:
      roundedRect(ctx, b, 6);
  }
}

/** A smooth line through the points: quadratic curves between midpoints. */
function smoothPath(ctx: CanvasRenderingContext2D, points: Vec[], at: Vec) {
  ctx.beginPath();
  if (points.length === 0) return;
  ctx.moveTo(at.x + points[0].x, at.y + points[0].y);
  if (points.length === 1) {
    ctx.lineTo(at.x + points[0].x + 0.01, at.y + points[0].y);
    return;
  }
  for (let i = 1; i < points.length - 1; i++) {
    const mid = { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 };
    ctx.quadraticCurveTo(at.x + points[i].x, at.y + points[i].y, at.x + mid.x, at.y + mid.y);
  }
  const last = points[points.length - 1];
  ctx.lineTo(at.x + last.x, at.y + last.y);
}

function arrowHead(ctx: CanvasRenderingContext2D, tip: Vec, from: Vec, size: number) {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(tip.x - size * Math.cos(angle - 0.42), tip.y - size * Math.sin(angle - 0.42));
  ctx.lineTo(tip.x - size * 0.72 * Math.cos(angle), tip.y - size * 0.72 * Math.sin(angle));
  ctx.lineTo(tip.x - size * Math.cos(angle + 0.42), tip.y - size * Math.sin(angle + 0.42));
  ctx.closePath();
  ctx.fill();
}

function drawText(
  ctx: CanvasRenderingContext2D,
  s: Shape,
  box: Box,
  p: Palette,
  zoom: number,
  align: 'center' | 'left' = 'center',
) {
  if (!s.text) return;
  const pad = s.kind === 'text' ? 2 : 12;
  const inner = s.kind === 'diamond' ? { w: box.w * 0.6, h: box.h * 0.6 } : { w: box.w - pad * 2, h: box.h - pad * 2 };
  ctx.font = `${s.kind === 'note' ? 500 : 450} ${s.fontSize}px ${FONT}`;
  const measure = (t: string) => ctx.measureText(t).width;
  const lineHeight = s.fontSize * LINE_HEIGHT;
  const lines = clampLines(wrapText(s.text, inner.w, measure), Math.floor(inner.h / lineHeight), measure, inner.w);
  const color = p.tone(s.stroke === 'transparent' ? '#26303b' : s.stroke);
  const top =
    s.kind === 'note' || s.kind === 'text' ? box.y + pad : box.y + box.h / 2 - (lines.length * lineHeight) / 2;
  const x = align === 'left' || s.kind === 'note' || s.kind === 'text' ? box.x + pad : box.x + box.w / 2;

  // far away, text is unreadable anyway: grey bars are cheaper and read as "text here"
  if (s.fontSize * zoom < 4) {
    ctx.fillStyle = color;
    ctx.globalAlpha *= 0.25;
    lines.forEach((line, i) => {
      const w = measure(line);
      const left = ctx.textAlign === 'center' && x === box.x + box.w / 2 ? x - w / 2 : x;
      ctx.fillRect(left, top + i * lineHeight + lineHeight * 0.3, w, lineHeight * 0.4);
    });
    ctx.globalAlpha /= 0.25;
    return;
  }
  ctx.fillStyle = color;
  ctx.textAlign = x === box.x + box.w / 2 ? 'center' : 'left';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, x, top + i * lineHeight + lineHeight / 2));
}

function drawConnector(ctx: CanvasRenderingContext2D, s: Shape, scene: Scene, p: Palette) {
  const route = routeConnector(s, scene.lookup);
  const color = p.tone(s.stroke);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = s.strokeWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(s.dash ? [s.strokeWidth * 4, s.strokeWidth * 3] : []);
  ctx.beginPath();
  ctx.moveTo(route[0].x, route[0].y);
  route.slice(1).forEach((q) => ctx.lineTo(q.x, q.y));
  ctx.stroke();
  ctx.setLineDash([]);
  const head = 8 + s.strokeWidth * 2.5;
  if (s.arrowEnd) arrowHead(ctx, route[route.length - 1], route[route.length - 2], head);
  if (s.arrowStart) arrowHead(ctx, route[0], route[1], head);

  if (s.text && s.id !== scene.editing) {
    const mid = routeMiddle(route);
    ctx.font = `500 ${s.fontSize - 2}px ${FONT}`;
    const w = ctx.measureText(s.text).width + 12;
    const h = (s.fontSize - 2) * 1.6;
    ctx.fillStyle = p.sheet;
    ctx.beginPath();
    ctx.roundRect(mid.x - w / 2, mid.y - h / 2, w, h, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.text, mid.x, mid.y);
  }
}

export function drawShape(ctx: CanvasRenderingContext2D, s: Shape, scene: Scene, p: Palette) {
  if (s.kind === 'connector') return drawConnector(ctx, s, scene, p);
  if (s.kind === 'path') {
    ctx.strokeStyle = p.tone(s.stroke);
    ctx.lineWidth = s.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    smoothPath(ctx, s.points, s);
    ctx.stroke();
    return;
  }
  const box = boxOf(s);
  outline(ctx, s);
  if (s.fill !== 'transparent') {
    if (s.kind === 'note') {
      ctx.save();
      ctx.shadowColor = p.shadow;
      ctx.shadowBlur = 14 * scene.camera.zoom;
      ctx.shadowOffsetY = 4 * scene.camera.zoom;
      ctx.fillStyle = p.tone(s.fill);
      ctx.fill();
      ctx.restore();
      // the turned-up corner
      const fold = Math.min(18, box.w / 5, box.h / 5);
      ctx.beginPath();
      ctx.moveTo(box.x + box.w, box.y + box.h - fold);
      ctx.lineTo(box.x + box.w - fold, box.y + box.h - fold);
      ctx.lineTo(box.x + box.w - fold, box.y + box.h);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fill();
    } else {
      ctx.fillStyle = p.tone(s.fill);
      ctx.fill();
    }
  }
  if (s.stroke !== 'transparent' && s.strokeWidth > 0) {
    outline(ctx, s);
    ctx.strokeStyle = p.tone(s.stroke);
    ctx.lineWidth = s.strokeWidth;
    ctx.setLineDash(s.dash ? [s.strokeWidth * 4, s.strokeWidth * 3] : []);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (s.id !== scene.editing) drawText(ctx, s, box, p, scene.camera.zoom);
  if (s.locked && scene.selection.has(s.id)) drawLock(ctx, box, scene.camera.zoom, p);
}

/** A small padlock on the corner of a selected locked shape: why the handles are missing. */
function drawLock(ctx: CanvasRenderingContext2D, box: Box, zoom: number, p: Palette) {
  ctx.save();
  ctx.translate(box.x + box.w - 6 / zoom, box.y + 6 / zoom);
  ctx.scale(1 / zoom, 1 / zoom);
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.roundRect(-18, -2, 16, 13, 3);
  ctx.fill();
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-10, -2, 4.5, Math.PI, 0);
  ctx.stroke();
  ctx.restore();
}

function drawSelection(ctx: CanvasRenderingContext2D, scene: Scene, p: Palette) {
  const z = scene.camera.zoom;
  const chosen = scene.shapes.filter((s) => scene.selection.has(s.id));
  if (chosen.length === 0) return;
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 1.5 / z;

  // connector alone: grips at its ends, no box
  if (chosen.length === 1 && chosen[0].kind === 'connector') {
    const route = routeConnector(chosen[0], scene.lookup);
    for (const end of [route[0], route[route.length - 1]]) {
      ctx.beginPath();
      ctx.arc(end.x, end.y, 5 / z, 0, Math.PI * 2);
      ctx.fillStyle = p.handle;
      ctx.fill();
      ctx.stroke();
    }
    return;
  }

  for (const s of chosen) {
    if (chosen.length > 1) {
      const b = shapeBounds(s, scene.lookup);
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }
  }
  const area = union(chosen.map((s) => shapeBounds(s, scene.lookup)))!;
  const pad = 4 / z;
  ctx.setLineDash(chosen.length > 1 ? [4 / z, 3 / z] : []);
  ctx.strokeRect(area.x - pad, area.y - pad, area.w + pad * 2, area.h + pad * 2);
  ctx.setLineDash([]);
  if (chosen.some((s) => s.locked)) return;
  const size = HANDLE_SIZE / z;
  for (const h of HANDLES) {
    const q = handlePoint({ x: area.x - pad, y: area.y - pad, w: area.w + pad * 2, h: area.h + pad * 2 }, h);
    ctx.fillStyle = p.handle;
    ctx.fillRect(q.x - size / 2, q.y - size / 2, size, size);
    ctx.strokeRect(q.x - size / 2, q.y - size / 2, size, size);
  }
}

function drawPeers(ctx: CanvasRenderingContext2D, scene: Scene) {
  const z = scene.camera.zoom;
  for (const peer of scene.peers) {
    // what they have selected, in their colour
    ctx.strokeStyle = peer.color;
    ctx.lineWidth = 2 / z;
    ctx.setLineDash([6 / z, 4 / z]);
    for (const id of peer.selection) {
      const s = scene.lookup(id);
      if (!s) continue;
      const b = shapeBounds(s, scene.lookup);
      ctx.strokeRect(b.x - 6 / z, b.y - 6 / z, b.w + 12 / z, b.h + 12 / z);
    }
    ctx.setLineDash([]);
    if (!peer.cursor) continue;
    const { x, y } = peer.cursor;
    // an arrow pointer and a name tag, drawn at screen size whatever the zoom
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 / z, 1 / z);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 17);
    ctx.lineTo(4.5, 12.5);
    ctx.lineTo(8, 20);
    ctx.lineTo(10.5, 19);
    ctx.lineTo(7.2, 11.6);
    ctx.lineTo(13, 11.6);
    ctx.closePath();
    ctx.fillStyle = peer.color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
    ctx.font = `600 12px ${FONT}`;
    const w = ctx.measureText(peer.name).width + 14;
    ctx.beginPath();
    ctx.roundRect(12, 20, w, 22, [2, 11, 11, 11]);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(peer.name, 19, 31);
    ctx.restore();
  }
}

/** Draws the whole board. Called on an animation frame whenever something changed, never in a loop. */
export function draw(ctx: CanvasRenderingContext2D, scene: Scene, width: number, height: number, p: Palette) {
  const { camera } = scene;
  const dpr = ctx.canvas.width / Math.max(width, 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = p.sheet;
  ctx.fillRect(0, 0, width, height);
  ctx.setTransform(
    dpr * camera.zoom,
    0,
    0,
    dpr * camera.zoom,
    -camera.x * dpr * camera.zoom,
    -camera.y * dpr * camera.zoom,
  );

  if (scene.grid) drawGrid(ctx, camera, width, height, p, scene.gridStyle ?? 'dots');

  for (const s of scene.shapes) drawShape(ctx, s, scene, p);
  if (scene.draft) {
    ctx.globalAlpha = 0.85;
    drawShape(ctx, scene.draft, scene, p);
    ctx.globalAlpha = 1;
  }

  const z = camera.zoom;
  const highlight = (id: string | null, fill: boolean) => {
    const s = id ? scene.lookup(id) : undefined;
    if (!s) return;
    ctx.save();
    if (s.kind === 'connector' || s.kind === 'path') {
      const b = shapeBounds(s, scene.lookup);
      ctx.strokeStyle = p.accent;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1 / z;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    } else {
      outline(ctx, s);
      if (fill) {
        ctx.fillStyle = p.accentSoft;
        ctx.fill();
      }
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = (fill ? 2.5 : 1.5) / z;
      ctx.stroke();
    }
    ctx.restore();
  };
  if (scene.hover && !scene.selection.has(scene.hover)) highlight(scene.hover, false);
  highlight(scene.target, true);

  drawSelection(ctx, scene, p);

  for (const port of scene.ports ?? []) {
    ctx.beginPath();
    ctx.arc(port.x, port.y, 4.5 / z, 0, Math.PI * 2);
    ctx.fillStyle = p.handle;
    ctx.fill();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 1.5 / z;
    ctx.stroke();
  }

  if (scene.marquee) {
    const m = scene.marquee;
    ctx.fillStyle = p.accentSoft;
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 1 / z;
    ctx.fillRect(m.x, m.y, m.w, m.h);
    ctx.strokeRect(m.x, m.y, m.w, m.h);
  }

  ctx.strokeStyle = p.guide;
  ctx.lineWidth = 1 / z;
  for (const g of scene.guides) {
    ctx.beginPath();
    if (g.axis === 'x') {
      ctx.moveTo(g.at, g.from - 12 / z);
      ctx.lineTo(g.at, g.to + 12 / z);
    } else {
      ctx.moveTo(g.from - 12 / z, g.at);
      ctx.lineTo(g.to + 12 / z, g.at);
    }
    ctx.stroke();
  }

  drawPeers(ctx, scene);
}
