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

/** Empty field, hero away (last known x = 100), AI off, full skill energy. */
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
  return s;
}

/** Casts a slot again at once: cooldown cleared, skill energy refilled. */
function recast(s: BattleState, slot: 0 | 1, id: string): void {
  s.cooldowns.skills[id] = 0;
  s.energy.skill.value = s.energy.skill.max;
  expect(castSkill(s, slot)).toBe(true);
}

const ticks = (s: BattleState, ms: number): void => {
  for (let t = 0; t < ms; t += TICK_MS) step(s, []);
};

const enemyAt = (s: BattleState, x: number, id = "bandit"): Combatant =>
  addCombatant(s, "enemy", unit(id), { ...unit(id).stats, hp: 1000 }, x);
const allyAt = (s: BattleState, x: number): Combatant =>
  addCombatant(s, "player", unit("militia"), { ...unit("militia").stats }, x);

// hero at 100: the area is [110, 210]
const stakes = (slow?: { pct: number; durationMs: number }): SkillDef =>
  skill("stakes", { kind: "damage", amount: 50, radius: 50, offset: 60, ...(slow ? { slow } : {}) });

describe("slow on a damage skill (Coc Bach Dang)", () => {
  it("slow hits every living foe in the area, not allies", () => {
    const s = setup([stakes({ pct: 0.4, durationMs: 3000 })]);
    const a = enemyAt(s, 150);
    const b = enemyAt(s, 200);
    const out = enemyAt(s, 300);
    const ally = allyAt(s, 150);
    castSkill(s, 0);
    for (const u of [a, b]) {
      expect(u.slowPct).toBe(0.4);
      expect(u.slowMs).toBe(3000);
    }
    expect(out.slowPct).toBe(0);
    expect(out.slowMs).toBe(0);
    expect(ally.slowPct).toBe(0);
    expect(ally.slowMs).toBe(0);
  });

  it("a weaker or shorter second slow keeps the stronger pct and longer time", () => {
    const strong = stakes({ pct: 0.4, durationMs: 3000 });
    const weak = { ...stakes({ pct: 0.2, durationMs: 1000 }), id: "weak" };
    const s = setup([strong, weak]);
    const foe = enemyAt(s, 150);
    castSkill(s, 0);
    recast(s, 1, "weak");
    expect(foe.slowPct).toBe(0.4);
    expect(foe.slowMs).toBe(3000);
    ticks(s, 1000);
    expect(foe.slowPct).toBe(0.4);
    expect(foe.slowMs).toBeGreaterThanOrEqual(2000 - TICK_MS);
    expect(foe.slowMs).toBeGreaterThan(0);
  });

  it("a slowed foe walks (1 − pct) as far per tick and attacks on the same interval", () => {
    const walked = (slow: boolean): number => {
      const s = setup([stakes(slow ? { pct: 0.4, durationMs: 3000 } : undefined)]);
      const foe = enemyAt(s, 150);
      castSkill(s, 0);
      const x0 = foe.x;
      step(s, []);
      return x0 - foe.x;
    };
    expect(walked(false)).toBeGreaterThan(0);
    expect(walked(true)).toBeCloseTo(walked(false) * 0.6, 9);

    // a foe at the player gate: hits on the same beat, slowed or not
    const beats = (slow: boolean): number[][] => {
      const s = setup([skill("st", { kind: "damage", amount: 50, radius: 50, offset: -95, ...(slow ? { slow: { pct: 0.4, durationMs: 3000 } } : {}) })]);
      const foe = enemyAt(s, 10);
      castSkill(s, 0);
      expect(foe.slowMs > 0).toBe(slow);
      const out: number[][] = [];
      for (let i = 0; i < 150; i++) {
        step(s, []);
        out.push([foe.atkTimerMs, s.bases.player.hp]);
      }
      return out;
    };
    expect(beats(true)).toEqual(beats(false));
  });

  it("slow wears off; bosses and elites are slowed too", () => {
    const s = setup([stakes({ pct: 0.4, durationMs: 3000 })]);
    const boss = enemyAt(s, 150, "anBoss");
    const elite = enemyAt(s, 180, "anElite");
    castSkill(s, 0);
    expect(boss.slowPct).toBe(0.4);
    expect(elite.slowPct).toBe(0.4);
    ticks(s, 3000 + TICK_MS);
    expect(boss.slowMs).toBe(0);
    expect(boss.slowPct).toBe(0);
    // full speed again: one tick walks speed × dt
    const x0 = boss.x;
    step(s, []);
    expect(x0 - boss.x).toBeCloseTo((unit("anBoss").stats.speed * TICK_MS) / 1000, 9);
  });

  it("power scales the damage, not the slow", () => {
    const lost = (plus: number): { lost: number; foe: Combatant } => {
      const s = setup([stakes({ pct: 0.4, durationMs: 3000 })], plus);
      const foe = enemyAt(s, 150);
      castSkill(s, 0);
      return { lost: 1000 - foe.hp, foe };
    };
    const base = lost(0);
    const up = lost(2);
    expect(up.lost).toBeCloseTo(base.lost * 1.2);
    expect(up.foe.slowPct).toBe(0.4);
    expect(up.foe.slowMs).toBe(3000);
  });
});

const hich = skill("hich", { kind: "inspire", hpPct: 0.2, healPct: 0.15, durationMs: 8000 });

/** A militia at hp / maxHp. */
function hurtAlly(s: BattleState, hp: number, maxHp = 100): Combatant {
  const a = allyAt(s, 10);
  a.maxHp = maxHp;
  a.hp = hp;
  return a;
}

describe("inspire (Hich tuong si)", () => {
  it("inspire raises max hp by hpPct of current max and heals healPct × power", () => {
    const s = setup([hich]);
    const a = hurtAlly(s, 50);
    castSkill(s, 0);
    expect(a.maxHp).toBeCloseTo(120);
    expect(a.hp).toBeCloseTo(50 + 20 + 18);
    expect(a.inspireAdd).toBeCloseTo(20);
    expect(a.inspireMs).toBe(8000);

    // power scales only the heal
    const p = setup([hich], 2);
    const b = hurtAlly(p, 50);
    castSkill(p, 0);
    expect(b.maxHp).toBeCloseTo(120);
    expect(b.hp).toBeCloseTo(50 + 20 + 120 * 0.15 * 1.2);
  });

  it("a second inspire refreshes the time, adds no max hp, heals again", () => {
    const s = setup([hich]);
    const a = hurtAlly(s, 20);
    castSkill(s, 0);
    expect(a.maxHp).toBeCloseTo(120);
    expect(a.hp).toBeCloseTo(20 + 20 + 18);
    a.hp = 30;
    ticks(s, 1000);
    recast(s, 0, "hich");
    expect(a.maxHp).toBeCloseTo(120);
    expect(a.inspireAdd).toBeCloseTo(20);
    expect(a.inspireMs).toBe(8000);
    expect(a.hp).toBeCloseTo(30 + 18);

    // through repeatSkill: two applications, max hp added once, healed twice
    const r = setup([hich], 0, { specials: [{ kind: "repeatSkill", skillId: "hich" }] as never });
    const b = hurtAlly(r, 20);
    castSkill(r, 0);
    expect(b.maxHp).toBeCloseTo(120);
    expect(b.hp).toBeCloseTo(20 + 20 + 18 + 18);
  });

  it("inspire expiry never kills", () => {
    const s = setup([hich]);
    const a = hurtAlly(s, 100);
    const b = hurtAlly(s, 100);
    castSkill(s, 0);
    expect(a.maxHp).toBeCloseTo(120);
    a.hp = 5;
    b.hp = 115;
    ticks(s, 8000 + TICK_MS);
    expect(a.inspireMs).toBe(0);
    expect(a.inspireAdd).toBe(0);
    expect(a.maxHp).toBeCloseTo(100);
    expect(a.hp).toBeCloseTo(5);
    expect(s.units).toContain(a);
    expect(b.maxHp).toBeCloseTo(100);
    expect(b.hp).toBeCloseTo(100);
  });

  it("inspire expiry restores the exact max hp", () => {
    // 97.3 + 19.46 − 19.46 is 97.29999999999998 in floats: expiry must restore, not subtract
    const s = setup([hich]);
    const a = hurtAlly(s, 97.3, 97.3);
    castSkill(s, 0);
    expect(a.maxHp).toBeGreaterThan(97.3);
    ticks(s, 8000 + TICK_MS);
    expect(a.inspireMs).toBe(0);
    expect(a.maxHp).toBe(97.3);
    expect(a.hp).toBe(97.3);
  });

  it("inspire skips the hero, walls, and units summoned after it", () => {
    const base = makeConfig();
    const s = createBattle(makeConfig({ skills: { signature: base.skills.signature, slots: [{ def: hich, plus: 0 }, null, null] } }));
    s.ai.enabled = false;
    s.energy.skill.value = s.energy.skill.max;
    const hero = s.units.find((u) => u.id === s.hero.combatantId) as Combatant;
    expect(hero).toBeDefined();
    const heroMax = hero.maxHp;
    const wall = allyAt(s, 50);
    wall.stationary = true;
    const wallMax = wall.maxHp;
    castSkill(s, 0);
    expect(hero.maxHp).toBe(heroMax);
    expect(hero.inspireMs).toBe(0);
    expect(wall.maxHp).toBe(wallMax);
    expect(wall.inspireMs).toBe(0);
    const late = allyAt(s, 10);
    expect(late.maxHp).toBe(unit("militia").stats.hp);
    expect(late.inspireAdd).toBe(0);
    expect(late.inspireMs).toBe(0);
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

/** Everything a tick can move, without the new status fields (absent before chapter 4). */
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
      units: s.units.map((u) => [u.id, u.unitId, u.x, u.hp, u.maxHp, u.atkTimerMs, u.shield, u.hastePct, u.stunMs]),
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

describe("determinism (chapters 1-3 unchanged)", () => {
  it("a damage effect without slow and a battle without these kinds step exactly as before", () => {
    // fingerprints taken on the code before slow and inspire existed (same seed, 200 ticks)
    const a = scriptedBattle();
    const b = scriptedBattle();
    expect(fingerprint(a)).toBe(fingerprint(b));
    expect(fingerprint(a)).toBe("9e02f352");
    expect(a.units.some((u) => u.side === "enemy")).toBe(true);

    const plain = createBattle(makeConfig());
    for (let i = 0; i < 200; i++) step(plain, []);
    expect(fingerprint(plain)).toBe("26b3ee44");
  });
});
