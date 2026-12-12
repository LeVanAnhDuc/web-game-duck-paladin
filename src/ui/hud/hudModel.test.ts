import { describe, expect, it } from "vitest";
import { createBattle, type BattleState, type RosterEntry } from "../../core/battle/state";
import { makeConfig, testContent } from "../../core/testFixtures";
import type { UnitDef } from "../../core/types";
import { applyCardMidBattle } from "../../core/cards";
import { step } from "../../core/battle/step";
import { hudModel } from "./hudModel";

const fresh = (): BattleState => createBattle(makeConfig());

/** A roster of n militia entries, to check keys past the tenth cell. */
function rosterOf(n: number): RosterEntry[] {
  const def = testContent.units.militia as UnitDef;
  return Array.from({ length: n }, () => ({ def, level: 1 }));
}

describe("hudModel — units", () => {
  it("marks a cell affordable only when unit energy covers its cost", () => {
    const s = fresh();
    s.energy.unit.value = 25; // militia 20, spearman 30, ironHorse 40
    const m = hudModel(s);
    expect(m.units.map((u) => u.affordable)).toEqual([true, false, false]);
    expect(m.units.map((u) => u.cost)).toEqual([20, 30, 40]);
    expect(m.units.map((u) => u.unitId)).toEqual(["militia", "spearman", "ironHorse"]);
  });

  it("reports cooldown as the remaining share of the unit's cooldown", () => {
    const s = fresh();
    const def = s.cfg.roster[1]!.def;
    s.cooldowns.units[1] = def.cooldownMs / 4;
    const m = hudModel(s);
    expect(m.units[0]!.cooldown01).toBe(0);
    expect(m.units[1]!.cooldown01).toBeCloseTo(0.25);
  });

  it("measures the cooldown share against the shortened cooldown (cooldown cards)", () => {
    const s = createBattle(
      makeConfig({
        mods: [
          { target: "economy", stat: "unitCooldown", pct: -0.2 },
          { target: "economy", stat: "skillCooldown", pct: -0.5 },
        ],
      }),
    );
    const def = s.cfg.roster[1]!.def;
    s.cooldowns.units[1] = def.cooldownMs * 0.8;
    s.cooldowns.skills.ironWhip = 2000; // of 8000 * 0.5
    const m = hudModel(s);
    expect(m.units[1]!.cooldown01).toBeCloseTo(1);
    expect(m.skills.find((b) => b.slot === "sig")!.cooldown01).toBeCloseTo(0.5);
  });

  it("a cooldown card picked mid-cooldown does not jump or freeze the ring", () => {
    const s = fresh();
    s.ai.enabled = false;
    s.energy.unit.value = s.energy.unit.max;
    step(s, [{ type: "summon", rosterIndex: 1 }]);
    const before = hudModel(s).units[1]!.cooldown01;
    applyCardMidBattle(s, [{ target: "economy", stat: "unitCooldown", pct: -0.3 }], []);
    expect(hudModel(s).units[1]!.cooldown01).toBeCloseTo(before);
    step(s, []);
    expect(hudModel(s).units[1]!.cooldown01).toBeLessThan(before);
  });

  it("stars the hero's own unit", () => {
    expect(hudModel(fresh()).units.map((u) => u.star)).toEqual([false, false, true]);
  });

  it("tints each cell by the unit's level tier (FR-41)", () => {
    const s = fresh();
    s.cfg.roster[0]!.level = 12;
    s.cfg.roster[1]!.level = 20;
    expect(hudModel(s).units.map((u) => u.tier).slice(0, 2)).toEqual(["blue", "gold"]);
  });

  it("gives keys 1..9,0 to the first ten cells and no key from the 11th", () => {
    const s = createBattle(makeConfig({ roster: rosterOf(12) }));
    const keys = hudModel(s).units.map((u) => u.key);
    expect(keys).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", undefined, undefined]);
    expect(hudModel(s).units.map((u) => u.rosterIndex)).toEqual([...Array(12).keys()]);
  });
});

describe("hudModel — skills", () => {
  it("lists slots J K L then the signature on Space", () => {
    const m = hudModel(fresh());
    expect(m.skills.map((k) => k.slot)).toEqual([0, 1, 2, "sig"]);
    expect(m.skills.map((k) => k.key)).toEqual(["J", "K", "L", "Space"]);
    expect(m.skills.map((k) => k.skillId)).toEqual(["fireRain", null, null, "ironWhip"]);
  });

  it("affordability and cooldown follow skill energy and the skill's own timer", () => {
    const s = fresh();
    s.energy.skill.value = 35; // fireRain 30, ironWhip 40
    s.cooldowns.skills.ironWhip = 2000; // of 8000
    const m = hudModel(s);
    const [rain, empty, , sig] = m.skills;
    expect(rain).toMatchObject({ affordable: true, cooldown01: 0, cost: 30 });
    expect(empty).toMatchObject({ affordable: false, skillId: null });
    expect(sig).toMatchObject({ affordable: false, cost: 40 });
    expect(sig!.cooldown01).toBeCloseTo(0.25);
  });
});

describe("hudModel — top bar", () => {
  it("shows base hp and energies as shares and the round as 'Round r/n'", () => {
    const s = fresh();
    s.bases.player.hp = s.bases.player.maxHp / 2;
    s.bases.enemy.hp = s.bases.enemy.maxHp / 4;
    s.energy.enemy.value = s.energy.enemy.max * 0.75;
    s.energy.unit.value = s.energy.unit.max * 0.1;
    s.round = 2;
    s.roundsTotal = 4;
    const m = hudModel(s);
    expect(m.baseHp).toEqual({ player: 0.5, enemy: 0.25 });
    expect(m.enemyEnergy).toBeCloseTo(0.75);
    expect(m.unitEnergy).toBeCloseTo(0.1);
    expect(m.round).toBe("Round 2/4");
  });

  it("clamps a base below zero hp to 0", () => {
    const s = fresh();
    s.bases.enemy.hp = -50;
    expect(hudModel(s).baseHp.enemy).toBe(0);
  });

  it("names the terrain buff only when the hero's affinity matches the terrain", () => {
    const s = fresh(); // giong on a village stage, affinity village
    expect(hudModel(s).terrainBuff).not.toBeNull();
    const other = createBattle(makeConfig({ hero: { def: testContent.heroes.sonTinh!, level: 1 } }));
    expect(hudModel(other).terrainBuff).toBeNull();
  });

  it("shows the first open mission with its progress", () => {
    const s = fresh();
    s.missions = [
      { kind: "kill", target: 10, progress: 10, done: true },
      { kind: "summon", target: 8, progress: 3, done: false },
    ];
    expect(hudModel(s).mission).toEqual({ text: "Triệu 8 lính", progress: "3/8", done: false });
  });

  it("shows holdBase progress as the current base hp percent, and done missions as done", () => {
    const s = fresh();
    s.bases.player.hp = s.bases.player.maxHp * 0.8;
    s.missions = [{ kind: "holdBase", target: 70, progress: 0, done: false }];
    expect(hudModel(s).mission).toMatchObject({ progress: "80%", done: false });
    s.missions[0]!.done = true;
    expect(hudModel(s).mission).toMatchObject({ progress: "Hoàn thành", done: true });
  });

  it("has no mission line when the stage has none", () => {
    const s = fresh();
    s.missions = [];
    expect(hudModel(s).mission).toBeNull();
  });
});

describe("hudModel — edges", () => {
  it("raises the edge alert only when the player base is hit while off-screen", () => {
    const s = fresh();
    const hit = [{ type: "baseHit", side: "player" } as const];
    expect(hudModel(s, { events: hit, view: { left: 600, right: 1880 } }).edgeAlert).toBe(true);
    expect(hudModel(s, { events: hit, view: { left: -230, right: 1050 } }).edgeAlert).toBe(false);
    expect(hudModel(s, { events: [], view: { left: 600, right: 1880 } }).edgeAlert).toBe(false);
    const enemyHit = [{ type: "baseHit", side: "enemy" } as const];
    expect(hudModel(s, { events: enemyHit, view: { left: 600, right: 1880 } }).edgeAlert).toBe(false);
  });

  it("reports the distance from the hero to the enemy base and whether that base is in view", () => {
    const s = fresh();
    s.bases.enemy.x = 3000;
    s.hero.x = 400;
    const far = hudModel(s, { view: { left: 0, right: 1280 } }).enemyBase;
    expect(far.offscreen).toBe(true);
    expect(far.distance).toBe(s.bases.enemy.x - 400);
    const near = hudModel(s, { view: { left: s.bases.enemy.x - 900, right: s.bases.enemy.x + 380 } });
    expect(near.enemyBase.offscreen).toBe(false);
  });
});
