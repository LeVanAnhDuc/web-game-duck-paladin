/**
 * Pure processing of the UI art in `<ART_INCOMING>/ui/` (no I/O; `scripts/import-art.ts`
 * reads and writes the PNGs): the 4 x 3 widget sheet `ui_kit.png` is cut into its twelve
 * parts, the square `panel_frame.png` becomes a symmetric frame with a see-through middle,
 * and every part gets measured 9-slice insets (how far in from each side the image stops
 * changing, so the middle can stretch) and its inner box (where a fill or a label sits).
 */
import type { Rgba } from "./rig/slice";
import { downscale } from "./stripPaperPng";

/** The kit sheet's cells, row by row (assets/incoming/ui/ui_kit.png). */
export const UI_KIT_PARTS = [
  "button",
  "buttonPressed",
  "buttonDisabled",
  "roundButton",
  "tabActive",
  "tabInactive",
  "slot",
  "slotSelected",
  "ribbon",
  "badge",
  "barFrame",
  "barFill",
] as const;
export const UI_KIT_COLS = 4;
export const UI_KIT_ROWS = 3;

/**
 * Every image the UI atlas holds: the kit parts, the panel frame, and the secondary button
 * (the normal plate recoloured from vermilion to cream: the kit has no neutral plate, and
 * the grey disabled plate made secondary buttons read as disabled).
 */
export type UiPartName = (typeof UI_KIT_PARTS)[number] | "panel" | "buttonSecondary";

/** Vermilion body pixel: red well above both green and blue (gold has green near its red). */
const isRedBody = (r: number, g: number, b: number): boolean => r > 90 && g < r * 0.5 && b < r * 0.5;

/**
 * Recolours a plate's vermilion body to `to`, keeping its shading (each pixel scaled by its
 * luminance against the body's median), its gold rim, gold scrolls and ink outline.
 */
export function recolourBody(img: Rgba, to: readonly [number, number, number]): Rgba {
  const { width: w, height: h } = img;
  const data = new Uint8Array(img.data);
  const ls: number[] = [];
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (data[i + 3]! > 200 && isRedBody(data[i]!, data[i + 1]!, data[i + 2]!)) ls.push(lum(data[i]!, data[i + 1]!, data[i + 2]!));
  }
  ls.sort((a, b) => a - b);
  const med = Math.max(1, ls[Math.floor(ls.length / 2)] ?? 1);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (!isRedBody(data[i]!, data[i + 1]!, data[i + 2]!)) continue;
    const k = Math.min(1.08, lum(data[i]!, data[i + 1]!, data[i + 2]!) / med);
    for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round(to[c]! * k)));
  }
  return { width: w, height: h, data };
}

/**
 * A part's 9-slice insets. The bar fill's are made symmetric (the smaller side): its
 * highlight ends early on the right, which would otherwise make a short fill's minimum width
 * four times its round cap; stretching the highlight's end is invisible.
 */
export function partInsets(name: UiPartName, img: Rgba): Insets {
  const i = measureInsets(img);
  if (name !== "barFill") return i;
  const m = Math.min(i.l, i.r);
  return { ...i, l: m, r: m };
}

/** Pixels from each side: 9-slice insets, or the inner box of a part. */
export interface Insets {
  l: number;
  r: number;
  t: number;
  b: number;
}

/** A light pixel the backdrop flood may cross: the white page and the soft glow fading into it. */
export const LIGHT_LUM = 215;
export const LIGHT_LO = 140;
/** An edge pixel whose darkest channel is at least this is part page, and is un-blended. */
export const EDGE_BLEND_LO = 96;

const lum = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * Makes the white page see-through, keeping everything an outline encloses (the paper inside
 * a slot, the cream of a tab). A flood fill from the border crosses light pixels only; each
 * one it reaches loses its white "colour to alpha", so a glow fading into the page keeps its
 * tint as partial transparency. The 1 px edge where the flood stopped is un-blended the same
 * way, so no white fringe is left around an ink outline.
 */
export function whiteToAlpha(img: Rgba, minLum = LIGHT_LUM, minLo = LIGHT_LO): Rgba {
  const { width: w, height: h } = img;
  const data = new Uint8Array(img.data);
  const light = (p: number): boolean => {
    const i = p * 4;
    if (data[i + 3] === 0) return true;
    const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
    return lum(r, g, b) >= minLum && Math.min(r, g, b) >= minLo;
  };
  const reached = new Uint8Array(w * h);
  const stack: number[] = [];
  const seed = (p: number): void => {
    if (!reached[p] && light(p)) {
      reached[p] = 1;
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
  const unwhite = (p: number): void => {
    const i = p * 4;
    const lo = Math.min(data[i]!, data[i + 1]!, data[i + 2]!);
    const a = (255 - lo) / 255;
    if (a <= 0.03) {
      data[i + 3] = 0;
      return;
    }
    for (let c = 0; c < 3; c++) data[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c]! - 255 * (1 - a)) / a)));
    data[i + 3] = Math.round(Math.min(data[i + 3]! / 255, a) * 255);
  };
  for (let p = 0; p < w * h; p++) {
    if (reached[p]) {
      unwhite(p);
      continue;
    }
    const x = p % w;
    const edge = (x > 0 && reached[p - 1]) || (x < w - 1 && reached[p + 1]) || (p >= w && reached[p - w]) || (p < (h - 1) * w && reached[p + w]);
    // only a pixel blended with the page is lighter than the paint itself: solid ink, red
    // and gold (a dark channel) stay opaque
    if (edge && Math.min(data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!) >= EDGE_BLEND_LO) unwhite(p);
  }
  return { width: w, height: h, data };
}

/** Bounds of the pixels with alpha above `threshold`, or null when there are none. */
export function alphaBox(img: Rgba, threshold = 24): { x: number; y: number; w: number; h: number } | null {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++)
      if (img.data[(y * img.width + x) * 4 + 3]! > threshold) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Copy of a rectangle; pixels outside the image are transparent. */
export function crop(img: Rgba, x: number, y: number, w: number, h: number): Rgba {
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const sx = x + i, sy = y + j;
      if (sx < 0 || sy < 0 || sx >= img.width || sy >= img.height) continue;
      const from = (sy * img.width + sx) * 4;
      data.set(img.data.subarray(from, from + 4), (j * w + i) * 4);
    }
  return { width: w, height: h, data };
}

/** Crops to the drawn pixels plus `pad` transparent px; null when nothing is drawn. */
export function trimAlpha(img: Rgba, pad = 2, threshold = 24): Rgba | null {
  const b = alphaBox(img, threshold);
  return b ? crop(img, b.x - pad, b.y - pad, b.w + 2 * pad, b.h + 2 * pad) : null;
}

/**
 * Drops columns at the left and right edges that are almost empty: the ground line a tab is
 * drawn standing on runs past the tab's sides, and would otherwise stretch with it.
 */
export function dropThinEdgeColumns(img: Rgba, share = 0.12): Rgba {
  const { width: w, height: h, data } = img;
  const count = (x: number): number => {
    let n = 0;
    for (let y = 0; y < h; y++) if (data[(y * w + x) * 4 + 3]! > 32) n++;
    return n;
  };
  const min = share * h;
  let x0 = 0;
  while (x0 < w - 1 && count(x0) < min) x0++;
  let x1 = w - 1;
  while (x1 > x0 && count(x1) < min) x1--;
  return crop(img, x0, 0, x1 - x0 + 1, h);
}

/**
 * Rebuilds a frame from its top-left quarter, mirrored into the other three: the drawn panel
 * is not quite square and has a page curl in one corner, and a 9-slice needs straight,
 * matching sides.
 */
export function mirrorQuadrant(img: Rgba): Rgba {
  const qw = Math.floor(img.width / 2);
  const qh = Math.floor(img.height / 2);
  const w = qw * 2, h = qh * 2;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = x < qw ? x : w - 1 - x;
      const sy = y < qh ? y : h - 1 - y;
      const from = (sy * img.width + sx) * 4;
      data.set(img.data.subarray(from, from + 4), (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

/**
 * Clears the paper in the middle of a frame: a flood from the centre through pixels within
 * `tol` of the centre colour (per channel). Ornaments in the corners stay; the game draws
 * its own paper underneath, so a panel can also be see-through.
 */
export function clearInterior(img: Rgba, tol = 28): Rgba {
  const { width: w, height: h } = img;
  const data = new Uint8Array(img.data);
  const c0 = ((Math.floor(h / 2) * w + Math.floor(w / 2)) * 4);
  const ref = [data[c0]!, data[c0 + 1]!, data[c0 + 2]!];
  const near = (p: number): boolean => {
    const i = p * 4;
    if (data[i + 3]! === 0) return false;
    for (let c = 0; c < 3; c++) if (Math.abs(data[i + c]! - ref[c]!) > tol) return false;
    return true;
  };
  const stack = [c0 / 4];
  const done = new Uint8Array(w * h);
  done[c0 / 4] = 1;
  while (stack.length) {
    const p = stack.pop()!;
    data[p * 4 + 3] = 0;
    const x = p % w;
    for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
      if (q < 0 || q >= w * h || done[q] || !near(q)) continue;
      done[q] = 1;
      stack.push(q);
    }
  }
  return { width: w, height: h, data };
}

/** Premultiplied distance of two pixels (transparent pixels match whatever their colour). */
function pixelDiff(d: Uint8Array, i: number, j: number): number {
  const ai = d[i + 3]! / 255, aj = d[j + 3]! / 255;
  let s = Math.abs(d[i + 3]! - d[j + 3]!);
  for (let c = 0; c < 3; c++) s += Math.abs(d[i + c]! * ai - d[j + c]! * aj);
  return s;
}

/**
 * Summed premultiplied RGBA distance above which a pixel "changes": soft shading and paper
 * grain stay under it, gold ornaments on red or ink on paper are far over it.
 */
export const INSET_TOLERANCE = 100;

/**
 * 9-slice insets: walking out from the centre column (row), the first column (row) that
 * differs from it marks where the side begins. A column differs when more than 1% of its
 * pixels are off by more than `tol`. `margin` px are added so
 * the stretch never samples the last changing pixel.
 */
export function measureInsets(img: Rgba, tol = INSET_TOLERANCE, margin = 2): Insets {
  const { width: w, height: h, data } = img;
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const colSame = (x: number): boolean => {
    let bad = 0;
    for (let y = 0; y < h; y++) if (pixelDiff(data, (y * w + x) * 4, (y * w + cx) * 4) > tol) bad++;
    return bad <= Math.floor(h * 0.01);
  };
  const rowSame = (y: number): boolean => {
    let bad = 0;
    for (let x = 0; x < w; x++) if (pixelDiff(data, (y * w + x) * 4, (cy * w + x) * 4) > tol) bad++;
    return bad <= Math.floor(w * 0.01);
  };
  let l = cx;
  while (l > 0 && colSame(l - 1)) l--;
  let r = cx;
  while (r < w - 1 && colSame(r + 1)) r++;
  let t = cy;
  while (t > 0 && rowSame(t - 1)) t--;
  let b = cy;
  while (b < h - 1 && rowSame(b + 1)) b++;
  return {
    l: Math.min(cx, l + margin),
    r: Math.min(w - 1 - cx, w - 1 - r + margin),
    t: Math.min(cy, t + margin),
    b: Math.min(h - 1 - cy, h - 1 - b + margin),
  };
}

/**
 * The inner box: from the centre pixel outward along the middle row and column, as long as
 * the colour stays within `tol` of the centre's. Where a tier fill or a label goes.
 */
export function measureInner(img: Rgba, tol = 36): Insets {
  const { width: w, height: h, data } = img;
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const c = (cy * w + cx) * 4;
  const like = (x: number, y: number): boolean => {
    const i = (y * w + x) * 4;
    if (Math.abs(data[i + 3]! - data[c + 3]!) > tol) return false;
    for (let k = 0; k < 3; k++) if (Math.abs(data[i + k]! - data[c + k]!) > tol) return false;
    return true;
  };
  let x0 = cx;
  while (x0 > 0 && like(x0 - 1, cy)) x0--;
  let x1 = cx;
  while (x1 < w - 1 && like(x1 + 1, cy)) x1++;
  let y0 = cy;
  while (y0 > 0 && like(cx, y0 - 1)) y0--;
  let y1 = cy;
  while (y1 < h - 1 && like(cx, y1 + 1)) y1++;
  return { l: x0, r: w - 1 - x1, t: y0, b: h - 1 - y1 };
}

/**
 * A grey version to tint at runtime: luminance scaled so the body (median of the opaque
 * pixels) sits at `body`, highlights brighter, the ink outline still dark. The jade bar
 * fill becomes a fill of any colour (son hp, tím enemy, nghệ energy) with its highlights.
 */
export function toTintable(img: Rgba, body = 230): Rgba {
  const { width: w, height: h } = img;
  const data = new Uint8Array(img.data);
  const ls: number[] = [];
  for (let p = 0; p < w * h; p++) if (data[p * 4 + 3]! > 200) ls.push(lum(data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!));
  ls.sort((a, b) => a - b);
  const med = ls[Math.floor(ls.length / 2)] ?? 128;
  const k = body / Math.max(1, med);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    const v = Math.max(0, Math.min(255, Math.round(lum(data[i]!, data[i + 1]!, data[i + 2]!) * k)));
    data[i] = data[i + 1] = data[i + 2] = v;
  }
  return { width: w, height: h, data };
}

/** Kit parts and the panel ship at half the drawn size (still above the phone's device px). */
export const UI_ART_SCALE = 0.5;
/** Longest side of the shipped panel frame. */
export const PANEL_SIDE = 512;
/** Px cut off each side of a kit cell before anything else: the grey grid lines. */
export const KIT_CELL_INSET = 16;

const half = (img: Rgba, k: number): Rgba => downscale(img, Math.max(1, Math.round(Math.max(img.width, img.height) * k)));

/** Cuts the kit sheet into its parts: page cleared, trimmed, scaled for shipping. Empty cells are left out. */
export function sliceUiKit(sheet: Rgba, scale = UI_ART_SCALE): Partial<Record<UiPartName, Rgba>> {
  const cw = Math.floor(sheet.width / UI_KIT_COLS);
  const ch = Math.floor(sheet.height / UI_KIT_ROWS);
  const out: Partial<Record<UiPartName, Rgba>> = {};
  UI_KIT_PARTS.forEach((name, i) => {
    const col = i % UI_KIT_COLS;
    const row = Math.floor(i / UI_KIT_COLS);
    const cell = crop(sheet, col * cw + KIT_CELL_INSET, row * ch + KIT_CELL_INSET, cw - 2 * KIT_CELL_INSET, ch - 2 * KIT_CELL_INSET);
    let img = whiteToAlpha(cell);
    if (name === "tabActive" || name === "tabInactive") img = dropThinEdgeColumns(img);
    const cut = trimAlpha(img);
    if (!cut) return;
    const small = half(cut, scale);
    out[name] = name === "barFill" ? toTintable(small) : small;
  });
  return out;
}

/** The panel frame: page cleared, made symmetric, middle cleared, scaled to PANEL_SIDE. */
export function preparePanel(img: Rgba, side = PANEL_SIDE): Rgba | null {
  const cut = trimAlpha(whiteToAlpha(img), 0, 128);
  if (!cut) return null;
  return clearInterior(downscale(mirrorQuadrant(cut), side));
}

/**
 * Zeroes the colour of fully transparent pixels in place (it is never drawn, and a flat zero
 * compresses far better than the paper colour left behind). Returns the image.
 */
export function clearHidden(img: Rgba): Rgba {
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] === 0) img.data[i] = img.data[i + 1] = img.data[i + 2] = 0;
  return img;
}

/**
 * Rounds every colour channel to a multiple of `step` in place (alpha untouched): 6 bits a
 * channel is invisible on this flat folk-print art and cuts the atlas by about a third.
 */
export function posterize(img: Rgba, step = 4): Rgba {
  for (let i = 0; i < img.data.length; i++) if ((i & 3) !== 3) img.data[i] = Math.min(255, Math.round(img.data[i]! / step) * step);
  return img;
}

/** Content of `public/art/ui/ui.json`: the atlas and, per part, its frame, insets and inner box. */
export interface UiJson {
  atlas: { w: number; h: number };
  parts: Partial<Record<UiPartName, { x: number; y: number; w: number; h: number; insets: Insets; inner: Insets }>>;
  /** The Hub backdrop under the site root, or null. */
  hubBg: string | null;
}

const insetsSource = (i: Insets): string => `{ l: ${i.l}, r: ${i.r}, t: ${i.t}, b: ${i.b} }`;

/** Body of `UI_ART` in manifest.generated.ts (`null` when no UI art was imported). */
export function uiManifestSource(json: UiJson | null): string {
  if (!json || Object.keys(json.parts).length === 0) return "null";
  const parts = Object.entries(json.parts)
    .map(([name, p]) => `    ${name}: { x: ${p.x}, y: ${p.y}, w: ${p.w}, h: ${p.h}, insets: ${insetsSource(p.insets)}, inner: ${insetsSource(p.inner)} },`)
    .join("\n");
  return `{\n  atlas: "art/ui/ui.png",\n  size: { w: ${json.atlas.w}, h: ${json.atlas.h} },\n  hubBg: ${json.hubBg ? `"${json.hubBg}"` : "null"},\n  parts: {\n${parts}\n  },\n}`;
}
