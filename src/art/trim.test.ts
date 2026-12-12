import { describe, expect, it } from "vitest";
import { alphaBounds } from "./trim";

function image(w: number, h: number, opaque: Array<[number, number]>, alpha = 255): Uint8ClampedArray {
  const d = new Uint8ClampedArray(w * h * 4);
  for (const [x, y] of opaque) d[(y * w + x) * 4 + 3] = alpha;
  return d;
}

describe("alphaBounds", () => {
  it("finds the box around the opaque pixels", () => {
    expect(alphaBounds(image(10, 8, [[2, 3], [6, 5], [4, 1]]), 10, 8)).toEqual({ x: 2, y: 1, w: 5, h: 5 });
  });

  it("ignores faint pixels at or below the threshold", () => {
    const d = image(4, 4, [[0, 0]], 10);
    d[(3 * 4 + 3) * 4 + 3] = 200;
    expect(alphaBounds(d, 4, 4)).toEqual({ x: 3, y: 3, w: 1, h: 1 });
  });

  it("returns the whole image when nothing is opaque", () => {
    expect(alphaBounds(image(5, 6, []), 5, 6)).toEqual({ x: 0, y: 0, w: 5, h: 6 });
  });
});
