/**
 * Pure slicing of an AI part sheet into rig parts (no I/O; `scripts/import-art.ts` reads and
 * writes the PNGs). A sheet is a white page cut into SHEET_COLS x SHEET_ROWS equal cells,
 * possibly separated by light-grey or black grid lines, one body part per cell.
 *
 * Per cell: inset the rect past the grid line → treat any straight full-length line along the
 * cell edge as backdrop → flood-fill the backdrop (near-white and neutral light grey) from the
 * cell border, so light areas enclosed by an ink outline (cream sleeves, highlights) survive →
 * also clear large enclosed paper-white gaps (between a bow and its string) → un-blend the 1 px cut edge from white so no white fringe is left → drop stray specks → trim
 * to the content plus padding. A cell with almost nothing left is an empty slot.
 */
import { SHEET_COLS, SHEET_ROWS, TEMPLATE_PARTS, type RigTemplate } from "./templates";

export interface Rgba {
  width: number;
  height: number;
  /** RGBA, row-major, 4 bytes per pixel. */
  data: Uint8Array;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A trimmed part: `content` is the drawn shape's box inside the padded `image`. */
export interface Cut {
  image: Rgba;
  content: Box;
}

export type Anchor = [number, number];

export interface SlicedPart {
  name: string;
  image: Rgba;
  w: number;
  h: number;
  /** Pivot, normalised to the part image: [0,0] top-left, [1,1] bottom-right. */
  anchor: Anchor;
}

export interface SliceOptions {
  /** Anchor overrides by part name (from `<id>_rig.json`). */
  anchors?: Record<string, Anchor>;
  /** Parts whose enclosed paper-white areas are drawn white, not gaps (from `<id>_rig.json`). */
  keepWhite?: readonly string[];
  /** Cell remap by part name, [col, row] 0-based (from `<id>_rig.json`), for a sheet drawn out of order. */
  cells?: Record<string, readonly [number, number]>;
  /** Pixels cut off every side of a cell before anything else, to drop grid lines. Default 6. */
  inset?: number;
  /** Transparent margin kept around a trimmed part. Default 4. */
  pad?: number;
}

export const DEFAULT_INSET = 6;
export const DEFAULT_PAD = 4;

/** How far in from a cell edge a grid line is looked for, after the inset. */
const LINE_BAND = 8;
/** Share of a row/column that must be drawn for it to count as a grid line. */
const LINE_FILL = 0.9;

export function cropRgba(img: Rgba, x: number, y: number, w: number, h: number): Rgba {
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) {
    const from = ((y + j) * img.width + x) * 4;
    data.set(img.data.subarray(from, from + w * 4), j * w * 4);
  }
  return { width: w, height: h, data };
}

/** Page white (every channel > 235) or a neutral light grey such as a grid line or paper noise. */
function isBackdrop(r: number, g: number, b: number): boolean {
  const lo = Math.min(r, g, b);
  const hi = Math.max(r, g, b);
  return lo > 235 || (hi - lo <= 10 && lo > 190);
}

/**
 * Rows and columns near the edge that are drawn almost end to end: a grid line (any colour)
 * the inset did not fully remove. Parts never span a whole cell, so this cannot hit art.
 */
function gridLineMask(img: Rgba): Uint8Array {
  const { width: w, height: h, data } = img;
  const mask = new Uint8Array(w * h);
  const drawn = (x: number, y: number): boolean => {
    const i = (y * w + x) * 4;
    return !isBackdrop(data[i]!, data[i + 1]!, data[i + 2]!);
  };
  const band = Math.min(LINE_BAND, Math.floor(Math.min(w, h) / 4));
  const rows = [...Array(band).keys()].flatMap((k) => [k, h - 1 - k]);
  const cols = [...Array(band).keys()].flatMap((k) => [k, w - 1 - k]);
  for (const y of rows) {
    let n = 0;
    for (let x = 0; x < w; x++) if (drawn(x, y)) n++;
    if (n >= LINE_FILL * w) for (let x = 0; x < w; x++) mask[y * w + x] = 1;
  }
  for (const x of cols) {
    let n = 0;
    for (let y = 0; y < h; y++) if (drawn(x, y)) n++;
    if (n >= LINE_FILL * h) for (let y = 0; y < h; y++) mask[y * w + x] = 1;
  }
  return mask;
}

export interface BackdropOptions {
  /** Keep enclosed paper-white areas (a white robe). Default false: they are see-through gaps. */
  keepWhite?: boolean;
  /** Smallest enclosed paper-white area cleared, as a share of the cell. Default 1%. */
  holeMin?: number;
}

export const DEFAULT_HOLE_MIN = 0.01;

/** Paper white exactly as the page is: brighter and greyer than any cream or highlight. */
function isPaper(r: number, g: number, b: number): boolean {
  return Math.min(r, g, b) >= 248 && Math.max(r, g, b) - Math.min(r, g, b) <= 6;
}

/**
 * Marks as cleared the paper-white regions an outline encloses that are large enough to be
 * page showing through (the gap between a bow and its string, a strap loop), not a highlight
 * or an eye white.
 */
function clearWhiteHoles(data: Uint8Array, w: number, h: number, cleared: Uint8Array, holeMin: number): void {
  const seen = new Uint8Array(w * h);
  const min = Math.max(1, Math.round(holeMin * w * h));
  const paper = (p: number): boolean => isPaper(data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!);
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || cleared[start] || !paper(start)) continue;
    const comp = [start];
    seen[start] = 1;
    for (let k = 0; k < comp.length; k++) {
      const p = comp[k]!;
      const x = p % w;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (q < 0 || q >= w * h || seen[q] || cleared[q] || !paper(q)) continue;
        seen[q] = 1;
        comp.push(q);
      }
    }
    if (comp.length >= min) for (const p of comp) cleared[p] = 1;
  }
}

/**
 * Makes the backdrop transparent: a flood fill from the border through backdrop pixels (and
 * grid lines along the edge), so enclosed light areas are kept. The opaque pixels left on the
 * cut edge are un-blended from white (alpha from their darkness) to avoid a white fringe.
 * Returns a new image.
 */
export function removeBackdrop(img: Rgba, opts: BackdropOptions = {}): Rgba {
  const { width: w, height: h } = img;
  const data = new Uint8Array(img.data);
  const line = gridLineMask(img);
  const cleared = new Uint8Array(w * h);
  const passable = (p: number): boolean =>
    line[p] === 1 || isBackdrop(data[p * 4]!, data[p * 4 + 1]!, data[p * 4 + 2]!);

  const stack: number[] = [];
  const seed = (p: number): void => {
    if (!cleared[p] && passable(p)) {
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

  if (!opts.keepWhite) clearWhiteHoles(data, w, h, cleared, opts.holeMin ?? DEFAULT_HOLE_MIN);

  for (let p = 0; p < w * h; p++) if (cleared[p]) data[p * 4 + 3] = 0;

  // 1 px feather: an edge pixel is part ink, part white page; recover the ink and its coverage.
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
    const lo = Math.min(data[i]!, data[i + 1]!, data[i + 2]!);
    const a = (255 - lo) / 255;
    if (a <= 0.02) {
      data[i + 3] = 0;
      continue;
    }
    for (let c = 0; c < 3; c++) {
      data[i + c] = Math.max(0, Math.min(255, Math.round((data[i + c]! - 255 * (1 - a)) / a)));
    }
    data[i + 3] = Math.round(a * 255);
  }
  return { width: w, height: h, data };
}

/**
 * Drops connected specks (paper noise, a grid-line stub) and crops to what is left plus `pad`
 * px. Returns null when nothing part-sized remains: the cell was empty.
 */
export function trimToContent(img: Rgba, pad = DEFAULT_PAD): Cut | null {
  const { width: w, height: h } = img;
  const data = new Uint8Array(img.data);
  const area = w * h;
  const minSpeck = Math.max(12, Math.round(area * 0.002));
  const minPart = Math.max(24, Math.round(area * 0.003));

  const label = new Int32Array(area);
  const comps: Array<{ pixels: number[]; edge: boolean }> = [];
  let next = 0;
  for (let start = 0; start < area; start++) {
    if (label[start] || data[start * 4 + 3] === 0) continue;
    next++;
    const comp: number[] = [start];
    label[start] = next;
    for (let k = 0; k < comp.length; k++) {
      const p = comp[k]!;
      const px = p % w;
      const py = (p - px) / w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = px + dx;
          const ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (!label[q] && data[q * 4 + 3] !== 0) {
            label[q] = next;
            comp.push(q);
          }
        }
    }
    if (comp.length < minSpeck) {
      for (const p of comp) data[p * 4 + 3] = 0;
      continue;
    }
    let cx0 = w, cy0 = h, cx1 = -1, cy1 = -1;
    for (const p of comp) {
      const px = p % w;
      const py = (p - px) / w;
      if (px < cx0) cx0 = px;
      if (px > cx1) cx1 = px;
      if (py < cy0) cy0 = py;
      if (py > cy1) cy1 = py;
    }
    const thin = Math.min(cx1 - cx0, cy1 - cy0) + 1;
    const long = Math.max(cx1 - cx0, cy1 - cy0) + 1;
    if (thin <= 5 && long >= 20 * thin && long >= Math.min(w, h) * 0.5) {
      // a stray straight grid line (sheets whose grid is not exactly at the cell borders)
      for (const p of comp) data[p * 4 + 3] = 0;
      continue;
    }
    const edge = cx0 === 0 || cy0 === 0 || cx1 === w - 1 || cy1 === h - 1;
    comps.push({ pixels: comp, edge });
  }
  // A drawing that spills over from the next cell (a sheet without grid lines) is cut by the
  // cell border: the cell's own part is its largest piece, and any other piece the border cuts
  // is dropped (detached details inside the cell stay).
  const largest = comps.reduce<(typeof comps)[number] | undefined>(
    (a, c) => (!a || c.pixels.length > a.pixels.length ? c : a),
    undefined,
  );
  let kept = 0;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (const c of comps) {
    if (c !== largest && c.edge) {
      for (const p of c.pixels) data[p * 4 + 3] = 0;
      continue;
    }
    kept += c.pixels.length;
    for (const p of c.pixels) {
      const px = p % w;
      const py = (p - px) / w;
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (py < y0) y0 = py;
      if (py > y1) y1 = py;
    }
  }
  if (kept < minPart) return null;

  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  const out: Rgba = { width: cw + 2 * pad, height: ch + 2 * pad, data: new Uint8Array((cw + 2 * pad) * (ch + 2 * pad) * 4) };
  for (let j = 0; j < ch; j++) {
    const from = ((y0 + j) * w + x0) * 4;
    out.data.set(data.subarray(from, from + cw * 4), ((j + pad) * out.width + pad) * 4);
  }
  return { image: out, content: { x: pad, y: pad, w: cw, h: ch } };
}

const LIMBS = new Set([
  "upperArmFront", "forearmFront", "upperArmBack", "forearmBack",
  "thighFront", "shinFront", "thighBack", "shinBack",
  "frontUpperNear", "frontLowerNear", "frontUpperFar", "frontLowerFar",
  "backUpperNear", "backLowerNear", "backUpperFar", "backLowerFar",
  "driverArm", "horseLegFrontNear", "horseLegFrontFar", "horseLegBackNear", "horseLegBackFar",
  "upperArm", "forearm", "legFrontNear", "legFrontFar", "legBackNear", "legBackFar",
  "tail",
]);
/**
 * Where a seated rider (one piece) sits on the mount: under the middle of the hips. Riders
 * are drawn with the legs hanging down, so the seat is a little over halfway down the image.
 */
export const RIDER_SEAT: Anchor = [0.5, 0.62];
const HANGING_HEADS = new Set(["head", "driverHead"]);

const round3 = (v: number): number => Math.round(v * 1000) / 1000;

/** Mean x (pixel centres) of the solid pixels in rows [ya, yb). */
function meanX(img: Rgba, ya: number, yb: number): { x: number; span: number } | null {
  let sum = 0, n = 0, lo = Infinity, hi = -Infinity;
  for (let y = ya; y < yb; y++)
    for (let x = 0; x < img.width; x++)
      if (img.data[(y * img.width + x) * 4 + 3]! > 128) {
        sum += x + 0.5;
        n++;
        lo = Math.min(lo, x);
        hi = Math.max(hi, x + 1);
      }
  return n ? { x: sum / n, span: hi - lo } : null;
}

/**
 * Where a head sits on the neck: the middle of the lowest solid run that is thick enough to be
 * a chin or neck (a fifth of the head's width), so hair strands or a beard tip hanging lower
 * do not pull the pivot off. Falls back to the bottom middle of the drawn box.
 */
function neckPoint(img: Rgba, c: Box): [number, number] {
  const minRun = Math.max(2, Math.round(c.w * 0.2));
  for (let y = c.y + c.h - 1; y >= c.y + c.h * 0.5; y--) {
    let best: [number, number] | null = null;
    let run = 0;
    for (let x = c.x; x <= c.x + c.w; x++) {
      const solid = x < c.x + c.w && img.data[(y * img.width + x) * 4 + 3]! > 128;
      if (solid) run++;
      else {
        if (run >= minRun && (!best || run > best[1] - best[0])) best = [x - run, x];
        run = 0;
      }
    }
    if (best) return [(best[0] + best[1]) / 2, y + 1];
  }
  return [c.x + c.w / 2, c.y + c.h];
}

/**
 * Grip of a weapon: along its principal axis, 30% of the length in from the end nearest the
 * bottom-left of the cell (the butt of a staff drawn horizontally, vertically or diagonally).
 */
function weaponGrip(img: Rgba): [number, number] {
  const pts: Array<[number, number]> = [];
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++)
      if (img.data[(y * img.width + x) * 4 + 3]! > 128) pts.push([x + 0.5, y + 0.5]);
  if (!pts.length) return [img.width / 2, img.height / 2];
  let mx = 0, my = 0;
  for (const [x, y] of pts) { mx += x; my += y; }
  mx /= pts.length;
  my /= pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) {
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
    sxy += (x - mx) * (y - my);
  }
  const theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ux = Math.cos(theta);
  const uy = Math.sin(theta);
  let lo = Infinity, hi = -Infinity;
  for (const [x, y] of pts) {
    const t = (x - mx) * ux + (y - my) * uy;
    if (t < lo) lo = t;
    if (t > hi) hi = t;
  }
  lo -= 0.5;
  hi += 0.5;
  const endA: [number, number] = [mx + lo * ux, my + lo * uy];
  const endB: [number, number] = [mx + hi * ux, my + hi * uy];
  const toBottomLeft = (p: [number, number]): number => p[0] ** 2 + (img.height - p[1]) ** 2;
  const [butt, tip] = toBottomLeft(endA) <= toBottomLeft(endB) ? [endA, endB] : [endB, endA];
  return [butt[0] + 0.3 * (tip[0] - butt[0]), butt[1] + 0.3 * (tip[1] - butt[1])];
}

/**
 * Default pivot of a part, normalised to its image. Limbs (and a tail) hang from the middle
 * of their top joint, a head sits on the bottom middle of its chin/neck, a weapon is gripped
 * 30% in from its butt, and everything else (torso, beast body, wheel, accessory) turns
 * about its centre. A seated rider sits on RIDER_SEAT and a rider's accessory (a flag) is
 * held at its lowest point, the butt of the pole. `<id>_rig.json` overrides any of these per part.
 */
export function defaultAnchor(template: RigTemplate, part: string, cut: Cut): Anchor {
  const { image: img, content: c } = cut;
  if (template === "rider" && part === "rider") return RIDER_SEAT;
  if (template === "rider" && part === "accessory") {
    // a flag on its pole is held at the butt of the pole, its lowest point
    const band = Math.max(1, Math.round(c.h * 0.04));
    const bottom = meanX(img, c.y + c.h - band, c.y + c.h);
    return [round3((bottom?.x ?? img.width / 2) / img.width), round3((c.y + c.h - band) / img.height)];
  }
  if (LIMBS.has(part)) {
    const band = Math.max(1, Math.round(c.h * 0.15));
    const top = meanX(img, c.y, c.y + band);
    const x = top?.x ?? img.width / 2;
    const y = c.y + Math.min((top?.span ?? c.w) / 2, c.h * 0.2);
    return [round3(x / img.width), round3(y / img.height)];
  }
  if (HANGING_HEADS.has(part)) {
    const [x, y] = neckPoint(img, c);
    return [round3(x / img.width), round3(y / img.height)];
  }
  if (part === "weapon") {
    const [x, y] = weaponGrip(img);
    return [round3(x / img.width), round3(y / img.height)];
  }
  return [0.5, 0.5];
}

/** Cuts a part sheet into named, trimmed parts; empty cells are left out. */
export function slicePartSheet(sheet: Rgba, template: RigTemplate, opts: SliceOptions = {}): SlicedPart[] {
  const inset = opts.inset ?? DEFAULT_INSET;
  const pad = opts.pad ?? DEFAULT_PAD;
  const cellW = Math.floor(sheet.width / SHEET_COLS);
  const cellH = Math.floor(sheet.height / SHEET_ROWS);
  const names = TEMPLATE_PARTS[template];
  const parts: SlicedPart[] = [];
  names.forEach((name, i) => {
    const [col, row] = opts.cells?.[name] ?? [i % SHEET_COLS, Math.floor(i / SHEET_COLS)];
    const x = col * cellW + inset;
    const y = row * cellH + inset;
    const cell = cropRgba(sheet, x, y, cellW - 2 * inset, cellH - 2 * inset);
    const keepWhite = opts.keepWhite?.includes(name) ?? false;
    const cut = trimToContent(removeBackdrop(cell, { keepWhite }), pad);
    if (!cut) return;
    const anchor = opts.anchors?.[name] ?? defaultAnchor(template, name, cut);
    parts.push({ name, image: cut.image, w: cut.image.width, h: cut.image.height, anchor });
  });
  return parts;
}
