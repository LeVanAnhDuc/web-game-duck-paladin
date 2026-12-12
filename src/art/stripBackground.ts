/**
 * AI-generated SVGs come with a full-canvas paper background. This removes the FIRST drawn
 * element when it (a) covers >= 95% of the viewBox and (b) is a light, low-chroma colour.
 * Anything uncertain (relative path commands, transforms, groups first, unknown colours)
 * leaves the svg untouched. Pure string in, string out: safe for tests and for node scripts.
 */

const COVER_MIN = 0.95;
const LIGHTNESS_MIN = 0.8;
const CHROMA_MAX = 0.35; // yellowish paper such as rgb(247,227,168) has chroma 0.31

const SCAN =
  /<(metadata|defs)[\s>][\s\S]*?<\/\1>|<(path|rect)\b[^>]*?\/>|<(?:g|circle|ellipse|polygon|polyline|line|image|use|text)\b/g;

function attr(tag: string, name: string): string | undefined {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*"([^"]*)"`).exec(tag);
  return m ? m[1] : undefined;
}

function parseColor(raw: string | undefined): [number, number, number] | null {
  if (!raw) return null;
  const v = raw.trim();
  const rgb = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i.exec(v);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (hex) {
    let h = hex[1] as string;
    if (h.length === 3) h = [...h].map((c) => c + c).join("");
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16),
    ];
  }
  return null;
}

function isPaperColor(c: [number, number, number]): boolean {
  const max = Math.max(...c) / 255;
  const min = Math.min(...c) / 255;
  const lightness = (max + min) / 2;
  return lightness > LIGHTNESS_MIN && max - min <= CHROMA_MAX;
}

function viewBoxSize(svg: string): { w: number; h: number } | null {
  const head = /<svg\b[^>]*>/.exec(svg)?.[0] ?? "";
  const vb = attr(head, "viewBox");
  if (!vb) return null;
  const n = vb.trim().split(/[\s,]+/).map(Number);
  if (n.length !== 4 || n.some((x) => Number.isNaN(x))) return null;
  const [, , w, h] = n as [number, number, number, number];
  return w > 0 && h > 0 ? { w, h } : null;
}

/** Bounding-box area of a simple absolute path (M L C Z only), clamped to the canvas. */
function pathCover(d: string, vb: { w: number; h: number }): number | null {
  if (/[a-yA-Y]/.test(d.replace(/[MLCZz]/g, ""))) return null;
  const nums = (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
  if (nums.length < 4 || nums.length % 2 !== 0) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < nums.length; i += 2) {
    const x = nums[i] as number;
    const y = nums[i + 1] as number;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const w = Math.min(x1, vb.w) - Math.max(x0, 0);
  const h = Math.min(y1, vb.h) - Math.max(y0, 0);
  return w > 0 && h > 0 ? (w * h) / (vb.w * vb.h) : 0;
}

function dimension(raw: string | undefined, full: number): number | null {
  if (raw === undefined) return null;
  if (raw.trim().endsWith("%")) return (parseFloat(raw) / 100) * full;
  const n = Number(raw);
  return Number.isNaN(n) ? null : n;
}

function rectCover(tag: string, vb: { w: number; h: number }): number | null {
  const x = dimension(attr(tag, "x") ?? "0", vb.w);
  const y = dimension(attr(tag, "y") ?? "0", vb.h);
  const w = dimension(attr(tag, "width"), vb.w);
  const h = dimension(attr(tag, "height"), vb.h);
  if (x === null || y === null || w === null || h === null) return null;
  const cw = Math.min(x + w, vb.w) - Math.max(x, 0);
  const ch = Math.min(y + h, vb.h) - Math.max(y, 0);
  return cw > 0 && ch > 0 ? (cw * ch) / (vb.w * vb.h) : 0;
}

function plainTransform(tag: string): boolean {
  const t = attr(tag, "transform");
  return t === undefined || /^translate\(\s*0\s*(,\s*0\s*)?\)$/.test(t.trim());
}

export function stripBackground(svgText: string): string {
  const vb = viewBoxSize(svgText);
  if (!vb) return svgText;
  SCAN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = SCAN.exec(svgText))) {
    if (m[1]) continue; // metadata / defs: keep scanning
    if (!m[2]) return svgText; // a group or other shape comes first: unsure, leave it
    const tag = m[0];
    if (!plainTransform(tag)) return svgText;
    const cover =
      m[2] === "rect"
        ? rectCover(tag, vb)
        : (() => {
            const d = attr(tag, "d");
            return d === undefined ? null : pathCover(d, vb);
          })();
    const color = parseColor(attr(tag, "fill"));
    if (cover === null || cover < COVER_MIN || !color || !isPaperColor(color)) {
      return svgText;
    }
    return svgText.slice(0, m.index) + svgText.slice(m.index + tag.length);
  }
  return svgText;
}
