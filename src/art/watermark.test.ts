import { describe, expect, it } from "vitest";
import type { Rgba } from "./rig/slice";
import { patchRegion } from "./watermark";
import { WATERMARKS } from "./watermarks";

/** A w x h image whose every channel is a distinct function of (x, y, channel). */
function gradient(w: number, h: number): Rgba {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 4; c++) data[(y * w + x) * 4 + c] = (x * 23 + y * 41 + c * 67) % 256;
  return { width: w, height: h, data };
}

const px = (img: Rgba, x: number, y: number): number[] => Array.from(img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));

describe("patchRegion", () => {
  it("fills each row inside the rect with the linear blend of its left and right neighbours", () => {
    const img = gradient(12, 8);
    const out = patchRegion(img, [3, 2, 4, 3]);
    for (let y = 2; y < 5; y++) {
      const left = px(img, 2, y);
      const right = px(img, 7, y);
      for (let i = 0; i < 4; i++) {
        const t = (i + 1) / 5;
        expect(px(out, 3 + i, y)).toEqual(left.map((l, c) => Math.round(l + ((right[c] ?? 0) - l) * t)));
      }
    }
  });

  it("leaves every pixel outside the rect byte-equal and never touches the input", () => {
    const img = gradient(12, 8);
    const before = img.data.slice();
    const out = patchRegion(img, [3, 2, 4, 3]);
    expect(img.data).toEqual(before);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 12; x++) {
        const inside = x >= 3 && x < 7 && y >= 2 && y < 5;
        if (!inside) expect(px(out, x, y)).toEqual(px(img, x, y));
      }
  });

  it("copies the left neighbour when the rect touches the right edge (and the right one at the left edge)", () => {
    const img = gradient(10, 6);
    const right = patchRegion(img, [7, 1, 3, 2]);
    for (let y = 1; y < 3; y++) for (let x = 7; x < 10; x++) expect(px(right, x, y)).toEqual(px(img, 6, y));
    const left = patchRegion(img, [0, 1, 2, 2]);
    for (let y = 1; y < 3; y++) for (let x = 0; x < 2; x++) expect(px(left, x, y)).toEqual(px(img, 2, y));
  });

  it("clips a rect that reaches past the image without throwing", () => {
    const img = gradient(10, 6);
    let out: Rgba | undefined;
    expect(() => (out = patchRegion(img, [8, 4, 50, 50]))).not.toThrow();
    expect(out?.width).toBe(10);
    expect(out?.height).toBe(6);
    for (let y = 4; y < 6; y++) for (let x = 8; x < 10; x++) expect(px(out as Rgba, x, y)).toEqual(px(img, 7, y));
    expect(() => patchRegion(img, [-5, -5, 3, 3])).not.toThrow();
    expect(patchRegion(img, [20, 20, 4, 4]).data).toEqual(img.data);
  });
});

describe("WATERMARKS", () => {
  it("lists river_far first, around the measured corner star, with positive rects, none listed twice", () => {
    expect(WATERMARKS[0]?.file).toBe("backgrounds/river_far.png");
    const [x, y, w, h] = WATERMARKS[0]?.rect ?? [0, 0, 0, 0];
    expect(Math.abs(x + w / 2 - 1222)).toBeLessThan(60);
    expect(Math.abs(y + h / 2 - 628)).toBeLessThan(60);
    for (const m of WATERMARKS) {
      expect(m.file).toMatch(/^(heroes|units|enemies|backgrounds)\/[a-z0-9_]+\.png$/);
      expect(m.rect[2]).toBeGreaterThan(0);
      expect(m.rect[3]).toBeGreaterThan(0);
    }
    expect(new Set(WATERMARKS.map((m) => `${m.file} ${m.rect.join(",")}`)).size).toBe(WATERMARKS.length);
  });
});
