import { describe, expect, it } from "vitest";
import { packAtlas } from "./atlas";

describe("packAtlas", () => {
  const rects = [
    { name: "a", w: 100, h: 50 },
    { name: "b", w: 60, h: 80 },
    { name: "c", w: 70, h: 40 },
    { name: "d", w: 90, h: 30 },
  ];

  it("places every part without overlap, inside the atlas", () => {
    const l = packAtlas(rects, 200);
    const boxes = rects.map((r) => ({ ...r, ...l.frames[r.name]! }));
    for (const b of boxes) {
      expect(b.x + b.w).toBeLessThanOrEqual(l.w);
      expect(b.y + b.h).toBeLessThanOrEqual(l.h);
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const p = boxes[i]!;
        const q = boxes[j]!;
        const apart = p.x + p.w + 2 <= q.x || q.x + q.w + 2 <= p.x || p.y + p.h + 2 <= q.y || q.y + q.h + 2 <= p.y;
        expect(apart, `${p.name} vs ${q.name}`).toBe(true);
      }
  });

  it("wraps to a new shelf at the width limit and grows for a part wider than it", () => {
    expect(packAtlas(rects, 200).h).toBeGreaterThan(80);
    expect(packAtlas([{ name: "x", w: 300, h: 10 }], 200).w).toBe(300);
  });
});
