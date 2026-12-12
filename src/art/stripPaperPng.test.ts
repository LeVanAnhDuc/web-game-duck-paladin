import { describe, expect, it } from "vitest";
import { downscale, paperTone, stripPaperPng, type RgbaImage } from "./stripPaperPng";

const CREAM: [number, number, number] = [245, 222, 186];

const SKIN: [number, number, number] = [248, 203, 162];

/**
 * A 20 x 20 cream sheet with an ink ring (x/y 4..15). Inside the ring the left half is the
 * paper showing through a gap, the right half skin (close to the paper, but not it).
 */
function ringOnPaper(): RgbaImage {
  const w = 20;
  const h = 20;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inRing = x >= 4 && x <= 15 && y >= 4 && y <= 15;
      const inside = x >= 5 && x <= 14 && y >= 5 && y <= 14;
      const [r, g, b] = !inRing ? CREAM : !inside ? [20, 20, 20] : x < 10 ? CREAM : SKIN;
      data.set([r, g, b, 255], i);
    }
  }
  return { width: w, height: h, data };
}

const alpha = (img: RgbaImage, x: number, y: number): number => img.data[(y * img.width + x) * 4 + 3]!;

describe("stripPaperPng", () => {
  it("reads the paper tone off the border", () => {
    expect(paperTone(ringOnPaper())).toEqual(CREAM);
  });

  it("clears the border-connected paper and the paper seen through a closed gap, keeps ink and skin", () => {
    const out = stripPaperPng(ringOnPaper());
    expect(alpha(out, 0, 0)).toBe(0);
    expect(alpha(out, 2, 8)).toBe(0);
    // the ring's outer pixels are the cut edge: nearly opaque, feathered off the paper
    expect(alpha(out, 4, 4)).toBeGreaterThan(220);
    expect(alpha(out, 7, 8)).toBe(0);
    // skin is near the paper tone but not it: kept whole
    expect(alpha(out, 12, 8)).toBe(255);
  });

  it("leaves the input untouched", () => {
    const img = ringOnPaper();
    const before = new Uint8Array(img.data);
    stripPaperPng(img);
    expect(img.data).toEqual(before);
  });
});

describe("downscale", () => {
  it("shrinks the longer side to the cap and averages by alpha", () => {
    const img = stripPaperPng(ringOnPaper());
    const small = downscale(img, 10);
    expect([small.width, small.height]).toEqual([10, 10]);
    expect(alpha(small, 0, 0)).toBe(0);
    expect(alpha(small, 6, 4)).toBeGreaterThan(0);
  });

  it("returns a small image as is", () => {
    const img = ringOnPaper();
    expect(downscale(img, 64)).toBe(img);
  });
});
