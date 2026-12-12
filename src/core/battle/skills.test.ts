import { describe, expect, it } from "vitest";
import { COOLDOWN_MIN_MUL, TICK_MS } from "../balance";
import { testContent, makeConfig } from "../testFixtures";
import type { SkillDef, SkillEffect, UnitDef } from "../types";
import { spawnHero } from "./hero";
import { castSkill, skillPower } from "./skills";
import { step } from "./step";
import {
  addCombatant,
  createBattle,
  skillCooldownMs,
  summonCooldownMs,
  type BattleState,
  type Combatant,
} from "./state";

const unit = (id: string): UnitDef => testContent.units[id] as UnitDef;

const skill = (id: string, effect: SkillDef["effect"], over: Partial<SkillDef> = {}): SkillDef => ({
  id,
  cost: 10,
  cooldownMs: 5000,
  effect,
  plusPct: 0.1,
  price: 0,
  signature: false,
  ...over,
});

/** Empty field, hero (dead, last known x = 100), AI off, plenty of skill energy. */
function setup(
  slot0: SkillDef | null,
  plus = 0,
  over: Parameters<typeof makeConfig>[0] = {},
): BattleState {
  const base = makeConfig();
  const s = createBattle(
    makeConfig({
      skills: { signature: base.skills.signature, slots: [slot0 ? { def: slot0, plus } : null, null, null] },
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

const enemyAt = (s: BattleState, x: number, stats = {}): Combatant =>
  addCombatant(s, "enemy", unit("bandit"), { ...unit("bandit").stats, hp: 1000, ...stats }, x);
const allyAt = (s: BattleState, x: number): Combatant =>
  addCombatant(s, "player", unit("militia"), { ...unit("militia").stats }, x);

const dmg = skill("boom", { kind: "damage", amount: 80, radius: 60, offset: 40 });

describe("cooldown multipliers (ADR-0008)", () => {
  const cd = (pct: number) => [{ target: "economy" as const, stat: "skillCooldown" as const, pct }];

  it("skillCooldown modifiers shorten the cooldown a cast starts", () => {
    const s = setup(dmg, 0, { mods: cd(-0.3) });
    expect(castSkill(s, 0)).toBe(true);
    expect(s.cooldowns.skills.boom).toBeCloseTo(3500);
    expect(castSkill(s, "sig")).toBe(true);
    expect(s.cooldowns.skills[makeConfig().skills.signature.id]).toBeCloseTo(8000 * 0.7);
  });

  it("cooldown multipliers never go below COOLDOWN_MIN_MUL", () => {
    expect(skillCooldownMs(dmg, cd(-5))).toBeCloseTo(5000 * COOLDOWN_MIN_MUL);
    expect(summonCooldownMs(unit("militia"), [{ target: "economy", stat: "unitCooldown", pct: -5 }])).toBeCloseTo(
      unit("militia").cooldownMs * COOLDOWN_MIN_MUL,
    );
  });

  it("only economy-targeted cooldown modifiers count, each on its own bar", () => {
    expect(skillCooldownMs(dmg, [{ target: "hero", stat: "skillCooldown", pct: -0.5 }])).toBe(5000);
    expect(skillCooldownMs(dmg, [{ target: "economy", stat: "unitCooldown", pct: -0.5 }])).toBe(5000);
    expect(summonCooldownMs(unit("militia"), cd(-0.5))).toBe(unit("militia").cooldownMs);
  });
});

describe("castSkill basics", () => {
  it("spends energy, sets the cooldown and emits skillCast", () => {
    const s = setup(dmg);
    const before = s.energy.skill.value;
    s.events = [];
    expect(castSkill(s, 0)).toBe(true);
    expect(s.energy.skill.value).toBe(before - 10);
    expect(s.cooldowns.skills.boom).toBe(5000);
    expect(s.events).toContainEqual({ type: "skillCast", skillId: "boom", x: 100 });
  });

  it("returns false during the cooldown and spends nothing", () => {
    const s = setup(dmg);
    castSkill(s, 0);
    const e = s.energy.skill.value;
    expect(castSkill(s, 0)).toBe(false);
    expect(s.energy.skill.value).toBe(e);
  });

  it("does nothing for an empty slot or too little energy", () => {
    const empty = setup(null);
    expect(castSkill(empty, 0)).toBe(false);
    const poor = setup(dmg);
    poor.energy.skill.value = 5;
    expect(castSkill(poor, 0)).toBe(false);
    expect(poor.cooldowns.skills.boom).toBeUndefined();
  });

  it("the cooldown counts down in step and the cast command works", () => {
    const s = setup(dmg);
    step(s, [{ type: "cast", slot: 0 }]);
    expect(s.cooldowns.skills.boom).toBeGreaterThan(0);
    for (let i = 0; i < Math.ceil(5000 / TICK_MS); i++) step(s, []);
    expect(s.cooldowns.skills.boom ?? 0).toBe(0);
    expect(castSkill(s, 0)).toBe(true);
  });

  it("casts the signature skill with plus 0", () => {
    const s = setup(null);
    const e = enemyAt(s, 150);
    expect(castSkill(s, "sig")).toBe(true);
    expect(s.cooldowns.skills.ironWhip).toBe(8000);
    expect(e.hp).toBe(1000 - 80);
  });
});

describe("skillPower", () => {
  it("is 1 + plus * plusPct + matching skill mods", () => {
    expect(skillPower(dmg, 0, [])).toBe(1);
    expect(skillPower(dmg, 5, [])).toBeCloseTo(1.5);
    const mods = [
      { target: { skillId: "boom" }, stat: "power" as const, pct: 0.2 },
      { target: { skillId: "other" }, stat: "power" as const, pct: 0.9 },
    ];
    expect(skillPower(dmg, 5, mods)).toBeCloseTo(1.7);
  });
});

describe("damage", () => {
  it("hits only foes inside radius around hero x + offset", () => {
    const s = setup(dmg);
    const inside = enemyAt(s, 190); // centre 140, dist 50
    const outside = enemyAt(s, 250); // dist 110
    castSkill(s, 0);
    expect(inside.hp).toBe(920);
    expect(outside.hp).toBe(1000);
  });

  it("scales with plus: +5 at plusPct 0.1 is x1.5", () => {
    const s = setup(dmg, 5);
    const e = enemyAt(s, 140);
    castSkill(s, 0);
    expect(e.hp).toBeCloseTo(1000 - 120);
  });

  it("repeatSkill for that skill doubles the effect, one cost", () => {
    const s = setup(dmg, 0, { specials: [{ kind: "repeatSkill", skillId: "boom" }] });
    const e = enemyAt(s, 140);
    const before = s.energy.skill.value;
    castSkill(s, 0);
    expect(e.hp).toBe(1000 - 160);
    expect(s.energy.skill.value).toBe(before - 10);
  });

  it("repeatSkill for another skill does not double", () => {
    const s = setup(dmg, 0, { specials: [{ kind: "repeatSkill", skillId: "nope" }] });
    const e = enemyAt(s, 140);
    castSkill(s, 0);
    expect(e.hp).toBe(920);
  });

  it("is absorbed by a foe's shield first", () => {
    const s = setup(dmg);
    const e = enemyAt(s, 140);
    e.shield = 30;
    e.shieldMs = 1000;
    castSkill(s, 0);
    expect(e.shield).toBe(0);
    expect(e.hp).toBe(1000 - 50);
  });
});

describe("support effects", () => {
  it("heal restores all living allies incl. hero, capped at max", () => {
    const s = setup(skill("h", { kind: "heal", amount: 50 }));
    const a = allyAt(s, 10);
    a.hp = 30;
    const b = allyAt(s, 900); // far away still healed
    b.hp = b.maxHp - 10;
    const foe = enemyAt(s, 100);
    foe.hp = 5;
    castSkill(s, 0);
    expect(a.hp).toBe(80);
    expect(b.hp).toBe(b.maxHp);
    expect(foe.hp).toBe(5);
  });

  it("shield absorbs damage before hp and expires", () => {
    const s = setup(skill("sh", { kind: "shield", amount: 40, durationMs: 1000 }));
    const a = allyAt(s, 10);
    castSkill(s, 0);
    expect(a.shield).toBe(40);
    // replace, not stack
    s.cooldowns.skills.sh = 0;
    s.energy.skill.value = 100;
    castSkill(s, 0);
    expect(a.shield).toBe(40);
    for (let i = 0; i < Math.ceil(1000 / TICK_MS) + 1; i++) step(s, []);
    expect(a.shield).toBe(0);
  });

  it("shield soaks an enemy hit before hp", () => {
    const s = setup(skill("sh", { kind: "shield", amount: 5, durationMs: 5000 }));
    const a = allyAt(s, 500);
    a.stats = { ...a.stats, speed: 0, atk: 0 };
    castSkill(s, 0);
    const foe = enemyAt(s, 510, { atk: 8, speed: 0 });
    for (let i = 0; i < 3; i++) step(s, []);
    expect(a.shield).toBe(0);
    expect(a.hp).toBe(a.maxHp - 3);
    void foe;
  });

  it("unitEnergy adds to the unit pool", () => {
    const s = setup(skill("ue", { kind: "unitEnergy", amount: 25 }));
    s.energy.unit.value = 10;
    castSkill(s, 0);
    expect(s.energy.unit.value).toBe(35);
  });

  it("haste speeds up player units (not the hero) for its duration", () => {
    const s = setup(skill("hs", { kind: "haste", pct: 0.5, durationMs: 1000 }));
    const a = allyAt(s, 10);
    const plain = allyAt(s, 10);
    castSkill(s, 0);
    expect(plain.hasteMs).toBe(1000);
    step(s, []);
    // both hasted equally; compare against an unhasted one afterwards
    const dx = a.x - 10;
    expect(dx).toBeCloseTo((a.stats.speed * 1.5 * TICK_MS) / 1000);
    for (let i = 0; i < Math.ceil(1000 / TICK_MS); i++) step(s, []);
    const x0 = a.x;
    step(s, []);
    expect(a.x - x0).toBeCloseTo((a.stats.speed * TICK_MS) / 1000);
  });
});

describe("wall", () => {
  const wallSkill = skill("wl", { kind: "wall", hp: 100, damage: 20, radius: 50, durationMs: 4000 });

  it("spawns a stationary player combatant at hero x and damages foes in radius", () => {
    const s = setup(wallSkill);
    const near = enemyAt(s, 130, { speed: 0, atk: 0 });
    const far = enemyAt(s, 300, { speed: 0, atk: 0 });
    castSkill(s, 0);
    const wall = s.units.find((u) => u.stationary);
    expect(wall?.side).toBe("player");
    expect(wall?.x).toBe(100);
    expect(wall?.hp).toBe(100);
    expect(near.hp).toBe(980);
    expect(far.hp).toBe(1000);
  });

  it("blocks enemies until destroyed and never attacks", () => {
    const s = setup(wallSkill);
    const foe = enemyAt(s, 200, { atk: 30, speed: 60, range: 30, hp: 100000 });
    castSkill(s, 0);
    const wall = s.units.find((u) => u.stationary) as Combatant;
    for (let i = 0; i < Math.ceil(2000 / TICK_MS); i++) step(s, []);
    expect(wall.hp).toBeGreaterThan(0);
    expect(foe.x).toBeGreaterThanOrEqual(100);
    expect(foe.x).toBeLessThanOrEqual(135);
    expect(foe.hp).toBe(100000); // the wall dealt no hits
    expect(wall.x).toBe(100);
    // destroyed after ~4 hits, foe then walks on
    for (let i = 0; i < Math.ceil(6000 / TICK_MS); i++) step(s, []);
    expect(s.units.includes(wall)).toBe(false);
    expect(foe.x).toBeLessThan(100);
  });

  it("expires after durationMs and emits died", () => {
    const s = setup(wallSkill);
    castSkill(s, 0);
    s.events = [];
    let died = false;
    for (let i = 0; i < Math.ceil(4000 / TICK_MS) + 1; i++) {
      step(s, []);
      if (s.events.some((e) => e.type === "died")) died = true;
    }
    expect(died).toBe(true);
    expect(s.units.some((u) => u.stationary)).toBe(false);
  });
});

describe("who a support skill reaches", () => {
  const wallSk = skill("wl", { kind: "wall", hp: 100, damage: 0, radius: 10, durationMs: 4000 });
  const sup = (e: SkillEffect): BattleState => {
    const s = setup(skill("sx", e));
    const hero = spawnHero(s);
    hero.hp = 10;
    return s;
  };

  it("heal and shield include the live hero; haste excludes it", () => {
    const s = sup({ kind: "heal", amount: 50 });
    const hero = s.units.find((u) => u.isHero) as Combatant;
    castSkill(s, 0);
    expect(hero.hp).toBe(60);

    const s2 = sup({ kind: "shield", amount: 40, durationMs: 1000 });
    castSkill(s2, 0);
    expect((s2.units.find((u) => u.isHero) as Combatant).shield).toBe(40);

    const s3 = sup({ kind: "haste", pct: 0.5, durationMs: 1000 });
    const mate = allyAt(s3, 50);
    castSkill(s3, 0);
    expect((s3.units.find((u) => u.isHero) as Combatant).hasteMs).toBe(0);
    expect(mate.hasteMs).toBe(1000);
  });

  it("heal, shield and haste skip a stationary wall", () => {
    for (const e of [
      { kind: "heal", amount: 50 },
      { kind: "shield", amount: 40, durationMs: 1000 },
      { kind: "haste", pct: 0.5, durationMs: 1000 },
    ] as SkillEffect[]) {
      const s = setup(skill("sx", e), 0, {
        skills: { signature: makeConfig().skills.signature, slots: [{ def: skill("sx", e), plus: 0 }, { def: wallSk, plus: 0 }, null] },
      });
      castSkill(s, 1);
      const wall = s.units.find((u) => u.stationary) as Combatant;
      wall.hp = 10;
      castSkill(s, 0);
      expect(wall.hp).toBe(10);
      expect(wall.shield).toBe(0);
      expect(wall.hasteMs).toBe(0);
    }
  });
});
