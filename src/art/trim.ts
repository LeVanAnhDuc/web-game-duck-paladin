export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Bounding box of the pixels whose alpha exceeds `threshold` in RGBA data of w x h.
 * The imported art sits somewhere inside a square canvas with transparent margins, so
 * sizing sprites by their full texture would make every character a different size.
 * Returns the full image when nothing is opaque.
 */
export function alphaBounds(data: ArrayLike<number>, w: number, h: number, threshold = 16): Bounds {
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let x = 0; x < w; x++) {
      if ((data[row + x * 4 + 3] ?? 0) > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w, h };
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
