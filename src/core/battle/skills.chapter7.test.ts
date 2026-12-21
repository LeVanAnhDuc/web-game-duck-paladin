import { describe, expect, it } from "vitest";
import { TICK_MS } from "../balance";
import { makeConfig, testContent } from "../testFixtures";
import type { SkillDef, UnitDef } from "../types";
import { castSkill } from "./skills";
import { step } from "./step";
import { addCombatant, createBattle, type BattleState, type Combatant } from "./state";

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
function setup(slots: [SkillDef, SkillDef?]): BattleState {
  const base = makeConfig();
  const s = createBattle(
    makeConfig({
      skills: {
        signature: base.skills.signature,
        slots: [{ def: slots[0], plus: 0 }, slots[1] ? { def: slots[1], plus: 0 } : null, null],
      },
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

const ticks = (s: BattleState, ms: number): void => {
  for (let t = 0; t < ms; t += TICK_MS) step(s, []);
};
/** Whole ticks in `ms`; a rout of `ms` walks home on all but the last (it ends in that tick). */
const T = (ms: number): number => Math.round(ms / TICK_MS);
const stepN = (s: BattleState, n: number): void => {
  for (let i = 0; i < n; i++) step(s, []);
};

/** A foe with atk 100 and 1000 hp (stats overridable); bandit speed is 40. */
const enemyAt = (s: BattleState, x: number, id = "bandit", over: Partial<UnitDef["stats"]> = {}): Combatant =>
  addCombatant(s, "enemy", unit(id), { ...unit(id).stats, hp: 1000, atk: 100, ...over }, x);
/** A player unit that never hits back (atk 0), so only the foe acts. */
const allyAt = (s: BattleState, x: number): Combatant =>
  addCombatant(s, "player", unit("militia"), { ...unit("militia").stats, hp: 5000, atk: 0 }, x);

// hero at 100, offset 0: the area is [0, 200]
const routBlow = (ms: number, amount = 10, extra: Partial<Extract<SkillDef["effect"], { kind: "damage" }>> = {}): SkillDef =>
  skill("rout", { kind: "damage", amount, radius: 100, offset: 0, rout: { ms }, ...extra });

const SPEED = 40;
/** One tick of walking at bandit speed: the tolerance of a time measured in whole ticks. */
const ONE_STEP = (SPEED * TICK_MS) / 1000 + 1e-9;

describe("rout (FR-71, design §4)", () => {
  it("a routed foe walks home and lands no hit", () => {
    const s = setup([routBlow(2500)]);
    const foe = enemyAt(s, 150);
    const ally = allyAt(s, 140);
    ally.stats = { ...ally.stats, speed: 0 }; // holds its ground: the foe has to come back
    castSkill(s, 0);
    expect(foe.routMs).toBe(2500);
    foe.atkTimerMs = 0;
    const x0 = foe.x;
    const allyHp = ally.hp;
    stepN(s, T(2500) - 1);
    expect(foe.routMs).toBeGreaterThan(0);
    expect(Math.abs(foe.x - x0 - SPEED * 2.5)).toBeLessThanOrEqual(ONE_STEP);
    expect(foe.blocking).toBe(false);
    expect(ally.hp).toBe(allyHp);
    stepN(s, 1);
    expect(foe.routMs).toBe(0);

    // the rout over, it walks forward again and strikes
    const back = foe.x;
    ticks(s, 5000);
    expect(foe.x).toBeLessThan(back);
    expect(ally.hp).toBeLessThan(allyHp);

    // a foe at the player base, its timer ready, never strikes the base while routed
    const s2 = setup([routBlow(2500)]);
    const raider = enemyAt(s2, 20);
    castSkill(s2, 0);
    raider.atkTimerMs = 0;
    const baseHp = s2.bases.player.hp;
    stepN(s2, T(2500) - 1);
    expect(raider.x).toBeGreaterThan(20);
    expect(s2.bases.player.hp).toBe(baseHp);
    // control: without the rout the same raider does hit the base
    const s3 = setup([skill("plain", { kind: "damage", amount: 10, radius: 100, offset: 0 })]);
    const r3 = enemyAt(s3, 20);
    castSkill(s3, 0);
    r3.atkTimerMs = 0;
    stepN(s3, 1);
    expect(s3.bases.player.hp).toBeLessThan(baseHp);
  });

  it("a routed foe does not damage the hero while fleeing, and does once the rout is over", () => {
    const run = (rout: boolean): number => {
      const s = setup([rout ? routBlow(2500) : skill("plain", { kind: "damage", amount: 10, radius: 100, offset: 0 })]);
      const hero = addCombatant(s, "player", unit("militia"), { ...unit("militia").stats, hp: 5000, atk: 0, speed: 0 }, 140);
      hero.isHero = true;
      const foe = enemyAt(s, 150);
      castSkill(s, 0);
      foe.atkTimerMs = 0;
      const hp0 = hero.hp;
      stepN(s, T(2500) - 1);
      return hp0 - hero.hp;
    };
    expect(run(false)).toBeGreaterThan(0);
    expect(run(true)).toBe(0);
  });

  it("a routed foe never passes its own base", () => {
    const s = setup([routBlow(2500)]);
    s.hero.x = 950;
    const home = s.bases.enemy.x;
    const foe = enemyAt(s, home - 10);
    castSkill(s, 0);
    expect(foe.routMs).toBe(2500);
    while (foe.routMs > 0) {
      step(s, []);
      expect(foe.x).toBeLessThanOrEqual(home);
      // 10 px at 40 px/s takes a quarter second: past it the foe waits at its base
      if (foe.routMs > 0 && s.nowMs > 500) expect(foe.x).toBe(home);
    }
  });

  it("slow slows the flight; a stun on top freezes it", () => {
    const s = setup([routBlow(2500, 10, { slow: { pct: 0.5, durationMs: 5000 } })]);
    const foe = enemyAt(s, 150);
    castSkill(s, 0);
    const x0 = foe.x;
    stepN(s, T(2500) - 1);
    expect(foe.routMs).toBeGreaterThan(0);
    expect(Math.abs(foe.x - x0 - SPEED * 0.5 * 2.5)).toBeLessThanOrEqual(ONE_STEP);

    const s2 = setup([routBlow(2500)]);
    const f2 = enemyAt(s2, 150);
    castSkill(s2, 0);
    f2.stunMs = 1000;
    const x2 = f2.x;
    stepN(s2, T(1000) - 2);
    expect(f2.x).toBe(x2);
    stepN(s2, T(2500) - 1 - (T(1000) - 2));
    // only the 1500 ms the stun left of the rout are walked
    expect(f2.routMs).toBeGreaterThan(0);
    expect(Math.abs(f2.x - x2 - SPEED * 1.5)).toBeLessThanOrEqual(2 * ONE_STEP);
  });

  it("a boss routs for ms / 2; a foe killed by the blow is not routed; a longer running rout is kept", () => {
    const s = setup([routBlow(2000, 2000)]);
    const boss = enemyAt(s, 150, "anBoss", { hp: 100000 });
    const tough = enemyAt(s, 160, "bandit", { hp: 10000 });
    tough.routMs = 3000;
    const frail = enemyAt(s, 170, "bandit", { hp: 1 });
    frail.hp = 1;
    const fresh = enemyAt(s, 180, "bandit", { hp: 10000 });
    castSkill(s, 0);
    expect(boss.routMs).toBe(1000);
    expect(tough.routMs).toBe(3000);
    expect(frail.hp).toBeLessThanOrEqual(0);
    expect(frail.routMs).toBe(0);
    expect(fresh.routMs).toBe(2000);
  });

  it("only enemy-side units are routed", () => {
    const s = setup([routBlow(2000), skill("wall", { kind: "wall", hp: 500, damage: 0, radius: 0, durationMs: 5000 })]);
    castSkill(s, 1); // the wall rises at the hero, x 100
    const hero = addCombatant(s, "player", unit("militia"), { ...unit("militia").stats }, 120);
    hero.isHero = true;
    allyAt(s, 150);
    enemyAt(s, 160);
    castSkill(s, 0);
    const inArea = s.units.filter((u) => Math.abs(u.x - 100) <= 100);
    expect(inArea.some((u) => u.stationary)).toBe(true);
    expect(inArea.some((u) => u.isHero)).toBe(true);
    for (const u of inArea) expect(u.routMs > 0, `${u.side} ${u.unitId}`).toBe(u.side === "enemy");
  });

  it("one rout event from the hero lists every routed foe", () => {
    const s = setup([routBlow(1000)]);
    const a = enemyAt(s, 50);
    const b = enemyAt(s, 150, "anBoss");
    enemyAt(s, 400);
    allyAt(s, 150);
    castSkill(s, 0);
    const routs = s.events.filter((e) => e.type === "unitSkill" && e.skill === "rout");
    expect(routs).toEqual([{ type: "unitSkill", skill: "rout", id: -1, targets: [a.id, b.id] }]);
    // nothing routed, no event
    const s2 = setup([skill("plain", { kind: "damage", amount: 10, radius: 100, offset: 0 })]);
    enemyAt(s2, 150);
    castSkill(s2, 0);
    expect(s2.events.some((e) => e.type === "unitSkill")).toBe(false);
  });

  it("a routed foe takes the same damage as before", () => {
    const taken = (rout: boolean): number => {
      const s = setup([rout ? routBlow(2000, 300) : skill("plain", { kind: "damage", amount: 300, radius: 100, offset: 0 })]);
      const foe = enemyAt(s, 150, "anElite");
      const hp0 = foe.hp;
      castSkill(s, 0);
      return hp0 - foe.hp;
    };
    expect(taken(false)).toBeGreaterThan(0);
    expect(taken(true)).toBe(taken(false));
  });
});
