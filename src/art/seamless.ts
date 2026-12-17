/**
 * AI backdrops (Gemini) are painted as one picture, but the battle tiles the far layer, so its
 * left and right edges meet. This makes them meet exactly: within `band` columns of each edge
 * the picture is cross-faded towards the mirror average of the two edges, so the last and the
 * first column become the same colour and nothing but a soft ghost is left of the old step.
 * Width and height are unchanged, so positions measured on the picture still hold. Pure.
 */
import type { RgbaImage } from "./stripPaperPng";

export function makeSeamless(img: RgbaImage, band: number): RgbaImage {
  const { width: w, height: h, data } = img;
  const n = Math.min(Math.max(0, Math.floor(band)), Math.floor(w / 2));
  const out = new Uint8Array(data);
  for (let y = 0; y < h; y++) {
    for (let k = 0; k < n; k++) {
      const t = k / n; // 0 at the seam (the mirror average), 1 at the band's inner edge (the original)
      const l = (y * w + k) * 4;
      const r = (y * w + (w - 1 - k)) * 4;
      for (let c = 0; c < 4; c++) {
        const a = (data[l + c]! + data[r + c]!) / 2;
        out[l + c] = Math.round(a + (data[l + c]! - a) * t);
        out[r + c] = Math.round(a + (data[r + c]! - a) * t);
      }
    }
  }
  return { width: w, height: h, data: out };
}
