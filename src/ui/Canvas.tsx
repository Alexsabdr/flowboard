import { useEffect, useRef } from 'react';
import type { PointerInput } from '@/editor/types';
import { draw } from '@/render/draw';
import { CursorSmoother } from '@/render/smooth';
import type { Palette } from '@/render/palette';
import { useEditor } from './useEditor';
import styles from './Canvas.module.css';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * The board itself: one canvas, redrawn on the next animation frame after anything changes, sized to the
 * device's pixel ratio so lines stay sharp on a retina screen.
 */
export function Canvas({ palette, label }: { palette: Palette; label: string }) {
  const editor = useEditor();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    let frame = 0;
    let last = performance.now();
    const cursors = new CursorSmoother();
    const paint = () => {
      frame = 0;
      if (!ctx) return;
      const now = performance.now();
      const smooth = cursors.step(new Map(editor.peers.map((p) => [p.id, p.cursor])), now - last);
      last = now;
      const peers = editor.peers.map((p) => ({ ...p, cursor: smooth.positions.get(p.id) ?? p.cursor }));
      const { width, height } = editor.size;
      const view = {
        x: editor.camera.x,
        y: editor.camera.y,
        w: width / editor.camera.zoom,
        h: height / editor.camera.zoom,
      };
      draw(
        ctx,
        {
          // only what is on screen: with thousands of shapes, most of the board is never touched
          shapes: editor.shapesIn(view),
          lookup: editor.lookup,
          camera: editor.camera,
          selection: editor.selection,
          hover: editor.hover,
          editing: editor.editing,
          marquee: editor.marquee,
          guides: editor.guides,
          peers,
          draft: editor.draft,
          target: editor.target,
          ports: editor.portsToDraw(),
          grid: editor.settings.grid,
          gridStyle: editor.settings.gridStyle,
        },
        width,
        height,
        palette,
      );
      canvas.style.cursor = editor.cursor;
      // keep drawing until the other people's cursors have caught up
      if (smooth.moving) frame = requestAnimationFrame(paint);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      editor.setSize(rect.width, rect.height);
      paint();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const unsubscribe = editor.onRender(schedule);
    editor.setFocusTarget(() => canvas.focus({ preventScroll: true }));
    return () => {
      editor.setFocusTarget(null);
      observer.disconnect();
      unsubscribe();
      cancelAnimationFrame(frame);
    };
  }, [editor, palette]);

  useEffect(() => {
    const canvas = ref.current!;
    const input = (e: PointerEvent | MouseEvent): PointerInput => {
      const rect = canvas.getBoundingClientRect();
      const screen = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      return {
        screen,
        world: editor.toWorld(screen),
        shift: e.shiftKey,
        alt: e.altKey,
        mod: isMac ? e.metaKey : e.ctrlKey,
        button: e.button,
      };
    };
    // touch: one finger uses the tool, two fingers pan and pinch
    const touches = new Map<number, { x: number; y: number }>();
    let pinch: { distance: number; center: { x: number; y: number } } | null = null;
    const pinchState = () => {
      const [a, b] = [...touches.values()];
      return { distance: Math.hypot(a.x - b.x, a.y - b.y), center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    };

    const down = (e: PointerEvent) => {
      if (e.button === 2) return;
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, input(e).screen);
        if (touches.size === 2) {
          // a second finger turns whatever the first one started into a pinch
          editor.cancelGesture();
          pinch = pinchState();
          return;
        }
        if (touches.size > 2) return;
      }
      canvas.setPointerCapture(e.pointerId);
      canvas.focus({ preventScroll: true });
      editor.pointerDown(input(e));
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
        touches.set(e.pointerId, input(e).screen);
        if (pinch && touches.size === 2) {
          const next = pinchState();
          editor.panBy(next.center.x - pinch.center.x, next.center.y - pinch.center.y);
          editor.zoomBy(next.distance / pinch.distance, next.center);
          pinch = next;
          return;
        }
      }
      editor.pointerMove(input(e));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        touches.delete(e.pointerId);
        if (pinch) {
          if (touches.size < 2) pinch = null;
          return;
        }
      }
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      editor.pointerUp(input(e));
    };
    const leave = () => {
      if (!editor.dragging) editor.pointerLeave();
    };
    // passive: false, or the browser zooms the whole page on a pinch instead of letting us zoom the board
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = input(e);
      const scale = e.deltaMode === 1 ? 16 : 1;
      editor.wheel(p.screen, e.deltaX * scale, e.deltaY * scale, e.ctrlKey || e.metaKey);
    };
    const dblclick = (e: MouseEvent) => {
      const p = input(e);
      const shape = editor.shapeAt(p.world);
      if (shape) editor.startEditing(shape.id);
      else {
        // a double click on empty paper starts a text right there
        const id = editor.create('text', { x: p.world.x - 4, y: p.world.y - 16 });
        editor.startEditing(id);
      }
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', leave);
    canvas.addEventListener('wheel', wheel, { passive: false });
    const contextmenu = (e: MouseEvent) => {
      e.preventDefault();
      editor.openMenu(input(e).screen);
    };
    canvas.addEventListener('dblclick', dblclick);
    canvas.addEventListener('contextmenu', contextmenu);
    return () => {
      canvas.removeEventListener('contextmenu', contextmenu);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('dblclick', dblclick);
    };
  }, [editor]);

  return <canvas ref={ref} className={styles.canvas} tabIndex={0} aria-label={label} role="application" />;
}
