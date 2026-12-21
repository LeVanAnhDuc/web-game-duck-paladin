import { describe, expect, it } from "vitest";
import { DIFFICULTY, ENEMY_LEVEL, LEVEL } from "./balance";
import {
  enemyLevelFor,
  enemyLevelMultiplier,
  levelMultiplier,
  levelPrice,
  resolveStats,
  sumPct,
  unitPower,
} from "./stats";
import type { CombatStats, Modifier } from "./types";

const base: CombatStats = {
  hp: 100,
  atk: 10,
  atkIntervalMs: 1000,
  range: 50,
  speed: 40,
  size: 1,
};

const matchUnits = (t: unknown) => t === "units";

describe("levelMultiplier", () => {
  it("is 1 at level 1 and clamps to 1..LEVEL.max", () => {
    expect(levelMultiplier(1)).toBe(1);
    expect(levelMultiplier(LEVEL.max)).toBeCloseTo(1 + (LEVEL.max - 1) * 0.06);
    expect(levelMultiplier(0)).toBe(1);
    expect(levelMultiplier(LEVEL.max + 5)).toBeCloseTo(levelMultiplier(LEVEL.max));
  });
});

describe("enemyLevelMultiplier (ADR-0012)", () => {
  it("scales hp/atk on the players' level curve, uncapped, and caps speed/size", () => {
    expect(enemyLevelMultiplier(1)).toEqual({ hpAtk: 1, speed: 1, size: 1 });
    expect(enemyLevelMultiplier(6).hpAtk).toBeCloseTo(levelMultiplier(6));
    expect(enemyLevelMultiplier(20).hpAtk).toBeCloseTo(levelMultiplier(20));
    // past the players' cap (LEVEL.max) a monster keeps growing
    expect(enemyLevelMultiplier(22).hpAtk).toBeCloseTo(1 + 21 * LEVEL.statPctPerLevel);
    const s = enemyLevelMultiplier(20);
    expect(s.speed).toBeCloseTo(1 + ENEMY_LEVEL.speedCap);
    expect(s.size).toBeCloseTo(1 + ENEMY_LEVEL.sizeCap);
    expect(enemyLevelMultiplier(0)).toEqual({ hpAtk: 1, speed: 1, size: 1 });
  });

  it("enemyLevelFor shifts the stage level by the difficulty, floored at 1", () => {
    expect(enemyLevelFor({ enemyLevel: 10 }, "normal")).toBe(10);
    expect(enemyLevelFor({ enemyLevel: 10 }, "easy")).toBe(10 + DIFFICULTY.easy.enemyLevelOffset);
    expect(enemyLevelFor({ enemyLevel: 10 }, "hard")).toBe(10 + DIFFICULTY.hard.enemyLevelOffset);
    expect(enemyLevelFor({ enemyLevel: 1 }, "easy")).toBe(1);
    expect(enemyLevelFor({}, "normal")).toBe(1);
    // higher up a level is a smaller step: the offset grows to 3 from level 17
    expect(enemyLevelFor({ enemyLevel: 16 }, "hard")).toBe(18);
    expect(enemyLevelFor({ enemyLevel: 17 }, "hard")).toBe(20);
    expect(enemyLevelFor({ enemyLevel: 20 }, "easy")).toBe(17);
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
