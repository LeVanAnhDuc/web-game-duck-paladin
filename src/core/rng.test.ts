import { describe, expect, it } from "vitest";
import { createRng, restoreRng } from "./rng";

describe("rng", () => {
  it("same seed -> same sequence", () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it("next in [0,1)", () => {
    const r = createRng(7);
    for (let i = 0; i < 10000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("int bounds inclusive", () => {
    const r = createRng(1);
    const seen = new Set<number>();
    for (let i = 0; i < 10000; i++) seen.add(r.int(3, 6));
    expect([...seen].sort()).toEqual([3, 4, 5, 6]);
  });

  it("restore continues sequence", () => {
    const r = createRng(99);
    for (let i = 0; i < 5; i++) r.next();
    const s = r.state();
    const restored = restoreRng(s);
    expect(restored.next()).toBe(r.next());
  });
});
