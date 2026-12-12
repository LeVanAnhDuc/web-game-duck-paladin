import { describe, expect, it } from "vitest";
import type { Rgba } from "./rig/slice";
import {
  UI_KIT_COLS,
  UI_KIT_PARTS,
  UI_KIT_ROWS,
  clearHidden,
  clearInterior,
  dropThinEdgeColumns,
  measureInner,
  measureInsets,
  mirrorQuadrant,
  partInsets,
  posterize,
  recolourBody,
  sliceUiKit,
  toTintable,
  trimAlpha,
  uiManifestSource,
  whiteToAlpha,
  type UiJson,
} from "./uiKit";

type Px = [number, number, number, number];
const WHITE: Px = [255, 255, 255, 255];
const INK: Px = [29, 26, 23, 255];
const CREAM: Px = [241, 221, 180, 255];
const RED: Px = [200, 50, 43, 255];
const GOLD: Px = [227, 174, 43, 255];

function image(w: number, h: number, fill: Px = WHITE): Rgba {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(fill, i * 4);
  return { width: w, height: h, data };
}
function rect(img: Rgba, x: number, y: number, w: number, h: number, px: Px): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) img.data.set(px, (j * img.width + i) * 4);
}
const at = (img: Rgba, x: number, y: number): number[] => [...img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];

/** A cream box with a 2 px ink outline at (x, y, w, h). */
function framed(img: Rgba, x: number, y: number, w: number, h: number): void {
  rect(img, x, y, w, h, INK);
  rect(img, x + 2, y + 2, w - 4, h - 4, CREAM);
}

describe("whiteToAlpha", () => {
  it("clears the page, keeps what an outline encloses, and turns a pale glow into partial alpha", () => {
    const img = image(30, 30);
    framed(img, 8, 8, 14, 14);
    rect(img, 4, 4, 2, 2, [255, 240, 200, 255]); // a pale gold glow speck on the page
    const out = whiteToAlpha(img);
    expect(at(out, 0, 0)[3]).toBe(0);
    expect(at(out, 15, 15)).toEqual([...CREAM]); // cream inside the ink is not page
    const glow = at(out, 4, 4);
    expect(glow[3]).toBeGreaterThan(0);
    expect(glow[3]).toBeLessThan(255);
    // un-blended from white, the glow keeps its gold hue (red channel above blue)
    expect(glow[0]!).toBeGreaterThan(glow[2]!);
    expect(at(out, 8, 15)[3]).toBe(255); // the ink outline stays solid
  });
});

describe("dropThinEdgeColumns", () => {
  it("cuts a ground line that runs past the sides of a tab", () => {
    const img = image(40, 30, [0, 0, 0, 0]);
    rect(img, 10, 0, 20, 30, RED); // the tab body
    rect(img, 0, 27, 40, 3, INK); // its ground line, wider than the tab
    const out = dropThinEdgeColumns(img);
    expect(out.width).toBe(20);
    expect(out.height).toBe(30);
  });
});

describe("trimAlpha", () => {
  it("crops to the drawn pixels plus padding, null when nothing is drawn", () => {
    const img = image(20, 20, [0, 0, 0, 0]);
    rect(img, 5, 6, 4, 3, RED);
    const out = trimAlpha(img, 2)!;
    expect([out.width, out.height]).toEqual([8, 7]);
    expect(trimAlpha(image(5, 5, [0, 0, 0, 0]))).toBeNull();
  });
});

describe("mirrorQuadrant", () => {
  it("rebuilds every corner from the top-left one", () => {
    const img = image(10, 8, CREAM);
    rect(img, 0, 0, 2, 2, RED); // a top-left ornament
    rect(img, 8, 6, 2, 2, [120, 120, 120, 255]); // a page curl bottom-right, to drop
    const out = mirrorQuadrant(img);
    expect([out.width, out.height]).toEqual([10, 8]);
    for (const [x, y] of [[0, 0], [9, 0], [0, 7], [9, 7]] as const) expect(at(out, x, y)).toEqual([...RED]);
    expect(at(out, 5, 4)).toEqual([...CREAM]);
  });
});

describe("clearInterior", () => {
  it("clears the paper in the middle of a frame and keeps the frame", () => {
    const img = image(20, 20, RED);
    rect(img, 4, 4, 12, 12, CREAM);
    const out = clearInterior(img);
    expect(at(out, 10, 10)[3]).toBe(0);
    expect(at(out, 4, 4)[3]).toBe(0);
    expect(at(out, 2, 10)).toEqual([...RED]);
  });
});

describe("measureInsets", () => {
  it("finds where the ornate ends stop and the plain middle begins", () => {
    // a 60 x 20 button: red with gold end caps 8 px wide and a 3 px ink edge top and bottom
    const img = image(60, 20, RED);
    rect(img, 0, 0, 8, 20, GOLD);
    rect(img, 52, 0, 8, 20, GOLD);
    rect(img, 0, 0, 60, 3, INK);
    rect(img, 0, 17, 60, 3, INK);
    // a soft vertical shading in the middle is not an ornament: it may stretch
    for (let y = 3; y < 17; y++) rect(img, 8, y, 44, 1, [200 - y, 50, 43, 255]);
    expect(measureInsets(img, 100, 2)).toEqual({ l: 10, r: 10, t: 5, b: 5 });
  });

  it("never reaches past the centre", () => {
    const img = image(9, 9, RED);
    for (let x = 0; x < 9; x++) rect(img, x, 0, 1, 9, [x * 25, 0, 0, 255]); // every column differs
    const i = measureInsets(img, 10, 2);
    expect(i.l).toBeLessThanOrEqual(4);
    expect(i.r).toBeLessThanOrEqual(4);
  });
});

describe("measureInner", () => {
  it("measures the flat inner box inside a frame", () => {
    const img = image(30, 20, INK);
    rect(img, 4, 3, 22, 14, CREAM);
    expect(measureInner(img)).toEqual({ l: 4, r: 4, t: 3, b: 3 });
  });
});

describe("toTintable", () => {
  it("greys the art with its body at the given level, outline still dark", () => {
    const img = image(20, 6, [63, 125, 74, 255]); // jade
    rect(img, 0, 0, 20, 1, INK);
    rect(img, 2, 2, 10, 1, [150, 210, 160, 255]); // highlight
    const out = toTintable(img, 230);
    expect(at(out, 10, 4)).toEqual([230, 230, 230, 255]);
    expect(at(out, 5, 2)[0]).toBe(255); // the highlight clips to white
    expect(at(out, 5, 0)[0]).toBeLessThan(80);
  });
});

describe("clearHidden / posterize", () => {
  it("zeroes hidden colour and rounds channels, never alpha", () => {
    const img = image(2, 1, [200, 100, 50, 0]);
    img.data.set([201, 103, 50, 77], 4);
    clearHidden(img);
    posterize(img, 4);
    expect([...img.data]).toEqual([0, 0, 0, 0, 200, 104, 52, 77]);
  });
});

describe("sliceUiKit", () => {
  it("cuts one part per cell, clears the page and drops a tab's ground line", () => {
    const cell = 100;
    const sheet = image(cell * UI_KIT_COLS, cell * UI_KIT_ROWS);
    // grey grid lines on the cell borders
    for (let c = 1; c < UI_KIT_COLS; c++) rect(sheet, c * cell - 1, 0, 2, sheet.height, [200, 200, 200, 255]);
    for (let r = 1; r < UI_KIT_ROWS; r++) rect(sheet, 0, r * cell - 1, sheet.width, 2, [200, 200, 200, 255]);
    UI_KIT_PARTS.forEach((_, i) => framed(sheet, (i % UI_KIT_COLS) * cell + 30, Math.floor(i / UI_KIT_COLS) * cell + 30, 40, 30));
    // tabActive (index 4) stands on a ground line wider than itself
    rect(sheet, 20, cell + 58, 60, 2, INK);
    const parts = sliceUiKit(sheet, 1);
    expect(Object.keys(parts)).toEqual([...UI_KIT_PARTS]);
    const button = parts.button!;
    expect([button.width, button.height]).toEqual([44, 34]); // 40 x 30 + 2 px padding
    expect(at(button, 0, 0)[3]).toBe(0);
    expect(parts.tabActive!.width).toBeLessThan(50);
    // the bar fill ships grey, to be tinted at runtime
    const fill = parts.barFill!;
    const mid = at(fill, Math.floor(fill.width / 2), Math.floor(fill.height / 2));
    expect(mid[0]).toBe(mid[1]);
    expect(mid[1]).toBe(mid[2]);
  });
});

describe("recolourBody", () => {
  it("turns the vermilion body cream and keeps the gold rim and ink outline", () => {
    const img = image(20, 10, RED);
    rect(img, 0, 0, 20, 2, GOLD);
    rect(img, 0, 9, 20, 1, INK);
    const out = recolourBody(img, [253, 226, 194]);
    expect(at(out, 10, 5)).toEqual([253, 226, 194, 255]);
    expect(at(out, 10, 0)).toEqual([...GOLD]);
    expect(at(out, 10, 9)).toEqual([...INK]);
  });
});

describe("partInsets", () => {
  it("makes the bar fill's insets symmetric (its short side), others as measured", () => {
    const img = image(60, 20, RED);
    rect(img, 0, 0, 6, 20, GOLD); // a short cap on the left
    rect(img, 40, 0, 20, 20, GOLD); // a long highlight end on the right
    const m = measureInsets(img);
    expect(m.r).toBeGreaterThan(m.l);
    const f = partInsets("barFill", img);
    expect(f.l).toBe(m.l);
    expect(f.r).toBe(m.l);
    expect(partInsets("button", img)).toEqual(m);
  });
});

describe("uiManifestSource", () => {
  it("is null without parts, else lists every part with its frame, insets and inner box", () => {
    expect(uiManifestSource(null)).toBe("null");
    const json: UiJson = {
      atlas: { w: 10, h: 10 },
      hubBg: "art/ui/hub_bg.jpg",
      parts: { slot: { x: 1, y: 2, w: 3, h: 4, insets: { l: 1, r: 1, t: 1, b: 1 }, inner: { l: 0, r: 0, t: 0, b: 0 } } },
    };
    expect(uiManifestSource({ ...json, parts: {} })).toBe("null");
    const src = uiManifestSource(json);
    expect(src).toContain('atlas: "art/ui/ui.png"');
    expect(src).toContain('hubBg: "art/ui/hub_bg.jpg"');
    expect(src).toContain("slot: { x: 1, y: 2, w: 3, h: 4, insets: { l: 1, r: 1, t: 1, b: 1 }, inner: { l: 0, r: 0, t: 0, b: 0 } },");
  });
});
