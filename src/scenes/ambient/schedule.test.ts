import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { content } from "../../content";
import { WORLD_MARGIN, farTiles } from "../battle/layout";
import {
  driftX,
  fallAt,
  flicker,
  flightAt,
  hash01,
  newFall,
  newFlight,
  newPuff,
  pulse,
  puffAt,
  sway,
  wrap,
  type FlightOpts,
} from "./schedule";
import { AMBIENT, AMBIENT_CAP, FLIGHT, ambientCount } from "./spec";

describe("hash01", () => {
  it("is deterministic and stays in [0, 1)", () => {
    for (let i = 0; i < 500; i++) {
      const v = hash01(42, i);
      expect(v).toBe(hash01(42, i));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("spreads values: different seeds and indices differ, mean near 0.5", () => {
    expect(hash01(1, 0)).not.toBe(hash01(2, 0));
    expect(hash01(1, 0)).not.toBe(hash01(1, 1));
    let sum = 0;
    for (let i = 0; i < 2000; i++) sum += hash01(7, i);
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
  });
});

describe("wrap and driftX", () => {
  it("folds negatives into [0, span)", () => {
    expect(wrap(-1, 10)).toBe(9);
    expect(wrap(25, 10)).toBe(5);
    expect(wrap(3, 0)).toBe(0);
  });

  it("drifts at `speed` px/s and wraps after `span`", () => {
    expect(driftX(0, 100, 10, 1000)).toBe(100);
    expect(driftX(1000, 100, 10, 1000)).toBe(110);
    expect(driftX(100_000, 100, 10, 1000)).toBe(100); // 1000 px later: back where it began
  });

  it("stays within [-margin, span - margin) and shifts against the camera by the parallax share", () => {
    for (let t = 0; t < 60_000; t += 977) {
      const x = driftX(t, 300, 7, 1560, 140, 500, 0.12);
      expect(x).toBeGreaterThanOrEqual(-140);
      expect(x).toBeLessThan(1420);
    }
    expect(driftX(0, 300, 7, 1560, 0, 100, 0.5)).toBe(250);
  });
});

describe("sway, pulse and flicker", () => {
  it("swings within its amplitude and repeats each period", () => {
    for (let t = 0; t < 10_000; t += 113) {
      expect(Math.abs(sway(t, 2600, 0.1, 0.3))).toBeLessThanOrEqual(0.1 + 1e-12);
      expect(sway(t, 2600, 0.1, 0.3)).toBeCloseTo(sway(t + 2600, 2600, 0.1, 0.3), 9);
    }
    expect(sway(123, 0, 1)).toBe(0);
  });

  it("pulse breathes between lo and hi, starting midway", () => {
    expect(pulse(0, 5000, 0.5, 1)).toBeCloseTo(0.75, 9);
    for (let t = 0; t < 10_000; t += 97) {
      const v = pulse(t, 5000, 0.5, 1);
      expect(v).toBeGreaterThanOrEqual(0.5 - 1e-12);
      expect(v).toBeLessThanOrEqual(1 + 1e-12);
    }
  });

  it("lantern flicker stays in [0.6, 1]", () => {
    for (let t = 0; t < 20_000; t += 37) {
      const v = flicker(t, 1.3);
      expect(v).toBeGreaterThanOrEqual(0.6);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe("flightAt", () => {
  const opts: FlightOpts = { ...FLIGHT.crane, yMin: 100, yMax: 200 };

  it("never has two flights at once: jitter + duration fit inside a slot", () => {
    for (const f of Object.values(FLIGHT)) expect(f.jitterMs + f.durationMs).toBeLessThanOrEqual(f.gapMs);
  });

  it("is a pure function of time: same pose for the same moment, progress grows within a flight", () => {
    const a = newFlight();
    const b = newFlight();
    let seen = 0;
    let last = -1;
    let lastSlot = -1;
    for (let t = 0; t < 600_000; t += 250) {
      flightAt(t, 5, opts, a);
      flightAt(t, 5, opts, b);
      expect(a).toEqual(b);
      if (!a.active) continue;
      seen++;
      expect(a.y).toBeGreaterThanOrEqual(100);
      expect(a.y).toBeLessThanOrEqual(200);
      if (a.slot === lastSlot) expect(a.progress).toBeGreaterThan(last);
      last = a.progress;
      lastSlot = a.slot;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("flies roughly `chance` of the slots, in both directions", () => {
    const f = newFlight();
    const slots = new Set<number>();
    const dirs = new Set<number>();
    for (let t = 0; t < 200 * opts.gapMs; t += 1000) {
      flightAt(t, 9, opts, f);
      if (f.active) {
        slots.add(f.slot);
        dirs.add(f.dir);
      }
    }
    expect(slots.size / 200).toBeGreaterThan(opts.chance - 0.12);
    expect(slots.size / 200).toBeLessThanOrEqual(1);
    expect(dirs).toEqual(new Set([1, -1]));
  });

  it("is inactive before the clock starts and with no slot length", () => {
    expect(flightAt(-5, 1, opts, newFlight()).active).toBe(false);
    expect(flightAt(1000, 1, { ...opts, gapMs: 0 }, newFlight()).active).toBe(false);
  });

  it("with chance 1 a flight starts within the first slot (the title screen shows one early)", () => {
    const f = newFlight();
    const o = { ...opts, gapMs: 17_000, jitterMs: 3_000, durationMs: 14_000, chance: 1 };
    let first = -1;
    for (let t = 0; t < 17_000 && first < 0; t += 100) if (flightAt(t, 12, o, f).active) first = t;
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThanOrEqual(3_100);
  });
});

describe("fallAt and puffAt", () => {
  it("leaves stay between top and bottom and fade at both ends", () => {
    const f = newFall();
    for (let t = 0; t < 30_000; t += 101) {
      for (let i = 0; i < 9; i++) {
        fallAt(t, 3, i, 1400, 120, 500, f);
        expect(f.y).toBeGreaterThanOrEqual(120);
        expect(f.y).toBeLessThanOrEqual(500);
        expect(f.alpha).toBeGreaterThanOrEqual(0);
        expect(f.alpha).toBeLessThanOrEqual(1);
        if (f.y < 125 || f.y > 495) expect(f.alpha).toBeLessThan(0.2);
      }
    }
  });

  it("smoke puffs rise, grow and fade, evenly staggered through the period", () => {
    const p = newPuff();
    const early = { ...puffAt(100, 0, 4, 6400, 120, 0, p) };
    const late = { ...puffAt(5000, 0, 4, 6400, 120, 0, p) };
    expect(late.dy).toBeLessThan(early.dy);
    expect(late.scale).toBeGreaterThan(early.scale);
    for (let t = 0; t < 20_000; t += 77) {
      puffAt(t, 2, 4, 6400, 120, 0.3, p);
      expect(p.dy).toBeLessThanOrEqual(0);
      expect(p.dy).toBeGreaterThanOrEqual(-120);
      expect(p.alpha).toBeGreaterThanOrEqual(0);
      expect(p.alpha).toBeLessThanOrEqual(0.9);
    }
    // four puffs of one column are a quarter period apart
    const a = puffAt(0, 0, 4, 6400, 120, 0, newPuff()).dy;
    const b = puffAt(1600, 3, 4, 6400, 120, 0, newPuff()).dy;
    expect(b).toBeCloseTo(a, 6);
  });
});

describe("battle scenery budget", () => {
  it("every chapter stage stays under the object cap, on painted art (its terrain's tile) and code tiles", () => {
    for (const stage of content.stages) {
      const worldW = stage.length + WORLD_MARGIN * 2;
      // painted far art shown 563 px tall: river_far 1344 x 756 -> ~1001 px tiles (the narrowest);
      // every other terrain's art is (or, for village, its smoke.art is measured on) a 1536 x 768
      // raster -> ~1126; code tile 2048 x 512 -> ~2252. Each terrain is checked at its own painted
      // width: 5-7, a 3500 px village, reaches 68 only on the river's narrower tile it never uses.
      const painted = stage.terrain === "river" ? 1001 : 1126;
      for (const [tileW, hasArt] of [[painted, true], [2252, false]] as const) {
        const copies = farTiles({ tileW, viewW: 1280, worldW, worldX0: -WORLD_MARGIN, factor: 0.3 }).length;
        expect(ambientCount(AMBIENT[stage.terrain], worldW, copies, hasArt)).toBeLessThanOrEqual(AMBIENT_CAP);
      }
    }
  });

  it("every terrain has a spec", () => {
    for (const t of ["village", "plain", "bamboo", "mountain", "river", "citadel"] as const) expect(AMBIENT[t]).toBeDefined();
  });

  it("only the citadel has tower flags: three painted pennants (hinge, length, droop, height) inside the 1536 x 768 raster, counted in the budget", () => {
    for (const t of ["village", "plain", "bamboo", "mountain", "river"] as const) expect(AMBIENT[t].flags).toBeNull();
    const flags = AMBIENT.citadel.flags;
    expect(flags?.art).toHaveLength(3);
    for (const [x, y, len, droop, h] of flags?.art ?? []) {
      expect(x).toBeGreaterThan(0);
      expect(x + len).toBeLessThan(1536);
      expect(len).toBeGreaterThan(40);
      expect(droop).toBeGreaterThan(0);
      expect(droop).toBeLessThan(0.5);
      expect(h).toBeGreaterThan(8);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(768 / 2);
    }
    const base = { ...AMBIENT.citadel, flags: null };
    expect(ambientCount(AMBIENT.citadel, 3000, 2, true) - ambientCount(base, 3000, 2, true)).toBe(3 * 2);
    // code tile has no painted flags
    expect(ambientCount(AMBIENT.citadel, 3000, 2, false)).toBe(ambientCount(base, 3000, 2, false));
  });

  it("the painted river (river_far, 1344 x 756) adds no water and no sun, and stays under the cap, moving or still", () => {
    const river = AMBIENT.river;
    expect(river.artSun).toBeNull();
    const noWater = { ...river, water: null };
    const noSun = { ...river, sun: null };
    expect(ambientCount(river, 3000, 3, true)).toBe(ambientCount(noWater, 3000, 3, true));
    expect(ambientCount(river, 3000, 3, true)).toBe(ambientCount(noSun, 3000, 3, true));
    // the code tile keeps its ripples, glints and sun glow
    expect(ambientCount(river, 3000, 2, false)).toBeGreaterThan(ambientCount(noWater, 3000, 2, false));
    expect(ambientCount(river, 3000, 2, false)).toBeGreaterThan(ambientCount(noSun, 3000, 2, false));
    // the longest stage, painted 1344 x 756 art at ~1001 px tiles; reduced motion pins the far
    // layer (factor 0), which changes how many copies it lays
    const longest = Math.max(...content.stages.map((s) => s.length)) + WORLD_MARGIN * 2;
    for (const factor of [0.3, 0]) {
      const copies = farTiles({ tileW: 1001, viewW: 1280, worldW: longest, worldX0: -WORLD_MARGIN, factor }).length;
      expect(ambientCount(river, longest, copies, true)).toBeLessThanOrEqual(AMBIENT_CAP);
    }
  });

  it("a painted far layer without its own sun gets ours (sun + glow); one marked artSun: null gets none", () => {
    const base = { ...AMBIENT.river, artSun: undefined };
    expect(ambientCount(base, 3000, 3, true) - ambientCount({ ...base, sun: null }, 3000, 3, true)).toBe(2);
    expect(ambientCount(AMBIENT.plain, 3000, 3, true) - ambientCount({ ...AMBIENT.plain, sun: null }, 3000, 3, true)).toBe(3);
  });

  it("the scenery code takes its randomness from the seeded hash, never Math.random", () => {
    for (const f of ["schedule.ts", "spec.ts", "ambient.ts", "backdrop.ts", "textures.ts", "../battle/scenery.ts"]) {
      expect(readFileSync(new URL(f, import.meta.url), "utf8")).not.toMatch(/Math\.random/);
    }
  });
});
