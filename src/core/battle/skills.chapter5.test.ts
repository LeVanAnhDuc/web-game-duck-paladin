import { describe, expect, it } from "vitest";
import { TICK_MS } from "../balance";
import { makeConfig, testContent } from "../testFixtures";
import type { SkillDef, UnitDef } from "../types";
import { castSkill } from "./skills";
import { step } from "./step";
import { addCombatant, createBattle, type BattleState, type Combatant, type Command } from "./state";

const unit = (id: string): UnitDef => testContent.units[id] as UnitDef;

const skill = (id: string, effect: SkillDef["effect"]): SkillDef => ({
  id,
  cost: 10,
  cooldownMs: 5000,
  effect,
  plusPct: 0.1,
  price: 0,
  signature: false,
});

/** Empty field, hero away (last known x = 100), AI off, full energy. */
function setup(
  slots: [SkillDef, SkillDef?],
  plus = 0,
  over: Parameters<typeof makeConfig>[0] = {},
): BattleState {
  const base = makeConfig();
  const s = createBattle(
    makeConfig({
      skills: {
        signature: base.skills.signature,
        slots: [{ def: slots[0], plus }, slots[1] ? { def: slots[1], plus } : null, null],
      },
      ...over,
    }),
  );
  s.units = [];
  s.hero.combatantId = null;
  s.hero.respawnMs = Infinity;
  s.hero.x = 100;
  s.ai.enabled = false;
  s.energy.skill.value = s.energy.skill.max;
  s.energy.unit.value = s.energy.unit.max;
  return s;
}

const ticks = (s: BattleState, ms: number): void => {
  for (let t = 0; t + TICK_MS / 2 < ms; t += TICK_MS) step(s, []);
};

/** Puts roster slot 0 on a cooldown of `ms` (as a summon would). */
function cooling(s: BattleState, ms: number): void {
  s.cooldowns.units[0] = ms;
  s.cooldowns.unitTotals[0] = ms;
}

// Than toc: +60% speed for 6 s, unit cooldowns twice as fast
const thanToc = (durationMs = 6000, summonCdPct = 1): SkillDef =>
  skill("thanToc", { kind: "haste", pct: 0.6, durationMs, summonCdPct });

describe("rush (Than toc)", () => {
  it("haste without summonCdPct leaves the rush idle", () => {
    const s = setup([skill("plain", { kind: "haste", pct: 0.6, durationMs: 6000 })]);
    expect(s.rush).toEqual({ speedPct: 0, cdPct: 0, ms: 0 });
    castSkill(s, 0);
    expect(s.rush).toEqual({ speedPct: 0, cdPct: 0, ms: 0 });
    cooling(s, 1000);
    ticks(s, 300);
    expect(s.cooldowns.units[0]).toBeCloseTo(700, 6);
  });

  it("rush doubles the unit cooldown countdown and never goes below 0", () => {
    const s = setup([thanToc()]);
    castSkill(s, 0);
    expect(s.rush).toEqual({ speedPct: 0.6, cdPct: 1, ms: 6000 });
    cooling(s, 1000);
    ticks(s, 300);
    expect(s.cooldowns.units[0]).toBeCloseTo(400, 6);
    expect(s.cooldowns.unitTotals[0]).toBe(1000);
    // the skill's own cooldown counts at 1×
    expect(s.cooldowns.skills.thanToc).toBeCloseTo(5000 - 300, 6);
    ticks(s, 300);
    expect(s.cooldowns.units[0]).toBe(0);
    ticks(s, 300);
    expect(s.cooldowns.units[0]).toBe(0);
    expect(s.cooldowns.unitTotals[0]).toBe(1000);
  });

  it("rush ends after durationMs and the countdown returns to 1×", () => {
    const s = setup([thanToc(1000)]);
    castSkill(s, 0);
    cooling(s, 3000);
    ticks(s, 1000);
    expect(s.rush).toEqual({ speedPct: 0, cdPct: 0, ms: 0 });
    expect(s.cooldowns.units[0]).toBeCloseTo(1000, 6);
    ticks(s, 300);
    expect(s.cooldowns.units[0]).toBeCloseTo(700, 6);
  });

  it("a second rush keeps the stronger values and the longer time; a stopped one is replaced", () => {
    const s = setup([thanToc(6000, 1), { ...thanToc(2000, 0.5), id: "short" }]);
    castSkill(s, 0);
    expect(castSkill(s, 1)).toBe(true);
    expect(s.rush).toEqual({ speedPct: 0.6, cdPct: 1, ms: 6000 });
    ticks(s, 6000);
    expect(s.rush.ms).toBe(0);
    s.cooldowns.skills.short = 0;
    s.energy.skill.value = s.energy.skill.max;
    expect(castSkill(s, 1)).toBe(true);
    expect(s.rush).toEqual({ speedPct: 0.6, cdPct: 0.5, ms: 2000 });
  });

  it("a roster summon and a skill summon during the rush get haste for the time left; a wall gets none", () => {
    const militiaCall = skill("call", { kind: "summon", unitId: "militia", count: 2, lifeMs: 10000, spacing: 30 });
    const wall = skill("wall", { kind: "wall", hp: 300, damage: 0, radius: 50, durationMs: 4000 });
    const s = setup([thanToc(), militiaCall], 0, {
      skills: {
        signature: wall,
        slots: [
          { def: thanToc(), plus: 0 },
          { def: militiaCall, plus: 0 },
          null,
        ],
      },
    });
    castSkill(s, 0);
    ticks(s, 1000);
    const before = new Set(s.units.map((u) => u.id));
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    const left = s.rush.ms;
    expect(left).toBeCloseTo(6000 - 1000 - TICK_MS, 6);
    const rostered = s.units.filter((u) => !before.has(u.id));
    expect(rostered).toHaveLength(1);
    expect(rostered[0]!.hastePct).toBe(0.6);
    // the same step's status tick has already taken one tick off the new unit's haste: a roster
    // summon lands before that tick, so `left - TICK_MS` is the intended same-step lag, not a bug
    // (a skill summon, cast between steps below, gets the full `left`)
    expect(rostered[0]!.hasteMs).toBeCloseTo(left - TICK_MS, 6);

    const seen = new Set(s.units.map((u) => u.id));
    expect(castSkill(s, 1)).toBe(true);
    const called = s.units.filter((u) => !seen.has(u.id));
    expect(called).toHaveLength(2);
    for (const u of called) {
      expect(u.hastePct).toBe(0.6);
      expect(u.hasteMs).toBe(left);
    }

    const seen2 = new Set(s.units.map((u) => u.id));
    expect(castSkill(s, "sig")).toBe(true);
    const walls = s.units.filter((u) => !seen2.has(u.id));
    expect(walls).toHaveLength(1);
    expect(walls[0]!.stationary).toBe(true);
    expect(walls[0]!.hasteMs).toBe(0);
    expect(walls[0]!.hastePct).toBe(0);

    // after the rush, a new arrival walks at its own speed
    ticks(s, 6000);
    const seen3 = new Set(s.units.map((u) => u.id));
    s.cooldowns.units[0] = 0;
    s.energy.unit.value = s.energy.unit.max;
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    const late = s.units.filter((u) => !seen3.has(u.id));
    expect(late).toHaveLength(1);
    expect(late[0]!.hasteMs).toBe(0);
  });

  it("power scales the speed, not summonCdPct", () => {
    const s = setup([thanToc()], 2);
    castSkill(s, 0);
    expect(s.rush.speedPct).toBeCloseTo(0.72, 9);
    expect(s.rush.cdPct).toBe(1);
    expect(s.rush.ms).toBe(6000);
  });
});

const lamSon = (offset?: number): SkillDef =>
  skill("lamSon", {
    kind: "summon",
    unitId: "militia",
    count: 3,
    lifeMs: 10000,
    spacing: 30,
    ...(offset === undefined ? {} : { offset }),
  });

describe("summon offset (Lam Son tu nghia)", () => {
  it("summon with offset spawns ahead of the hero", () => {
    const s = setup([lamSon(160)]);
    castSkill(s, 0);
    expect(s.units.map((u) => u.x)).toEqual([260, 290, 320]);
  });

  it("offset near the enemy gate and a repeated cast stay inside the lane", () => {
    const s = setup([lamSon(160)], 0, { specials: [{ kind: "repeatSkill", skillId: "lamSon" }] as never });
    s.hero.x = s.bases.enemy.x - 50;
    castSkill(s, 0);
    expect(s.units).toHaveLength(6);
    for (const u of s.units) {
      expect(u.x).toBeLessThanOrEqual(s.bases.enemy.x);
      expect(u.x).toBeGreaterThanOrEqual(s.bases.player.x);
    }
  });

  it("summon without offset is unchanged", () => {
    const s = setup([lamSon()]);
    castSkill(s, 0);
    expect(s.units.map((u) => u.x)).toEqual([100, 130, 160]);
  });
});

/** FNV-1a over a string: a short, stable fingerprint of a battle. */
function fnv(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}

/** Everything a tick can move (same fields as the chapter 4 suite). */
function fingerprint(s: BattleState): string {
  return fnv(
    JSON.stringify({
      now: s.nowMs,
      phase: s.phase,
      round: s.round,
      rng: s.rng.state(),
      bases: [s.bases.player.hp, s.bases.enemy.hp],
      energy: [s.energy.unit.value, s.energy.skill.value, s.energy.enemy.value],
      hero: [s.hero.x, s.hero.combatantId],
      units: s.units.map((u: Combatant) => [u.id, u.unitId, u.x, u.hp, u.maxHp, u.atkTimerMs, u.shield, u.hastePct, u.stunMs]),
    }),
  );
}

/** A real battle (AI on, seed 42): summons, the damage skill fireRain and the signature. */
function scriptedBattle(): BattleState {
  const s = createBattle(makeConfig());
  s.energy.skill.value = s.energy.skill.max;
  s.energy.unit.value = s.energy.unit.max;
  const plan: Record<number, Command[]> = {
    1: [{ type: "summon", rosterIndex: 0 }, { type: "move", dir: 1 }],
    40: [{ type: "cast", slot: 0 }],
    60: [{ type: "summon", rosterIndex: 1 }],
    90: [{ type: "summon", rosterIndex: 2 }],
    120: [{ type: "cast", slot: "sig" }],
  };
  for (let i = 1; i <= 200; i++) step(s, plan[i] ?? []);
  return s;
}

describe("chapters 1-3 are untouched", () => {
  it("a battle without rush or offset steps exactly as before", () => {
    // the same fingerprints the chapter 4 suite took on the code before slow and inspire
    const a = scriptedBattle();
    expect(fingerprint(a)).toBe("9e02f352");
    expect(a.cooldowns.units.some((ms) => ms > 0)).toBe(true);
    expect(a.rush).toEqual({ speedPct: 0, cdPct: 0, ms: 0 });

    const plain = createBattle(makeConfig());
    for (let i = 0; i < 200; i++) step(plain, []);
    expect(fingerprint(plain)).toBe("26b3ee44");
  });
});
