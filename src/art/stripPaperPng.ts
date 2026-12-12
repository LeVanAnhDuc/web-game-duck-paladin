/**
 * AI full-body PNGs (Gemini) come painted on an opaque cream paper, unlike the SVGs whose
 * paper is one element `stripBackground` can drop. This clears that paper by colour: the
 * paper tone is read off the image border, a flood fill from the border clears every
 * connected pixel close to it (so a cream robe inside the ink outline stays), and the 1 px
 * cut edge is un-blended from the paper so no cream fringe is left. Pure, for tests and
 * node scripts.
 */
export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** Largest per-channel distance from the paper tone that still counts as paper. */
export const PAPER_TOLERANCE = 30;

/** The paper tone: per-channel median of the border pixels. */
export function paperTone(img: RgbaImage): [number, number, number] {
  const { width: w, height: h, data } = img;
  const ch: number[][] = [[], [], []];
  const take = (x: number, y: number): void => {
    const i = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) (ch[c] as number[]).push(data[i + c]!);
  };
  for (let x = 0; x < w; x++) {
    take(x, 0);
    take(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    take(0, y);
    take(w - 1, y);
  }
  const median = (a: number[]): number => {
    const s = [...a].sort((p, q) => p - q);
    return s[Math.floor(s.length / 2)] ?? 255;
  };
  return [median(ch[0]!), median(ch[1]!), median(ch[2]!)];
}

/**
 * Paper showing through a closed gap (between a halberd shaft and the arm): exactly the
 * paper tone, so the tolerance is tight — skin and cream cloth sit 15+ away from it.
 */
export const HOLE_TOLERANCE = 10;
/** Smallest enclosed paper area cleared, as a share of the image (smaller is a highlight). */
export const HOLE_MIN = 0.001;

/** Marks enclosed regions of exact paper tone, big enough to be a gap, as cleared. */
function clearPaperHoles(
  data: Uint8Array,
  w: number,
  h: number,
  paper: [number, number, number],
  cleared: Uint8Array,
): void {
  const paperish = (p: number): boolean => {
    const i = p * 4;
    for (let c = 0; c < 3; c++) if (Math.abs(data[i + c]! - paper[c]!) > HOLE_TOLERANCE) return false;
    return true;
  };
  const min = Math.max(4, Math.round(HOLE_MIN * w * h));
  const seen = new Uint8Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || cleared[start] || !paperish(start)) continue;
    const comp = [start];
    seen[start] = 1;
    for (let k = 0; k < comp.length; k++) {
      const p = comp[k]!;
      const x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q < 0 || q >= w * h || seen[q] || cleared[q] || !paperish(q)) continue;
        seen[q] = 1;
        comp.push(q);
      }
    }
    if (comp.length >= min) for (const p of comp) cleared[p] = 1;
  }
}

/** Returns a new image with the border-connected paper, and paper seen through closed gaps, made transparent. */
export function stripPaperPng(img: RgbaImage, tolerance = PAPER_TOLERANCE): RgbaImage {
  const { width: w, height: h } = img;
  const data = new Uint8Array(img.data);
  const paper = paperTone(img);
  const near = (p: number): boolean => {
    const i = p * 4;
    if (data[i + 3]! === 0) return true;
    for (let c = 0; c < 3; c++) if (Math.abs(data[i + c]! - paper[c]!) > tolerance) return false;
    return true;
  };
  const cleared = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (p: number): void => {
    if (!cleared[p] && near(p)) {
      cleared[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x);
    seed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    seed(y * w);
    seed(y * w + w - 1);
  }
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w;
    if (x > 0) seed(p - 1);
    if (x < w - 1) seed(p + 1);
    if (p >= w) seed(p - w);
    if (p < (h - 1) * w) seed(p + w);
  }
  clearPaperHoles(data, w, h, paper, cleared);
  for (let p = 0; p < w * h; p++) if (cleared[p]) data[p * 4 + 3] = 0;

  // 1 px feather: an edge pixel is part ink, part paper; recover the ink and its coverage
  for (let p = 0; p < w * h; p++) {
    if (cleared[p]) continue;
    const x = p % w;
    const edge =
      (x > 0 && cleared[p - 1]) ||
      (x < w - 1 && cleared[p + 1]) ||
      (p >= w && cleared[p - w]) ||
      (p < (h - 1) * w && cleared[p + w]);
    if (!edge) continue;
    const i = p * 4;
    let a = 0;
    for (let c = 0; c < 3; c++) {
      const bg = paper[c]!;
      const v = data[i + c]!;
      // coverage needed to pull this channel away from the paper, towards black or white
      const need = v < bg ? (bg - v) / bg : bg < 255 ? (v - bg) / (255 - bg) : 0;
      a = Math.max(a, need);
    }
    if (a <= 0.02) {
      data[i + 3] = 0;
      continue;
    }
    a = Math.min(1, a);
    for (let c = 0; c < 3; c++) {
      data[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c]! - paper[c]! * (1 - a)) / a)));
    }
    data[i + 3] = Math.round(a * 255);
  }
  return { width: w, height: h, data };
}

/**
 * Box-filter downscale so the longer side is at most `max` px (alpha-weighted, so cleared
 * paper does not bleed into the edge colour). Returns the image as is when already small.
 */
export function downscale(img: RgbaImage, max: number): RgbaImage {
  const { width: w, height: h, data } = img;
  const k = Math.max(w, h) / max;
  if (k <= 1) return img;
  const W = Math.max(1, Math.round(w / k));
  const H = Math.max(1, Math.round(h / k));
  const out = new Uint8Array(W * H * 4);
  for (let Y = 0; Y < H; Y++) {
    const y0 = Math.floor((Y * h) / H);
    const y1 = Math.max(y0 + 1, Math.floor(((Y + 1) * h) / H));
    for (let X = 0; X < W; X++) {
      const x0 = Math.floor((X * w) / W);
      const x1 = Math.max(x0 + 1, Math.floor(((X + 1) * w) / W));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * w + x) * 4;
          const al = data[i + 3]!;
          r += data[i]! * al;
          g += data[i + 1]! * al;
          b += data[i + 2]! * al;
          a += al;
          n++;
        }
      }
      const o = (Y * W + X) * 4;
      if (a > 0) {
        out[o] = Math.round(r / a);
        out[o + 1] = Math.round(g / a);
        out[o + 2] = Math.round(b / a);
      }
      out[o + 3] = Math.round(a / n);
    }
  }
  return { width: W, height: H, data: out };
}
