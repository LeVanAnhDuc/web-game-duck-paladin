import { describe, expect, it } from "vitest";
import { minTouchFor } from "./device";

describe("minTouchFor", () => {
  it("is 44 at 1:1 and never below", () => {
    expect(minTouchFor(1)).toBe(44);
    expect(minTouchFor(2)).toBe(44);
  });
  it("grows when the canvas is shrunk (landscape phone, ~0.54)", () => {
    expect(minTouchFor(0.54)).toBeGreaterThanOrEqual(82);
    expect(minTouchFor(0.54) * 0.54).toBeGreaterThanOrEqual(44);
  });
  it("falls back to 44 on nonsense input", () => {
    expect(minTouchFor(0)).toBe(44);
    expect(minTouchFor(Number.NaN)).toBe(44);
    expect(minTouchFor(-1)).toBe(44);
  });
});
