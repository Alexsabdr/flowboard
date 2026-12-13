import { useEffect, useRef } from 'react';
import { union } from '@/geometry/box';
import { fitBox } from '@/geometry/camera';
import { Doc, type Op } from '@/model/doc';
import { draw, shapeBounds } from '@/render/draw';
import type { Palette } from '@/render/palette';

/** A board's picture for the list: the same renderer as the board itself, fitted to a small card. */
export function Thumbnail({
  load,
  palette,
  version,
}: {
  load: () => Promise<Op[]>;
  palette: Palette;
  version: number | string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    load().then((ops) => {
      const canvas = ref.current;
      const ctx = canvas?.getContext('2d');
      if (cancelled || !canvas || !ctx) return;
      const doc = new Doc('thumb');
      doc.receive(ops);
      const shapes = doc.shapes();
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      const lookup = (sid: string) => doc.get(sid);
      const area = union(shapes.map((s) => shapeBounds(s, lookup))) ?? { x: -100, y: -60, w: 200, h: 120 };
      const camera = { ...fitBox(area, width, height, 18) };
      draw(
        ctx,
        {
          shapes,
          lookup,
          camera,
          selection: new Set(),
          hover: null,
          editing: null,
          marquee: null,
          guides: [],
          peers: [],
          draft: null,
          target: null,
          grid: true,
        },
        width,
        height,
        palette,
      );
    });
    return () => {
      cancelled = true;
    };
    // `load` is a new function on every render; `version` says when the picture is really stale
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palette, version]);

  return <canvas ref={ref} aria-hidden style={{ width: '100%', height: '100%', display: 'block' }} />;
}
