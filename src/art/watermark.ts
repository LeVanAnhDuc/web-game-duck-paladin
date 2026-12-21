/**
 * Erasing the Gemini sparkle from AI art before it is imported (design chapters-4-5 §3.1).
 * The star sits on a smooth patch (sky, water, cream paper), so each row of its rect is
 * redrawn as a straight blend between the pixels just outside the rect on that row.
 */
import type { Rgba } from "./rig/slice";

/**
 * A copy of `img` whose rect `[x, y, w, h]` is filled row by row with the linear blend between
 * the pixel just left and just right of the rect; a rect touching an image edge copies the one
 * neighbour it has. The rect is clipped to the image; pixels outside it are unchanged.
 */
export function patchRegion(img: Rgba, rect: [x: number, y: number, w: number, h: number]): Rgba {
  const { width, height } = img;
  const data = img.data.slice();
  const x0 = Math.max(0, Math.floor(rect[0]));
  const y0 = Math.max(0, Math.floor(rect[1]));
  const x1 = Math.min(width, Math.floor(rect[0] + rect[2]));
  const y1 = Math.min(height, Math.floor(rect[1] + rect[3]));
  const hasLeft = x0 > 0;
  const hasRight = x1 < width;
  if (x1 <= x0 || y1 <= y0 || (!hasLeft && !hasRight)) return { width, height, data };
  const span = x1 - x0 + 1;
  for (let y = y0; y < y1; y++) {
    const li = (y * width + (hasLeft ? x0 - 1 : x1)) * 4;
    const ri = (y * width + (hasRight ? x1 : x0 - 1)) * 4;
    for (let x = x0; x < x1; x++) {
      const t = (x - x0 + 1) / span;
      const o = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) {
        const l = img.data[li + c] ?? 0;
        const r = img.data[ri + c] ?? 0;
        data[o + c] = Math.round(l + (r - l) * t);
      }
    }
  }
  return { width, height, data };
}
