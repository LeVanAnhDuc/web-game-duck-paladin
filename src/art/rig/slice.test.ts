import { describe, expect, it } from "vitest";
import { PNG } from "pngjs";
import { RIDER_SEAT, cropRgba, defaultAnchor, removeBackdrop, slicePartSheet, trimToContent, type Rgba } from "./slice";

type RGB = [number, number, number];
const WHITE: RGB = [255, 255, 255];
const INK: RGB = [20, 20, 30];
const CREAM: RGB = [241, 239, 226];
const GRID: RGB = [204, 204, 204];

function blank(width: number, height: number, c: RGB = WHITE): Rgba {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set([c[0], c[1], c[2], 255], i * 4);
  return { width, height, data };
}
function fill(img: Rgba, x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) img.data.set([c[0], c[1], c[2], 255], (j * img.width + i) * 4);
}
/** Ink outline of the rectangle, `inner` colour inside. */
function outlined(img: Rgba, x: number, y: number, w: number, h: number, inner: RGB): void {
  fill(img, x, y, w, h, INK);
  fill(img, x + 1, y + 1, w - 2, h - 2, inner);
}
const alpha = (img: Rgba, x: number, y: number): number => img.data[(y * img.width + x) * 4 + 3] ?? -1;

describe("removeBackdrop", () => {
  it("clears white and light-grey grid lines reachable from the border", () => {
    const img = blank(20, 20);
    fill(img, 0, 0, 20, 1, GRID); // grid line along the top edge
    fill(img, 0, 0, 1, 20, GRID);
    outlined(img, 6, 6, 8, 8, INK);
    const out = removeBackdrop(img);
    expect(alpha(out, 0, 0)).toBe(0);
    expect(alpha(out, 10, 0)).toBe(0);
    expect(alpha(out, 3, 3)).toBe(0);
    expect(alpha(out, 10, 10)).toBe(255);
  });

  it("keeps light areas and small white highlights enclosed by an ink outline", () => {
    const img = blank(40, 40);
    outlined(img, 4, 4, 32, 32, CREAM);
    fill(img, 9, 9, 3, 3, WHITE); // a white highlight inside the cream sleeve
    const out = removeBackdrop(img);
    expect(alpha(out, 2, 2)).toBe(0);
    expect(alpha(out, 6, 6)).toBe(255);
    expect(alpha(out, 10, 10)).toBe(255);
    expect([...out.data.slice((6 * 40 + 6) * 4, (6 * 40 + 6) * 4 + 3)]).toEqual(CREAM);
  });

  it("clears large enclosed paper-white gaps (bow and string) unless told to keep white", () => {
    const img = blank(40, 40);
    outlined(img, 4, 4, 32, 32, WHITE);
    expect(alpha(removeBackdrop(img), 20, 20)).toBe(0);
    expect(alpha(removeBackdrop(img), 4, 20)).toBeGreaterThan(200);
    expect(alpha(removeBackdrop(img, { keepWhite: true }), 20, 20)).toBe(255);
  });

  it("leaves cream that touches the backdrop alone (only near-white or neutral grey is backdrop)", () => {
    const img = blank(12, 12);
    fill(img, 3, 3, 6, 6, CREAM);
    const out = removeBackdrop(img);
    expect(alpha(out, 5, 5)).toBe(255);
  });

  it("feathers the cut edge so no light fringe stays opaque", () => {
    const img = blank(16, 16);
    fill(img, 4, 4, 8, 8, INK);
    // anti-aliased rim: a mid grey ring just outside the ink
    fill(img, 3, 4, 1, 8, [150, 150, 150]);
    const out = removeBackdrop(img);
    const rim = alpha(out, 3, 6);
    expect(rim).toBeGreaterThan(0);
    expect(rim).toBeLessThan(255);
    // un-blended from white, the rim colour is dark ink, not light grey
    expect(out.data[(6 * 16 + 3) * 4]).toBeLessThan(60);
    expect(alpha(out, 7, 7)).toBe(255);
  });

  it("does not modify its input", () => {
    const img = blank(8, 8);
    removeBackdrop(img);
    expect(alpha(img, 0, 0)).toBe(255);
  });
});

describe("trimToContent", () => {
  it("drops a smaller piece cut by the cell border (spill from the next cell)", () => {
    const b = blank(60, 40);
    fill(b, 0, 5, 8, 20, INK); // spill from the neighbour cell, touching the left border
    fill(b, 25, 10, 35, 15, INK); // the part itself, also reaching the right border
    const cut = trimToContent(removeBackdrop(b));
    expect(cut?.content).toEqual({ x: 4, y: 4, w: 35, h: 15 });
    // a stray grid line inside the cell (not at the border) is dropped too
    const lined = blank(60, 40);
    fill(lined, 3, 2, 2, 36, INK);
    fill(lined, 25, 10, 20, 15, INK);
    expect(trimToContent(removeBackdrop(lined))?.content.w).toBe(20);
    // a part that is itself cut by the border is kept
    const only = blank(60, 40);
    fill(only, 30, 5, 30, 20, INK);
    expect(trimToContent(removeBackdrop(only))?.content.w).toBe(30);
  });

  it("crops to the opaque box plus 4 px of padding", () => {
    const img = removeBackdrop((() => {
      const b = blank(40, 30);
      fill(b, 10, 5, 10, 6, INK);
      return b;
    })());
    const cut = trimToContent(img);
    expect(cut).not.toBeNull();
    expect(cut?.image.width).toBe(18);
    expect(cut?.image.height).toBe(14);
    expect(cut?.content).toEqual({ x: 4, y: 4, w: 10, h: 6 });
    expect(alpha(cut!.image, 0, 0)).toBe(0);
    expect(alpha(cut!.image, 5, 5)).toBe(255);
  });

  it("treats an empty or speck-only image as no part", () => {
    expect(trimToContent(removeBackdrop(blank(40, 40)))).toBeNull();
    const specks = blank(40, 40);
    fill(specks, 5, 5, 2, 2, INK);
    fill(specks, 30, 30, 1, 2, INK);
    expect(trimToContent(removeBackdrop(specks))).toBeNull();
  });

  it("drops stray specks but keeps the part", () => {
    const img = blank(40, 40);
    fill(img, 2, 2, 1, 1, INK);
    fill(img, 15, 15, 12, 12, INK);
    const cut = trimToContent(removeBackdrop(img));
    expect(cut?.image.width).toBe(20);
  });
});

describe("cropRgba", () => {
  it("copies a sub-rectangle", () => {
    const img = blank(10, 10);
    fill(img, 5, 5, 1, 1, INK);
    const c = cropRgba(img, 4, 4, 3, 3);
    expect(c.width).toBe(3);
    expect([...c.data.slice(16, 19)]).toEqual(INK);
  });
});

describe("defaultAnchor", () => {
  const cutOf = (w: number, h: number, draw: (b: Rgba) => void) => {
    const b = blank(w, h);
    draw(b);
    return trimToContent(removeBackdrop(b))!;
  };

  it("puts limbs at the top centre of the drawn shape, slightly inside the joint", () => {
    const cut = cutOf(40, 60, (b) => fill(b, 10, 10, 10, 40, INK));
    const [ax, ay] = defaultAnchor("humanoid", "upperArmFront", cut);
    expect(ax).toBeCloseTo(0.5, 2);
    const yPx = ay * cut.image.height;
    expect(yPx).toBeGreaterThanOrEqual(cut.content.y);
    expect(yPx).toBeLessThan(cut.content.y + cut.content.h * 0.25);
  });

  it("follows the joint, not the bounding box, when the top is off-centre", () => {
    // a pauldron sticks out to the left at the bottom; the shoulder sits right
    const cut = cutOf(60, 60, (b) => {
      fill(b, 20, 5, 10, 40, INK);
      fill(b, 5, 35, 15, 10, INK);
    });
    const [ax] = defaultAnchor("humanoid", "thighFront", cut);
    const jointX = cut.content.x + (20 - 5) + 5; // centre of the top bar, in cut coordinates
    expect(ax * cut.image.width).toBeCloseTo(jointX, 0);
  });

  it("hangs the head from the bottom centre and pins the torso at its centre", () => {
    const cut = cutOf(40, 40, (b) => fill(b, 10, 10, 20, 20, INK));
    const [hx, hy] = defaultAnchor("humanoid", "head", cut);
    expect(hx).toBeCloseTo(0.5, 2);
    expect(hy * cut.image.height).toBeCloseTo(cut.content.y + cut.content.h, 0);
    expect(defaultAnchor("humanoid", "torso", cut)).toEqual([0.5, 0.5]);
    expect(defaultAnchor("quadruped", "body", cut)).toEqual([0.5, 0.5]);
  });

  it("hangs a head from its chin, not from hair strands hanging lower", () => {
    const cut = cutOf(60, 60, (b) => {
      fill(b, 20, 5, 30, 30, INK); // the face, chin at y = 34
      fill(b, 8, 20, 3, 30, INK); // a strand of hair down to y = 49
      fill(b, 8, 20, 12, 3, INK);
    });
    const [hx, hy] = defaultAnchor("humanoid", "head", cut);
    const off = 8 - cut.content.x; // source x of the cut's content.x is 8
    expect(hx * cut.image.width + off).toBeCloseTo(35, 0);
    expect(hy * cut.image.height - cut.content.y + 5).toBeCloseTo(35, 0);
  });

  it("grips a horizontal weapon about 30% from its left end, a vertical one 30% from its bottom", () => {
    const h = cutOf(80, 30, (b) => fill(b, 5, 12, 70, 4, INK));
    const [hx, hy] = defaultAnchor("humanoid", "weapon", h);
    expect(hx * h.image.width).toBeCloseTo(h.content.x + 0.3 * h.content.w, 0);
    expect(hy).toBeCloseTo(0.5, 1);
    const v = cutOf(30, 80, (b) => fill(b, 12, 5, 4, 70, INK));
    const [vx, vy] = defaultAnchor("chariot", "weapon", v);
    expect(vx).toBeCloseTo(0.5, 1);
    expect(vy * v.image.height).toBeCloseTo(v.content.y + 0.7 * v.content.h, 0);
  });

  it("grips a diagonal weapon 30% along it from the end nearest the bottom-left", () => {
    const d = cutOf(80, 80, (b) => {
      for (let k = 0; k < 60; k++) fill(b, 10 + k, 69 - k, 3, 3, INK); // butt bottom-left, tip top-right
    });
    const [ax, ay] = defaultAnchor("humanoid", "weapon", d);
    const x = ax * d.image.width;
    const y = ay * d.image.height;
    const { content: c } = d;
    expect(x).toBeGreaterThan(c.x + 0.2 * c.w);
    expect(x).toBeLessThan(c.x + 0.4 * c.w);
    expect(y).toBeGreaterThan(c.y + 0.6 * c.h);
    expect(y).toBeLessThan(c.y + 0.8 * c.h);
  });
});

describe("slicePartSheet", () => {
  /** A 4x3 sheet of 48 px cells with grid lines; cell i holds a shape unless listed empty. */
  function sheet(empty: number[] = [], line: RGB = GRID, offset = 0): Rgba {
    const s = blank(192, 144);
    for (let i = 0; i < 12; i++) {
      if (empty.includes(i)) continue;
      const cx = (i % 4) * 48;
      const cy = Math.floor(i / 4) * 48;
      outlined(s, cx + 14, cy + 12, 12 + (i % 3), 18, CREAM);
    }
    for (let k = 1; k < 4; k++) fill(s, k * 48 - 1 + offset, 0, 2, 144, line);
    for (let k = 1; k < 3; k++) fill(s, 0, k * 48 - 1 + offset, 192, 2, line);
    return s;
  }

  it("cuts sheets with black grid lines too, even lines off the cell boundary", () => {
    for (const inset of [6, 0]) {
      const parts = slicePartSheet(sheet([], INK, 3), "humanoid", { inset });
      expect(parts, `inset ${inset}`).toHaveLength(12);
      expect(parts[5]?.image.width, `inset ${inset}`).toBe(14 + 8);
      expect(parts[5]?.image.height, `inset ${inset}`).toBe(18 + 8);
    }
  });

  it("names cells by the template, in sheet order", () => {
    const parts = slicePartSheet(sheet(), "humanoid");
    expect(parts.map((p) => p.name)).toEqual([
      "head", "torso", "accessory", "weapon",
      "upperArmFront", "forearmFront", "upperArmBack", "forearmBack",
      "thighFront", "shinFront", "thighBack", "shinBack",
    ]);
    expect(parts[0]?.image.width).toBe(12 + 8);
    expect(parts[0]?.image.height).toBe(18 + 8);
    expect(parts.every((p) => p.w === p.image.width && p.h === p.image.height)).toBe(true);
  });

  it("skips empty cells", () => {
    const parts = slicePartSheet(sheet([2]), "humanoid");
    expect(parts.map((p) => p.name)).not.toContain("accessory");
    expect(parts).toHaveLength(11);
  });

  it("applies anchor overrides by part name", () => {
    const parts = slicePartSheet(sheet(), "quadruped", { anchors: { head: [0.2, 0.8] } });
    expect(parts.find((p) => p.name === "head")?.anchor).toEqual([0.2, 0.8]);
    expect(parts.find((p) => p.name === "body")?.anchor).toEqual([0.5, 0.5]);
  });

  it("reads a part from the cell named in a cells remap", () => {
    // cell widths are 12 + i % 3: cell 2 is 14 px wide, cell 3 is 12 px
    const plain = slicePartSheet(sheet(), "quadruped");
    expect(plain.find((p) => p.name === "tail")?.image.width).toBe(14 + 8);
    const parts = slicePartSheet(sheet(), "quadruped", { cells: { tail: [3, 0], accessory: [2, 0] } });
    expect(parts.find((p) => p.name === "tail")?.image.width).toBe(12 + 8);
    expect(parts.find((p) => p.name === "accessory")?.image.width).toBe(14 + 8);
    expect(parts).toHaveLength(12);
  });

  it("keeps enclosed white for the parts listed in keepWhite", () => {
    const s = blank(192, 144);
    outlined(s, 4, 4, 40, 40, WHITE); // head cell: a white hood
    outlined(s, 52, 4, 40, 40, WHITE); // torso cell: a white robe
    const parts = slicePartSheet(s, "humanoid", { inset: 0, keepWhite: ["torso"] });
    const mid = (p: { image: Rgba }) => alpha(p.image, p.image.width >> 1, p.image.height >> 1);
    expect(mid(parts.find((p) => p.name === "head")!)).toBe(0);
    expect(mid(parts.find((p) => p.name === "torso")!)).toBe(255);
  });

  it("reads a sheet written by pngjs", () => {
    const src = sheet();
    const png = new PNG({ width: src.width, height: src.height });
    png.data = Buffer.from(src.data);
    const back = PNG.sync.read(PNG.sync.write(png));
    const parts = slicePartSheet({ width: back.width, height: back.height, data: new Uint8Array(back.data) }, "chariot");
    expect(parts[3]?.name).toBe("wheel");
    expect(parts).toHaveLength(12);
  });

  it("names a rider sheet's cells: mount and seated rider, the weapon arm, the four legs", () => {
    const parts = slicePartSheet(sheet([7]), "rider");
    expect(parts.map((p) => p.name)).toEqual([
      "body", "head", "tail", "rider",
      "upperArm", "forearm", "weapon",
      "legFrontNear", "legFrontFar", "legBackNear", "legBackFar",
    ]);
  });

  it("seats the rider at its hips and hangs the rider's arm and the mount's legs from their tops", () => {
    const parts = slicePartSheet(sheet(), "rider");
    const by = (n: string) => parts.find((p) => p.name === n)!;
    expect(by("rider").anchor).toEqual(RIDER_SEAT);
    for (const n of ["upperArm", "forearm", "legFrontNear", "legBackFar"]) expect(by(n).anchor[1], n).toBeLessThan(0.35);
  });
});

describe("defaultAnchor (rider)", () => {
  it("holds a flag by the butt of its pole, its lowest point", () => {
    const b = blank(60, 80);
    fill(b, 10, 8, 30, 16, INK); // the cloth, top left
    for (let k = 0; k < 60; k++) fill(b, 20 + Math.floor(k / 3), 8 + k, 3, 1, INK); // the pole leaning right
    const cut = trimToContent(removeBackdrop(b))!;
    const [ax, ay] = defaultAnchor("rider", "accessory", cut);
    expect(ay * cut.image.height).toBeGreaterThan(cut.content.y + cut.content.h * 0.9);
    // under the butt of the pole (x ≈ 20 + 59/3 + 1.5 in the source), not the middle of the cloth
    expect(ax * cut.image.width + (10 - cut.content.x)).toBeCloseTo(41, 0);
  });
});
