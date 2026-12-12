import { describe, expect, it } from "vitest";
import { clampScroll, inertiaStep, isDrag, keepInView, maxScroll, releaseVelocity, thumbRect } from "./scrollModel";

describe("clampScroll / maxScroll", () => {
  it("keeps the offset between 0 and content - view", () => {
    expect(maxScroll(1000, 400)).toBe(600);
    expect(clampScroll(-20, 1000, 400)).toBe(0);
    expect(clampScroll(250, 1000, 400)).toBe(250);
    expect(clampScroll(900, 1000, 400)).toBe(600);
  });
  it("content shorter than the view never scrolls", () => {
    expect(maxScroll(300, 400)).toBe(0);
    expect(clampScroll(50, 300, 400)).toBe(0);
  });
});

describe("inertiaStep", () => {
  it("moves by the velocity and slows down", () => {
    const s = inertiaStep({ offset: 100, velocity: 1 }, 16, 1000);
    expect(s.offset).toBeGreaterThan(100);
    expect(s.offset).toBeLessThanOrEqual(116);
    expect(s.velocity).toBeLessThan(1);
    expect(s.velocity).toBeGreaterThan(0);
  });
  it("stops at an edge", () => {
    expect(inertiaStep({ offset: 995, velocity: 2 }, 16, 1000)).toEqual({ offset: 1000, velocity: 0 });
    expect(inertiaStep({ offset: 3, velocity: -2 }, 16, 1000)).toEqual({ offset: 0, velocity: 0 });
  });
  it("comes to rest: a slow glide stops", () => {
    let s = { offset: 0, velocity: 1.5 };
    for (let i = 0; i < 400 && s.velocity !== 0; i++) s = inertiaStep(s, 16, 100_000);
    expect(s.velocity).toBe(0);
    expect(s.offset).toBeGreaterThan(100);
  });
});

describe("isDrag", () => {
  it("is a drag once the pointer travels past the threshold", () => {
    expect(isDrag(0, 5, 8)).toBe(false);
    expect(isDrag(3, 9, 8)).toBe(true);
    expect(isDrag(-9, 0, 8)).toBe(true);
  });
});

describe("keepInView", () => {
  it("scrolls the least to show a row", () => {
    expect(keepInView(0, 100, 200, 400)).toBe(0);
    expect(keepInView(0, 380, 480, 400)).toBe(80);
    expect(keepInView(300, 100, 200, 400)).toBe(100);
  });
});

describe("thumbRect", () => {
  it("is null when nothing overflows", () => {
    expect(thumbRect(0, 300, 400, 400)).toBeNull();
  });
  it("sizes the thumb by the visible share and places it by the offset", () => {
    expect(thumbRect(0, 800, 400, 400)).toEqual({ y: 0, h: 200 });
    expect(thumbRect(400, 800, 400, 400)).toEqual({ y: 200, h: 200 });
  });
  it("never gets shorter than the minimum", () => {
    expect(thumbRect(0, 100_000, 400, 400, 24)?.h).toBe(24);
    expect(thumbRect(99_600, 100_000, 400, 400, 24)?.y).toBe(376);
  });
});

describe("releaseVelocity", () => {
  it("is the content speed over the last samples, in px per ms", () => {
    expect(releaseVelocity([{ t: 0, y: 0 }, { t: 50, y: 100 }, { t: 100, y: 200 }])).toBeCloseTo(2);
  });
  it("ignores samples older than the window and needs two samples", () => {
    expect(releaseVelocity([{ t: 0, y: 0 }, { t: 500, y: 1000 }, { t: 510, y: 1000 }])).toBeCloseTo(0);
    expect(releaseVelocity([{ t: 0, y: 0 }])).toBe(0);
  });
});
