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
function setup(slot0: SkillDef, plus = 0): BattleState {
  const base = makeConfig();
  const s = createBattle(makeConfig({ skills: { signature: base.skills.signature, slots: [{ def: slot0, plus }, null, null] } }));
  s.units = [];
  s.hero.combatantId = null;
  s.hero.respawnMs = Infinity;
  s.hero.x = 100;
  s.ai.enabled = false;
  s.energy.skill.value = s.energy.skill.max;
  return s;
}

const enemyAt = (s: BattleState, x: number): Combatant =>
  addCombatant(s, "enemy", unit("bandit"), { ...unit("bandit").stats, hp: 1000 }, x);
const allyAt = (s: BattleState, x: number): Combatant =>
  addCombatant(s, "player", unit("militia"), { ...unit("militia").stats }, x);

describe("rally (Hich Me Linh)", () => {
  const rally = skill("rl", { kind: "rally", pct: 0.25, durationMs: 1000 });

  it("makes every living ally unit hit pct harder for its duration, scaled by power", () => {
    const s = setup(rally, 2);
    const a = allyAt(s, 10);
    castSkill(s, 0);
    // power 1 + 2 * 0.1
    expect(a.rallyPct).toBeCloseTo(0.25 * 1.2);
    expect(a.rallyMs).toBe(1000);
  });

  it("adds its bonus to a hit, and stops once the duration runs out", () => {
    const hit = (rallied: boolean): number => {
      const s = setup(rally);
      const a = allyAt(s, 10);
      const foe = enemyAt(s, 10 + a.stats.range - 1);
      if (rallied) castSkill(s, 0);
      const before = foe.hp;
      step(s, []);
      return before - foe.hp;
    };
    expect(hit(true)).toBeCloseTo(hit(false) * 1.25);

    const s = setup(rally);
    const a = allyAt(s, 10);
    castSkill(s, 0);
    for (let i = 0; i < Math.ceil(1000 / TICK_MS) + 1; i++) step(s, []);
    expect(a.rallyMs).toBe(0);
    expect(a.rallyPct).toBe(0);
  });
});

describe("trample (Voi xung tran)", () => {
  const trample = skill("tp", { kind: "trample", amount: 100, length: 200, knockback: 50 });

  it("hits every foe from the hero to `length` ahead and shoves it back", () => {
    const s = setup(trample);
    const near = enemyAt(s, 150);
    const far = enemyAt(s, 290);
    const out = enemyAt(s, 320);
    const behind = enemyAt(s, 60);
    castSkill(s, 0);
    expect(near.hp).toBe(900);
    expect(near.x).toBe(200);
    expect(far.hp).toBe(900);
    expect(out.hp).toBe(1000);
    expect(out.x).toBe(320);
    expect(behind.hp).toBe(1000);
  });

  it("never shoves a foe past its own base", () => {
    const s = setup(trample);
    const foe = enemyAt(s, 280);
    s.bases.enemy.x = 300;
    castSkill(s, 0);
    expect(foe.x).toBe(300);
  });
});
