import { union } from '@/geometry/box';
import type { ShapeLookup } from '@/geometry/connector';
import type { Shape } from '@/model/types';
import { draw, shapeBounds } from './draw';
import type { Palette } from './palette';

/** Renders the shapes off screen at double resolution with the board's own renderer. */
export function toPng(
  shapes: Shape[],
  lookup: ShapeLookup,
  palette: Palette,
  scale = 2,
  margin = 32,
): Promise<Blob | null> {
  const area = union(shapes.map((s) => shapeBounds(s, lookup))) ?? { x: 0, y: 0, w: 100, h: 100 };
  const width = Math.ceil(area.w + margin * 2);
  const height = Math.ceil(area.h + margin * 2);
  // browsers refuse canvases past about 16k pixels a side: a huge board is scaled down to fit
  const k = Math.min(scale, 8000 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * k);
  canvas.height = Math.round(height * k);
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  draw(
    ctx,
    {
      shapes,
      lookup,
      camera: { x: area.x - margin, y: area.y - margin, zoom: 1 },
      selection: new Set(),
      hover: null,
      editing: null,
      marquee: null,
      guides: [],
      peers: [],
      draft: null,
      target: null,
      grid: false,
    },
    width,
    height,
    palette,
  );
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
