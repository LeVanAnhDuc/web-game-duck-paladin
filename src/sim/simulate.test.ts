import { describe, expect, it } from "vitest";
import { content } from "../content";
import { buildBattleConfig } from "../core/battle/config";
import { cardOwnership, meetsCardRequires } from "../core/cards";
import { levelHero, levelUnit, newProfile, unlockUnit, type Profile } from "../core/profile";
import type { CardDef, StageDef } from "../core/types";
import {
  expectedProfileAt,
  expectedSpendAt,
  goldBudgetAt,
  REPLAY_FACTOR,
  SIM_HERO_ID,
} from "./expectedProfile";
import { simulateStage } from "./simulate";

const stage1 = content.stages[0] as StageDef;

describe("expectedProfileAt", () => {
  const stageCount = content.stages.length;

  it("budgets REPLAY_FACTOR times the Normal win rewards of the earlier stages", () => {
    expect(REPLAY_FACTOR).toBe(2);
    for (let i = 1; i <= stageCount; i++) {
      const earlier = content.stages.filter((s) => s.index < i);
      const expected = earlier.reduce((sum, s) => sum + REPLAY_FACTOR * s.goldReward, 0);
      expect(goldBudgetAt(content, i), `stage ${i}`).toBe(expected);
    }
  });

  it("never spends more than its gold budget", () => {
    for (let i = 1; i <= stageCount; i++) {
      const r = expectedSpendAt(content, i);
      expect(r.budget, `stage ${i}`).toBe(goldBudgetAt(content, i));
      expect(r.spent, `stage ${i}`).toBe(r.purchases.reduce((sum, b) => sum + b.price, 0));
      expect(r.spent, `stage ${i}`).toBeLessThanOrEqual(r.budget);
    }
  });

  it("buys only at shop prices: replaying its purchases through the shop rules succeeds", () => {
    for (let i = 1; i <= stageCount; i++) {
      const r = expectedSpendAt(content, i);
      let p: Profile = { ...newProfile(content), gold: r.budget };
      for (const b of r.purchases) {
        const res =
          b.kind === "unlockUnit"
            ? unlockUnit(p, content, b.id)
            : b.kind === "levelHero"
              ? levelHero(p, content, b.id)
              : levelUnit(p, content, b.id);
        expect(res.ok, `stage ${i}: ${b.kind} ${b.id}`).toBe(true);
        if (!res.ok) break;
        expect(p.gold - res.profile.gold, `stage ${i}: price of ${b.kind} ${b.id}`).toBe(b.price);
        p = res.profile;
      }
      expect(p.gold, `stage ${i}`).toBe(r.budget - r.spent);
      expect(p.heroes, `stage ${i}`).toEqual(r.profile.heroes);
      expect(p.units, `stage ${i}`).toEqual(r.profile.units);
    }
  });

  it("starts with the gifted hero and starters, and only adds levels and units stage by stage", () => {
    const first = expectedProfileAt(content, 1);
    expect(Object.keys(first.units).sort()).toEqual(["danbinh", "doi_tre", "ngua_sat"].sort());
    expect(first.heroes[SIM_HERO_ID]?.level).toBe(1);
    for (let i = 2; i <= stageCount; i++) {
      const prev = expectedProfileAt(content, i - 1);
      const p = expectedProfileAt(content, i);
      expect(p.heroes[SIM_HERO_ID]?.level ?? 0, `hero at stage ${i}`).toBeGreaterThanOrEqual(
        prev.heroes[SIM_HERO_ID]?.level ?? 0,
      );
      for (const [id, u] of Object.entries(prev.units)) {
        expect(p.units[id]?.level ?? 0, `${id} at stage ${i}`).toBeGreaterThanOrEqual(u.level);
      }
    }
  });

  it("unlocks common units in price order", () => {
    const commons = Object.values(content.units)
      .filter((u) => u.side === "player" && u.heroId === undefined && u.unlockPrice !== undefined)
      .sort((a, b) => (a.unlockPrice as number) - (b.unlockPrice as number));
    for (let i = 1; i <= stageCount; i++) {
      const owned = commons.map((u) => u.id in expectedProfileAt(content, i).units);
      expect(owned, `stage ${i}`).toEqual([...owned].sort((a, b) => Number(b) - Number(a)));
    }
    // by the boss stage a normal player has every common unit
    for (const u of commons) expect(u.id in expectedProfileAt(content, stageCount).units, u.id).toBe(true);
  });

  it("spends 2 * (stage - 1) card levels evenly, only on cards the profile may be offered", () => {
    for (let i = 1; i <= content.stages.length; i++) {
      const p = expectedProfileAt(content, i);
      const levels = Object.values(p.cards);
      expect(levels.reduce((a, b) => a + b, 0), `stage ${i}`).toBe(2 * (i - 1));
      if (levels.length > 0) expect(Math.max(...levels) - Math.min(...levels)).toBeLessThanOrEqual(1);
      const owned = cardOwnership(p, content);
      for (const id of Object.keys(p.cards)) {
        expect(meetsCardRequires(content.cards[id] as CardDef, owned), `${id} at stage ${i}`).toBe(true);
      }
    }
    // no gear: common-skill cards are never picked
    expect(Object.keys(expectedProfileAt(content, 10).cards)).not.toContain("card_hoi_mau");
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
