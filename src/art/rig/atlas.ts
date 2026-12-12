/**
 * Packs the sliced parts of one rig into a single atlas image (one texture per unit instead
 * of a dozen: fewer texture switches when many units are on screen). Pure: shelf packing of
 * rectangles, tallest first; `scripts/import-art.ts` copies the pixels.
 */
export interface AtlasRect {
  name: string;
  w: number;
  h: number;
}

export interface AtlasLayout {
  w: number;
  h: number;
  frames: Record<string, { x: number; y: number }>;
}

/** Gap between packed parts, so linear filtering never bleeds a neighbour into an edge. */
export const ATLAS_GAP = 2;

export function packAtlas(rects: readonly AtlasRect[], maxW = 1024, gap = ATLAS_GAP): AtlasLayout {
  const order = [...rects].sort((a, b) => b.h - a.h || b.w - a.w || a.name.localeCompare(b.name));
  const widest = order.reduce((m, r) => Math.max(m, r.w), 0);
  const rowW = Math.max(maxW, widest);
  const frames: AtlasLayout["frames"] = {};
  let x = 0;
  let y = 0;
  let shelf = 0;
  let w = 0;
  for (const r of order) {
    if (x > 0 && x + r.w > rowW) {
      y += shelf + gap;
      x = 0;
      shelf = 0;
    }
    frames[r.name] = { x, y };
    x += r.w + gap;
    shelf = Math.max(shelf, r.h);
    w = Math.max(w, x - gap);
  }
  return { w: Math.max(1, w), h: Math.max(1, y + shelf), frames };
}
