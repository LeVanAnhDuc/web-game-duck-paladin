import { afterEach, describe, expect, it, vi } from "vitest";
import { isCompactScale, minFontFor, minTouchFor, motionPreference, prefersReducedMotion, setMotionPreference } from "./device";

describe("minFontFor", () => {
  it("is the CSS floor at 1:1 and below it when the canvas is enlarged", () => {
    expect(minFontFor(1)).toBe(12);
    expect(minFontFor(1, 10)).toBe(10);
    expect(minFontFor(2)).toBe(6);
  });
  it("grows on a landscape phone (~0.54) so the text stays 12 CSS px", () => {
    expect(minFontFor(0.5417)).toBe(23);
    expect(minFontFor(0.5417) * 0.5417).toBeGreaterThanOrEqual(12);
    expect(minFontFor(0.5417, 10) * 0.5417).toBeGreaterThanOrEqual(10);
  });
  it("falls back to the CSS floor on nonsense input", () => {
    expect(minFontFor(0)).toBe(12);
    expect(minFontFor(Number.NaN, 10)).toBe(10);
  });
});

describe("isCompactScale", () => {
  it("switches on below 0.75 CSS px per game px", () => {
    expect(isCompactScale(1)).toBe(false);
    expect(isCompactScale(0.8)).toBe(false);
    expect(isCompactScale(0.54)).toBe(true);
    expect(isCompactScale(0)).toBe(false);
  });
});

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

describe("prefersReducedMotion", () => {
  const device = (reduce: boolean): void => {
    vi.stubGlobal("window", { matchMedia: (q: string) => ({ matches: reduce && q.includes("reduce") }) });
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    setMotionPreference("auto");
  });

  it("follows the device under auto (the default)", () => {
    expect(motionPreference()).toBe("auto");
    device(true);
    expect(prefersReducedMotion()).toBe(true);
    device(false);
    expect(prefersReducedMotion()).toBe(false);
  });

  it("the player's choice overrides the device both ways", () => {
    device(false);
    setMotionPreference("on");
    expect(prefersReducedMotion()).toBe(true);
    device(true);
    setMotionPreference("off");
    expect(prefersReducedMotion()).toBe(false);
  });
});
