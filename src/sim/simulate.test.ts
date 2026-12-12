import { describe, expect, it } from "vitest";
import { content } from "../content";
import { buildBattleConfig } from "../core/battle/config";
import type { StageDef } from "../core/types";
import { expectedProfileAt, SIM_HERO_ID } from "./expectedProfile";
import { simulateStage } from "./simulate";

const stage1 = content.stages[0] as StageDef;

describe("expectedProfileAt", () => {
  it("levels hero and units to 1 + floor(1.5 * (stage - 1))", () => {
    for (const [stage, level] of [[1, 1], [2, 2], [3, 4], [10, 14]] as const) {
      const p = expectedProfileAt(content, stage);
      expect(p.heroes[SIM_HERO_ID]?.level, `stage ${stage}`).toBe(level);
      for (const u of Object.values(p.units)) expect(u.level, `stage ${stage}`).toBe(level);
    }
  });

  it("unlocks the commons whose price fits the gold earned before the stage", () => {
    expect(Object.keys(expectedProfileAt(content, 1).units).sort()).toEqual(
      ["danbinh", "doi_tre", "ngua_sat"].sort(),
    );
    const gold = (i: number): number =>
      content.stages.slice(0, i - 1).reduce((s, st) => s + st.goldReward, 0);
    for (let i = 1; i <= content.stages.length; i++) {
      const p = expectedProfileAt(content, i);
      for (const u of Object.values(content.units)) {
        if (u.side !== "player" || u.heroId || u.unlockPrice === undefined) continue;
        expect(u.id in p.units, `${u.id} at stage ${i}`).toBe(u.unlockPrice <= gold(i));
      }
    }
  });

  it("spends 2 * (stage - 1) card levels evenly, only on cards whose hero is owned", () => {
    for (let i = 1; i <= content.stages.length; i++) {
      const p = expectedProfileAt(content, i);
      const levels = Object.values(p.cards);
      expect(levels.reduce((a, b) => a + b, 0), `stage ${i}`).toBe(2 * (i - 1));
      if (levels.length > 0) expect(Math.max(...levels) - Math.min(...levels)).toBeLessThanOrEqual(1);
      for (const id of Object.keys(p.cards)) {
        const req = content.cards[id]?.requires;
        if (req?.heroId) expect(p.heroes[req.heroId], id).toBeDefined();
        if (req?.unitId) expect(p.units[req.unitId], id).toBeDefined();
      }
    }
  });
});

describe("simulateStage", () => {
  it("is deterministic for a seed", () => {
    const p = expectedProfileAt(content, 1);
    for (const seed of [3, 11]) {
      const a = simulateStage(buildBattleConfig(p, content, stage1, "normal", SIM_HERO_ID, seed));
      const b = simulateStage(buildBattleConfig(p, content, stage1, "normal", SIM_HERO_ID, seed));
      expect(a).toBe(b);
    }
  });

  it("reports a timeout when the battle outlasts maxMs", () => {
    const p = expectedProfileAt(content, 1);
    expect(simulateStage(buildBattleConfig(p, content, stage1, "normal", SIM_HERO_ID, 1), 1000)).toBe(
      "timeout",
    );
  });
});
