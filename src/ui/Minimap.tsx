import { useEffect, useRef } from 'react';
import { union, type Box } from '@/geometry/box';
import { visibleBox } from '@/geometry/camera';
import { shapeBounds } from '@/render/draw';
import { useEditor, usePalette } from './useEditor';
import styles from './Minimap.module.css';

const WIDTH = 188;
const HEIGHT = 124;

/**
 * The whole board in a corner, with the visible part outlined. Click or drag in it to move there.
 * Drawn as plain blocks: at this size detail is noise, and it redraws on every frame of a pan.
 */
export function Minimap() {
  const editor = useEditor();
  const palette = usePalette();
  const ref = useRef<HTMLCanvasElement>(null);
  const frame = useRef<{ world: Box; scale: number } | null>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    let pending = 0;

    const paint = () => {
      pending = 0;
      if (!ctx) return;
      const shapes = editor.doc.shapes();
      const view = visibleBox(editor.camera, editor.size.width, editor.size.height);
      const bounds = shapes.map((s) => ({ s, b: shapeBounds(s, editor.lookup) }));
      const all = union([view, ...bounds.map((x) => x.b)])!;
      const pad = 40 / Math.max(editor.camera.zoom, 0.2);
      const world = { x: all.x - pad, y: all.y - pad, w: all.w + pad * 2, h: all.h + pad * 2 };
      const scale = Math.min(WIDTH / world.w, HEIGHT / world.h);
      // centre the board in the map
      const ox = (WIDTH - world.w * scale) / 2;
      const oy = (HEIGHT - world.h * scale) / 2;
      frame.current = { world: { ...world, x: world.x - ox / scale, y: world.y - oy / scale }, scale };

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      const map = (b: Box) => ({
        x: (b.x - world.x) * scale + ox,
        y: (b.y - world.y) * scale + oy,
        w: Math.max(b.w * scale, 1.5),
        h: Math.max(b.h * scale, 1.5),
      });
      for (const { s, b } of bounds) {
        const m = map(b);
        ctx.fillStyle = s.kind === 'note' ? palette.tone(s.fill) : palette.dotStrong;
        if (s.kind === 'connector' || s.kind === 'path') {
          ctx.globalAlpha = 0.5;
        }
        ctx.fillRect(m.x, m.y, m.w, m.h);
        ctx.globalAlpha = 1;
      }
      const v = map(view);
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 1.5;
      ctx.fillStyle = palette.accentSoft;
      ctx.fillRect(v.x, v.y, v.w, v.h);
      ctx.strokeRect(v.x, v.y, v.w, v.h);
    };
    paint();
    const off = editor.onRender(() => {
      if (!pending) pending = requestAnimationFrame(paint);
    });
    return () => {
      off();
      cancelAnimationFrame(pending);
    };
  }, [editor, palette]);

  const jump = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const f = frame.current;
    if (!f) return;
    const rect = e.currentTarget.getBoundingClientRect();
    editor.centerOn({
      x: f.world.x + (e.clientX - rect.left) / f.scale,
      y: f.world.y + (e.clientY - rect.top) / f.scale,
    });
  };

  return (
    <div className={styles.map}>
      <canvas
        ref={ref}
        style={{ width: WIDTH, height: HEIGHT }}
        aria-label="Мини-карта доски: щёлкните, чтобы перейти"
        role="img"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          jump(e);
        }}
        onPointerMove={(e) => e.buttons === 1 && jump(e)}
      />
    </div>
  );
}
