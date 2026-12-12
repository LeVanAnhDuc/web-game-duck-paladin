import { describe, expect, it } from "vitest";
import { stripBackground } from "./stripBackground";

const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4358 4358">${body}</svg>`;
const FIGURE = `<path fill="rgb(0,0,0)" d="M 1000 1000 L 2000 1000 L 2000 3000 L 1000 3000 z"/>`;

describe("stripBackground", () => {
  it("removes a full-canvas beige path and keeps the rest", () => {
    const bg = `<path transform="translate(0,0)" fill="rgb(245,234,212)" d="M 0 0 L 4358 0 L 4358 4358 L 0 4358 L 0 0 z"/>`;
    const out = stripBackground(wrap(bg + FIGURE));
    expect(out).not.toContain("245,234,212");
    expect(out).toContain(FIGURE);
  });

  it("removes a yellowish paper background", () => {
    const bg = `<path fill="rgb(247,227,168)" d="M 0 0 L 4358 0 L 4358 4358 L 0 4358 L 0 0 z"/>`;
    expect(stripBackground(wrap(bg + FIGURE))).not.toContain("247,227,168");
  });

  it("removes a full-canvas beige rect", () => {
    const bg = `<rect width="4358" height="4358" fill="#F1DDB4"/>`;
    const out = stripBackground(wrap(bg + FIGURE));
    expect(out).not.toContain("<rect");
    expect(out).toContain(FIGURE);
  });

  it("leaves the svg untouched when the first element is not a background", () => {
    const svg = wrap(FIGURE);
    expect(stripBackground(svg)).toBe(svg);
  });

  it("keeps a full-canvas element that is dark or saturated", () => {
    const dark = `<rect width="4358" height="4358" fill="rgb(20,20,60)"/>`;
    const svg = wrap(dark + FIGURE);
    expect(stripBackground(svg)).toBe(svg);
  });

  it("keeps a light element that does not cover the canvas", () => {
    const small = `<rect width="500" height="500" fill="rgb(245,234,212)"/>`;
    const svg = wrap(small + FIGURE);
    expect(stripBackground(svg)).toBe(svg);
  });

  it("skips metadata and defs when looking for the first drawn element", () => {
    const bg = `<path fill="rgb(239,236,224)" d="M 0 0 L 4358 0 L 4358 4358 L 0 4358 z"/>`;
    const out = stripBackground(
      wrap(`<metadata>x</metadata><defs><stop/></defs>` + bg + FIGURE),
    );
    expect(out).not.toContain("239,236,224");
    expect(out).toContain("<defs>");
  });
});
