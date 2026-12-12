import { describe, expect, it } from "vitest";
import { CHAPTER_SCALING, LEVEL, STAGE_SCALING } from "./balance";
import {
  chapterMultiplier,
  levelMultiplier,
  levelPrice,
  resolveStats,
  stageMultiplier,
  sumPct,
  unitPower,
} from "./stats";
import type { CombatStats, Modifier, StageDef } from "./types";

const base: CombatStats = {
  hp: 100,
  atk: 10,
  atkIntervalMs: 1000,
  range: 50,
  speed: 40,
  size: 1,
};

const stage = (index: number) => ({ index }) as StageDef;
const matchUnits = (t: unknown) => t === "units";

describe("levelMultiplier", () => {
  it("is 1 at level 1 and clamps to 1..20", () => {
    expect(levelMultiplier(1)).toBe(1);
    expect(levelMultiplier(20)).toBeCloseTo(1 + 19 * 0.06);
    expect(levelMultiplier(0)).toBe(1);
    expect(levelMultiplier(25)).toBeCloseTo(levelMultiplier(20));
  });
});

describe("stageMultiplier", () => {
  it("scales per stage and caps speed/size", () => {
    expect(stageMultiplier(stage(1))).toEqual({ hpAtk: 1, speed: 1, size: 1 });
    expect(stageMultiplier(stage(6)).hpAtk).toBeCloseTo((1 + STAGE_SCALING.hpAtkPerStage) ** 5);
    const s = stageMultiplier(stage(20));
    expect(s.speed).toBeCloseTo(1.2);
    expect(s.size).toBeCloseTo(1.25);
  });
});

describe("chapter scaling (ADR-0009)", () => {
  it("multiplies enemy hp/atk by 1 + hpAtkPerChapter per chapter past the first", () => {
    expect(CHAPTER_SCALING.hpAtkPerChapter).toBeCloseTo(0.25);
    expect(chapterMultiplier(1)).toBe(1);
    expect(chapterMultiplier(2)).toBeCloseTo(1.25);
    expect(chapterMultiplier(3)).toBeCloseTo(1.25 ** 2);
  });

  it("stacks on the stage formula, which restarts at each chapter's stage 1", () => {
    const at = (chapter: number, index: number) => stageMultiplier({ chapter, index } as StageDef);
    expect(at(2, 1).hpAtk).toBeCloseTo(1.25);
    expect(at(2, 6).hpAtk).toBeCloseTo(1.25 * (1 + STAGE_SCALING.hpAtkPerStage) ** 5);
    // speed and size are the stage's alone
    expect(at(2, 6).speed).toBeCloseTo(at(1, 6).speed);
    expect(at(2, 6).size).toBeCloseTo(at(1, 6).size);
  });
});

describe("levelPrice", () => {
  it("grows by LEVEL.priceGrowth per level, rounded", () => {
    expect(levelPrice(100, 1)).toBe(100);
    expect(levelPrice(100, 3)).toBe(Math.round(100 * LEVEL.priceGrowth ** 2));
  });
});

describe("resolveStats", () => {
  it("applies terrain buff to hp and atk only", () => {
    const r = resolveStats(base, { level: 1, buffed: true, mods: [], match: matchUnits });
    expect(r.hp).toBeCloseTo(115);
    expect(r.atk).toBeCloseTo(11.5);
    expect(r.speed).toBe(40);
  });

  it("adds matching mod pct additively with the buff", () => {
    const mods: Modifier[] = [{ target: "units", stat: "atk", pct: 0.1 }];
    const r = resolveStats(base, { level: 1, buffed: true, mods, match: matchUnits });
    expect(r.atk).toBeCloseTo(10 * (1 + 0.15 + 0.1));
    expect(r.hp).toBeCloseTo(115);
  });

  it("ignores non-matching targets", () => {
    const mods: Modifier[] = [{ target: "hero", stat: "atk", pct: 0.5 }];
    const r = resolveStats(base, { level: 1, buffed: false, mods, match: matchUnits });
    expect(r.atk).toBe(10);
  });

  it("power applies to hp and atk", () => {
    const mods: Modifier[] = [{ target: "units", stat: "power", pct: 0.2 }];
    const r = resolveStats(base, { level: 1, buffed: false, mods, match: matchUnits });
    expect(r.hp).toBeCloseTo(120);
    expect(r.atk).toBeCloseTo(12);
    expect(r.range).toBe(50);
  });

  it("applies level multiplier to hp/atk only", () => {
    const r = resolveStats(base, { level: 11, buffed: false, mods: [], match: matchUnits });
    expect(r.hp).toBeCloseTo(100 * 1.6);
    expect(r.speed).toBe(40);
  });

  it("other stats take only their own pct", () => {
    const mods: Modifier[] = [{ target: "units", stat: "speed", pct: 0.1 }];
    const r = resolveStats(base, { level: 5, buffed: true, mods, match: matchUnits });
    expect(r.speed).toBeCloseTo(44);
  });
});

describe("sumPct / unitPower", () => {
  it("sums matching mods", () => {
    const mods: Modifier[] = [
      { target: "units", stat: "atk", pct: 0.1 },
      { target: "units", stat: "atk", pct: 0.05 },
      { target: "units", stat: "hp", pct: 0.3 },
    ];
    expect(sumPct(mods, "atk", matchUnits)).toBeCloseTo(0.15);
  });

  it("unitPower is hp times dps", () => {
    expect(unitPower(base)).toBe(100 * 10);
  });
});
