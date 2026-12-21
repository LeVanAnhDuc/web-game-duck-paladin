import { describe, expect, it } from "vitest";
import { TICK_MS } from "../balance";
import { makeConfig, testContent } from "../testFixtures";
import type { SkillDef, UnitDef } from "../types";
import { castSkill } from "./skills";
import { step } from "./step";
import { createBattle, type BattleState } from "./state";

const skill = (id: string, effect: SkillDef["effect"]): SkillDef => ({
  id,
  cost: 10,
  cooldownMs: 5000,
  effect,
  plusPct: 0.1,
  price: 0,
  signature: false,
});

/** Empty field, hero away at x = 100, AI off, full skill energy. */
function setup(slot0: SkillDef, plus = 0, over: Parameters<typeof makeConfig>[0] = {}): BattleState {
  const base = makeConfig();
  const s = createBattle(
    makeConfig({ skills: { signature: base.skills.signature, slots: [{ def: slot0, plus }, null, null] }, ...over }),
  );
  s.units = [];
  s.hero.combatantId = null;
  s.hero.respawnMs = Infinity;
  s.hero.x = 100;
  s.ai.enabled = false;
  s.energy.skill.value = s.energy.skill.max;
  return s;
}

const vanXuan = skill("vx", { kind: "wall", hp: 300, damage: 0, radius: 50, durationMs: 4000, baseHeal: 200 });
const summonSkill = (extra: Partial<Extract<SkillDef["effect"], { kind: "summon" }>> = {}): SkillDef =>
  skill("nq", { kind: "summon", unitId: "militia", count: 3, lifeMs: 2000, spacing: 30, ...extra });
const militia = (s: BattleState) => s.units.filter((u) => u.unitId === "militia");

describe("wall with baseHeal (Van Xuan)", () => {
  it("heals the base and never past its max", () => {
    const s = setup(vanXuan);
    s.bases.player.hp = s.bases.player.maxHp - 50;
    castSkill(s, 0);
    expect(s.bases.player.hp).toBe(s.bases.player.maxHp);
    expect(s.events).toContainEqual({ type: "baseHealed", side: "player", amount: 50 });

    const t = setup(vanXuan, 2);
    t.bases.player.hp = t.bases.player.maxHp / 2;
    castSkill(t, 0);
    // power 1 + 2 * 0.1
    expect(t.bases.player.hp).toBeCloseTo(t.bases.player.maxHp / 2 + 200 * 1.2);
  });

  it("a repeated Van Xuan builds two walls and caps the base heal", () => {
    const s = setup(vanXuan, 0, { specials: [{ kind: "repeatSkill", skillId: "vx" }] as never });
    s.bases.player.hp = s.bases.player.maxHp - 250;
    castSkill(s, 0);
    expect(s.units.filter((u) => u.stationary)).toHaveLength(2);
    expect(s.bases.player.hp).toBe(s.bases.player.maxHp);
    expect(s.bases.player.hp).toBeLessThanOrEqual(s.bases.player.maxHp);
  });

  it("a wall without baseHeal leaves the base alone and pushes no event", () => {
    const s = setup(skill("w", { kind: "wall", hp: 300, damage: 0, radius: 50, durationMs: 4000 }));
    s.bases.player.hp -= 10;
    const before = s.bases.player.hp;
    castSkill(s, 0);
    expect(s.bases.player.hp).toBe(before);
    expect(s.events.some((e) => e.type === "baseHealed")).toBe(false);
  });
});

describe("summon effect (Nghia quan Hoan Chau)", () => {
  it("adds 3 temporary units, spends no unit energy, counts for no summon mission, and they expire", () => {
    const s = setup(summonSkill());
    s.missions = [
      { kind: "summon", target: 8, progress: 0, done: false },
      { kind: "kill", target: 10, progress: 0, done: false },
    ] as never;
    const energy = s.energy.unit.value;
    castSkill(s, 0);
    expect(militia(s)).toHaveLength(3);
    expect(militia(s).every((u) => u.lifeMs === 2000)).toBe(true);
    expect(militia(s).map((u) => u.x)).toEqual([100, 130, 160]);
    expect(s.energy.unit.value).toBe(energy);
    expect((s.missions[0] as { progress: number }).progress).toBe(0);

    for (let t = 0; t < 2000 + 2 * TICK_MS; t += TICK_MS) step(s, []);
    expect(militia(s)).toHaveLength(0);
    // an expired summon is a player death: no kill mission sees it
    expect((s.missions[0] as { progress: number }).progress).toBe(0);
    expect((s.missions[1] as { progress: number }).progress).toBe(0);
  });

  it("scales only the lifetime with power", () => {
    const s = setup(summonSkill(), 2);
    castSkill(s, 0);
    expect(militia(s)[0]?.lifeMs).toBeCloseTo(2000 * 1.2);
    expect(militia(s)).toHaveLength(3);
  });

  it("near the enemy gate stays inside the lane", () => {
    const s = setup(summonSkill());
    s.hero.x = s.bases.enemy.x - 10;
    castSkill(s, 0);
    for (const u of militia(s)) expect(u.x).toBeLessThanOrEqual(s.bases.enemy.x);
    // and twice through repeatSkill
    const r = setup(summonSkill(), 0, { specials: [{ kind: "repeatSkill", skillId: "nq" }] as never });
    r.hero.x = r.bases.enemy.x - 10;
    castSkill(r, 0);
    expect(militia(r)).toHaveLength(6);
    for (const u of militia(r)) expect(u.x).toBeLessThanOrEqual(r.bases.enemy.x);
  });

  it("level follows the roster, else the hero", () => {
    const cfg = makeConfig();
    const roster = [
      { def: testContent.units.militia as UnitDef, level: 7 },
      ...cfg.roster.slice(1),
    ];
    const a = setup(summonSkill(), 0, { roster, hero: { ...cfg.hero, level: 4 } });
    castSkill(a, 0);
    expect(militia(a).every((u) => u.level === 7)).toBe(true);

    const b = setup(summonSkill({ unitId: "waterArcher" }), 0, { hero: { ...cfg.hero, level: 4 } });
    castSkill(b, 0);
    const archers = b.units.filter((u) => u.unitId === "waterArcher");
    expect(archers).toHaveLength(3);
    expect(archers.every((u) => u.level === 4)).toBe(true);
  });
});
