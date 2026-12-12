import { describe, expect, it } from "vitest";
import {
  BARRIER_OFFSET,
  BASE_HP,
  COUNTER_DAMAGE_MUL,
  DIFFICULTY,
  ENERGY,
  MAX_ELAPSED_MS,
  TICK_MS,
} from "../balance";
import { enemyLevelMultiplier } from "../stats";
import { makeConfig, testContent } from "../testFixtures";
import type { CombatStats, UnitDef } from "../types";
import { advance, step } from "./step";
import {
  addCombatant,
  createBattle,
  heroMatch,
  unitMatch,
  type BattleEvent,
  type BattleState,
  type Combatant,
} from "./state";

/** createBattle without the hero, so world tests see only the combatants they put there. */
function bare(cfg: ReturnType<typeof makeConfig>): BattleState {
  const s = createBattle(cfg);
  s.units = [];
  s.hero.combatantId = null;
  s.hero.respawnMs = Infinity;
  s.ai.enabled = false;
  return s;
}
const def = (id: string): UnitDef => testContent.units[id] as UnitDef;

/** Puts a combatant on the field directly (enemy AI is Task 6). */
function put(
  s: BattleState,
  side: "player" | "enemy",
  d: UnitDef,
  x: number,
  stats: Partial<CombatStats> = {},
): Combatant {
  return addCombatant(s, side, d, { ...d.stats, ...stats }, x);
}

/** Runs n steps and returns every event emitted. */
function run(s: BattleState, n: number): BattleEvent[] {
  const all: BattleEvent[] = [];
  for (let i = 0; i < n; i++) {
    step(s, []);
    all.push(...s.events);
  }
  return all;
}

const secs = (sec: number): number => Math.ceil((sec * 1000) / TICK_MS);

describe("createBattle", () => {
  it("sets bases, barrier, round and pools from config", () => {
    const s = bare(makeConfig({ difficulty: "hard" }));
    expect(s.phase).toBe("fighting");
    expect(s.barrierUp).toBe(true);
    expect(s.round).toBe(1);
    expect(s.roundsTotal).toBe(2);
    expect(s.bases.player).toEqual({ hp: BASE_HP, maxHp: BASE_HP, x: 0 });
    // Hard lifts the enemy level by 2 (ADR-0012): level 3 here, and the enemy base with it
    expect(s.enemyLevel).toBe(1 + DIFFICULTY.hard.enemyLevelOffset);
    const enemyHp = BASE_HP * enemyLevelMultiplier(s.enemyLevel).hpAtk;
    expect(s.bases.enemy).toEqual({ hp: enemyHp, maxHp: enemyHp, x: 1000 });
    expect(s.energy.unit.regenPerSec).toBe(ENERGY.unitRegenPerSec);
    expect(s.energy.skill.regenPerSec).toBe(ENERGY.skillRegenPerSec);
    expect(s.energy.enemy.regenPerSec).toBeCloseTo(
      ENERGY.enemyRegenPerSec * DIFFICULTY.hard.enemyRegen,
    );
    expect(s.cooldowns.units).toEqual([0, 0, 0]);
  });

  it("applies economy regen and base hp modifiers", () => {
    const s = bare(
      makeConfig({
        mods: [
          { target: "economy", stat: "unitEnergyRegen", pct: 0.25 },
          { target: "economy", stat: "unitEnergyRegen", pct: 0.25 },
          { target: "economy", stat: "skillEnergyRegen", pct: 0.2 },
          { target: "base", stat: "baseHp", pct: 0.1 },
          { target: "units", stat: "unitEnergyRegen", pct: 5 }, // wrong target: ignored
        ],
      }),
    );
    expect(s.energy.unit.regenPerSec).toBeCloseTo(ENERGY.unitRegenPerSec * 1.5);
    expect(s.energy.skill.regenPerSec).toBeCloseTo(ENERGY.skillRegenPerSec * 1.2);
    expect(s.bases.player.maxHp).toBeCloseTo(BASE_HP * 1.1);
    expect(s.bases.player.hp).toBeCloseTo(BASE_HP * 1.1);
    expect(s.bases.enemy.maxHp).toBe(BASE_HP);
  });
});

describe("target match helpers", () => {
  it("unitMatch matches units, own class and own id only", () => {
    const m = unitMatch(def("ironHorse"));
    expect(m("units")).toBe(true);
    expect(m({ unitClass: "cavalry" })).toBe(true);
    expect(m({ unitId: "ironHorse" })).toBe(true);
    expect(m({ unitClass: "spear" })).toBe(false);
    expect(m({ unitId: "militia" })).toBe(false);
    expect(m("hero")).toBe(false);
    expect(m("economy")).toBe(false);
    expect(heroMatch("hero")).toBe(true);
    expect(heroMatch("units")).toBe(false);
  });
});

describe("summon", () => {
  it("summon spends energy and spawns at x=0", () => {
    const s = bare(makeConfig());
    s.energy.unit.value = 50;
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    const regen = (ENERGY.unitRegenPerSec * TICK_MS) / 1000;
    expect(s.energy.unit.value).toBeCloseTo(50 + regen - def("militia").cost);
    expect(s.events).toContainEqual({
      type: "spawned",
      id: expect.any(Number),
      side: "player",
      unitId: "militia",
    });
    expect(s.units).toHaveLength(1);
    expect(s.units[0]!.side).toBe("player");
    // it may already have walked one tick
    expect(s.units[0]!.x).toBeLessThanOrEqual((def("militia").stats.speed * TICK_MS) / 1000);
    expect(s.cooldowns.units[0]).toBe(def("militia").cooldownMs);
  });

  it("two summons same tick spawn once", () => {
    const s = bare(makeConfig());
    s.energy.unit.value = 100;
    step(s, [
      { type: "summon", rosterIndex: 0 },
      { type: "summon", rosterIndex: 0 },
    ]);
    expect(s.events.filter((e) => e.type === "spawned")).toHaveLength(1);
    expect(s.units).toHaveLength(1);
    expect(s.energy.unit.value).toBeGreaterThanOrEqual(0);
  });

  it("insufficient energy does nothing", () => {
    const s = bare(makeConfig());
    s.energy.unit.value = 5;
    step(s, [{ type: "summon", rosterIndex: 1 }]);
    expect(s.units).toHaveLength(0);
    expect(s.events.filter((e) => e.type === "spawned")).toHaveLength(0);
    expect(s.cooldowns.units[1]).toBe(0);
    expect(s.energy.unit.value).toBeGreaterThanOrEqual(5);
  });

  it("cooldown blocks a second summon until it runs out", () => {
    const s = bare(makeConfig());
    s.energy.unit.value = 100;
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    expect(s.units).toHaveLength(1);
    run(s, secs(def("militia").cooldownMs / 1000));
    expect(s.cooldowns.units[0]).toBe(0);
    s.energy.unit.value = 100;
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    expect(s.units).toHaveLength(2);
  });

  it("hero ★ unit is buffed only on the hero's affinity terrain", () => {
    const onTerrain = bare(makeConfig());
    onTerrain.energy.unit.value = 100;
    step(onTerrain, [{ type: "summon", rosterIndex: 2 }]);
    const base = def("ironHorse").stats.hp;
    expect(onTerrain.units[0]!.stats.hp).toBeCloseTo(base * 1.15);
    expect(onTerrain.units[0]!.maxHp).toBeCloseTo(base * 1.15);

    const stage = { ...testContent.stages[0]!, terrain: "plain" as const };
    const offTerrain = bare(makeConfig({ stage }));
    offTerrain.energy.unit.value = 100;
    step(offTerrain, [{ type: "summon", rosterIndex: 2 }]);
    expect(offTerrain.units[0]!.stats.hp).toBeCloseTo(base);
  });

  it("unit modifiers apply through resolveStats", () => {
    const s = bare(
      makeConfig({ mods: [{ target: { unitClass: "infantry" }, stat: "atk", pct: 0.5 }] }),
    );
    s.energy.unit.value = 100;
    step(s, [
      { type: "summon", rosterIndex: 0 },
      { type: "summon", rosterIndex: 1 },
    ]);
    const militia = s.units.find((u) => u.unitId === "militia")!;
    const spear = s.units.find((u) => u.unitId === "spearman")!;
    expect(militia.stats.atk).toBeCloseTo(def("militia").stats.atk * 1.5);
    expect(spear.stats.atk).toBeCloseTo(def("spearman").stats.atk);
  });
});

describe("world", () => {
  it("units stop at barrier while barrierUp", () => {
    const s = bare(makeConfig());
    put(s, "player", def("militia"), 0);
    run(s, secs(60));
    expect(s.units[0]!.x).toBeLessThanOrEqual(1000 - BARRIER_OFFSET);
    expect(s.units[0]!.x).toBeCloseTo(1000 - BARRIER_OFFSET);
    expect(s.bases.enemy.hp).toBe(s.bases.enemy.maxHp);
  });

  it("units walk past the barrier spot and hit the base once barrier is down", () => {
    const s = bare(makeConfig());
    s.barrierUp = false;
    put(s, "player", def("militia"), 0);
    const events = run(s, secs(30));
    expect(s.bases.enemy.hp).toBeLessThan(s.bases.enemy.maxHp);
    expect(events).toContainEqual({ type: "baseHit", side: "enemy" });
    expect(s.units[0]!.x).toBeGreaterThan(1000 - BARRIER_OFFSET);
    expect(s.units[0]!.x).toBeLessThanOrEqual(1000);
  });

  it("enemies walk left and stop at the player base", () => {
    const s = bare(makeConfig());
    put(s, "enemy", def("bandit"), 1000);
    run(s, 10);
    expect(s.units[0]!.x).toBeLessThan(1000);
    run(s, secs(40));
    expect(s.units[0]!.x).toBeGreaterThanOrEqual(0);
    expect(s.bases.player.hp).toBeLessThan(s.bases.player.maxHp);
  });

  it("huge elapsed is clamped", () => {
    const s = bare(makeConfig());
    const t0 = s.nowMs;
    advance(s, 30000, []);
    expect(s.nowMs - t0).toBeLessThanOrEqual(MAX_ELAPSED_MS);
    expect(s.nowMs - t0).toBeGreaterThan(MAX_ELAPSED_MS - TICK_MS);
  });

  it("advance carries fractional time and applies commands on the first sub-step", () => {
    const s = bare(makeConfig());
    s.energy.unit.value = 100;
    advance(s, TICK_MS / 2, [{ type: "summon", rosterIndex: 0 }]);
    expect(s.nowMs).toBe(0); // no full tick yet
    advance(s, TICK_MS / 2 + 0.001, []);
    expect(s.nowMs).toBeCloseTo(TICK_MS);
    expect(s.units).toHaveLength(1); // command was not lost
    advance(s, TICK_MS * 3 + 0.001, [{ type: "summon", rosterIndex: 1 }]);
    expect(s.events.filter((e) => e.type === "spawned")).toHaveLength(1);
    expect(s.units).toHaveLength(2);
  });

  it("advance stops after the sub-step that completes a mission and keeps the rest of the time", () => {
    const s = bare(makeConfig());
    s.missions = [{ kind: "kill", target: 1, progress: 0, done: false }];
    const foe = put(s, "enemy", def("bandit"), 500);
    foe.hp = 0; // dies on the first sub-step
    const t0 = s.nowMs;
    advance(s, TICK_MS * 5 + 0.001, []);
    expect(s.nowMs - t0).toBeCloseTo(TICK_MS);
    expect(s.events).toContainEqual({ type: "missionComplete", index: 0 });
    expect(s.accMs).toBeCloseTo(TICK_MS * 4 + 0.001);
    // the next call resumes with the kept time
    advance(s, 0, []);
    expect(s.nowMs - t0).toBeCloseTo(TICK_MS * 5);
    expect(s.events.filter((e) => e.type === "missionComplete")).toEqual([]);
  });

  it("melee fight resolves", () => {
    const s = bare(makeConfig());
    put(s, "player", def("militia"), 400);
    put(s, "enemy", def("bandit"), 600);
    const events = run(s, secs(30));
    const died = events.filter((e) => e.type === "died");
    expect(died).toEqual([
      { type: "died", id: expect.any(Number), side: "enemy", unitId: "bandit" },
    ]);
    expect(s.units.map((u) => u.unitId)).toEqual(["militia"]);
    expect(s.units[0]!.hp).toBeLessThan(s.units[0]!.maxHp);
  });

  it("player base destroyed → lost", () => {
    const s = bare(makeConfig());
    s.bases.player.hp = 1;
    put(s, "enemy", def("bandit"), 5);
    const events = run(s, secs(2));
    expect(s.phase).toBe("lost");
    expect(events).toContainEqual({ type: "ended", result: "lost" });
    expect(events.filter((e) => e.type === "ended")).toHaveLength(1);
  });

  it("enemy base destroyed when barrier down → won, then step is a no-op", () => {
    const s = bare(makeConfig());
    s.barrierUp = false;
    s.bases.enemy.hp = 1;
    put(s, "player", def("militia"), 995);
    const events = run(s, secs(2));
    expect(s.phase).toBe("won");
    expect(events).toContainEqual({ type: "ended", result: "won" });
    const t = s.nowMs;
    const x = s.units[0]!.x;
    s.energy.unit.value = 100;
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    expect(s.nowMs).toBe(t);
    expect(s.units).toHaveLength(1);
    expect(s.units[0]!.x).toBe(x);
    expect(s.events).toEqual([]);
  });

  it("enemy base takes no damage while barrier is up even in range", () => {
    const s = bare(makeConfig());
    put(s, "player", def("militia"), 995, { range: 200 });
    run(s, secs(5));
    expect(s.bases.enemy.hp).toBe(s.bases.enemy.maxHp);
  });
});

describe("combat rules", () => {
  /** damage dealt by one hit of attacker vs a dummy of the given class */
  function oneHit(attacker: UnitDef, victimClass: UnitDef["unitClass"]): number {
    const s = bare(makeConfig());
    put(s, "player", attacker, 500);
    const v = put(s, "enemy", { ...def("bandit"), unitClass: victimClass }, 510, {
      hp: 10000,
      atk: 0,
    });
    step(s, []);
    return v.maxHp - v.hp;
  }

  it("class counter: spear vs cavalry deals 1.5x of spear vs infantry", () => {
    const vsInf = oneHit(def("spearman"), "infantry");
    const vsCav = oneHit(def("spearman"), "cavalry");
    expect(vsInf).toBeCloseTo(def("spearman").stats.atk);
    expect(vsCav).toBeCloseTo(vsInf * COUNTER_DAMAGE_MUL);
  });

  it("targets the nearest enemy ahead within range", () => {
    const s = bare(makeConfig());
    put(s, "player", def("spearman"), 500);
    const far = put(s, "enemy", def("bandit"), 535, { hp: 1000, atk: 0 });
    const near = put(s, "enemy", def("bandit"), 520, { hp: 1000, atk: 0 });
    step(s, []);
    expect(near.hp).toBeLessThan(near.maxHp);
    expect(far.hp).toBe(far.maxHp);
  });

  it("heal: support heals the most-damaged ally in radius and deals no damage", () => {
    const s = bare(makeConfig());
    const healerDef: UnitDef = {
      ...def("militia"),
      id: "monk",
      unitClass: "support",
      ability: { kind: "heal", amount: 20, radius: 100 },
    };
    const healer = put(s, "player", healerDef, 480);
    const hurt = put(s, "player", def("militia"), 500, { atk: 0 });
    const scratched = put(s, "player", def("militia"), 490, { atk: 0 });
    const tooFar = put(s, "player", def("militia"), 300, { atk: 0 });
    hurt.hp = hurt.maxHp - 50;
    scratched.hp = scratched.maxHp - 5;
    tooFar.hp = tooFar.maxHp - 80;
    const foe = put(s, "enemy", def("bandit"), 500, { hp: 1000, atk: 0 });
    step(s, []);
    expect(hurt.hp).toBeCloseTo(hurt.maxHp - 30);
    expect(scratched.hp).toBeCloseTo(scratched.maxHp - 5);
    expect(tooFar.hp).toBeCloseTo(tooFar.maxHp - 80);
    expect(foe.hp).toBe(foe.maxHp);
    expect(healer.atkTimerMs).toBeGreaterThan(0);
    // heal caps at max hp
    hurt.hp = hurt.maxHp - 1;
    scratched.hp = scratched.maxHp;
    run(s, secs(1.1));
    expect(hurt.hp).toBe(hurt.maxHp);
  });

  it("heal: a support unit never heals a stationary wall", () => {
    const s = bare(makeConfig());
    const healerDef: UnitDef = {
      ...def("militia"),
      id: "monk",
      unitClass: "support",
      ability: { kind: "heal", amount: 20, radius: 100 },
    };
    put(s, "player", healerDef, 480);
    const wall = put(s, "player", def("militia"), 500, { atk: 0, hp: 500 });
    wall.stationary = true;
    wall.hp = 100; // far more hurt than the ally
    const ally = put(s, "player", def("militia"), 490, { atk: 0 });
    ally.hp = ally.maxHp - 10;
    step(s, []);
    expect(wall.hp).toBe(100);
    expect(ally.hp).toBeCloseTo(ally.maxHp);
  });

  it("aura: allies in radius get +pct atk, same-unitId auras take the max", () => {
    const auraDef = (pct: number): UnitDef => ({
      ...def("militia"),
      id: "drummer",
      unitClass: "support",
      ability: { kind: "aura", stat: "atk", pct, radius: 50 },
    });
    const s = bare(makeConfig());
    // drummers stand far behind the front so they never attack themselves
    put(s, "player", auraDef(0.2), 470, { range: 1 });
    put(s, "player", auraDef(0.5), 460, { range: 1 });
    put(s, "player", def("spearman"), 500);
    const dummy = put(s, "enemy", def("bandit"), 520, { hp: 10000, atk: 0, speed: 0 });
    step(s, []);
    expect(dummy.maxHp - dummy.hp).toBeCloseTo(def("spearman").stats.atk * 1.5);

    // out of radius: no bonus
    const s2 = bare(makeConfig());
    put(s2, "player", auraDef(0.5), 300, { range: 1, speed: 0 });
    put(s2, "player", def("spearman"), 500);
    const d2 = put(s2, "enemy", def("bandit"), 520, { hp: 10000, atk: 0, speed: 0 });
    step(s2, []);
    expect(d2.maxHp - d2.hp).toBeCloseTo(def("spearman").stats.atk);
  });

  it("aura: speed aura makes allies walk faster", () => {
    const s = bare(makeConfig());
    put(s, "player", {
      ...def("militia"),
      id: "piper",
      ability: { kind: "aura", stat: "speed", pct: 0.5, radius: 50 },
    }, 100, { speed: 0 });
    const walker = put(s, "player", def("militia"), 100);
    step(s, []);
    expect(walker.x - 100).toBeCloseTo((def("militia").stats.speed * 1.5 * TICK_MS) / 1000);
  });

  it("splash: damage also hits other enemies near the target", () => {
    const s = bare(makeConfig());
    put(s, "player", { ...def("militia"), id: "bomber", ability: { kind: "splash", radius: 30 } }, 500);
    const a = put(s, "enemy", def("bandit"), 520, { hp: 1000, atk: 0, speed: 0 });
    const b = put(s, "enemy", def("bandit"), 545, { hp: 1000, atk: 0, speed: 0 });
    const c = put(s, "enemy", def("bandit"), 600, { hp: 1000, atk: 0, speed: 0 });
    step(s, []);
    const atk = def("militia").stats.atk;
    expect(a.maxHp - a.hp).toBeCloseTo(atk);
    expect(b.maxHp - b.hp).toBeCloseTo(atk);
    expect(c.hp).toBe(c.maxHp);
  });

  it("charge: first hit after spawn deals +bonusPct, later hits do not", () => {
    const s = bare(makeConfig());
    const rider = put(s, "player", {
      ...def("ironHorse"),
      ability: { kind: "charge", bonusPct: 1 },
    }, 500);
    const dummy = put(s, "enemy", def("bandit"), 520, { hp: 10000, atk: 0, speed: 0 });
    step(s, []);
    const atk = def("ironHorse").stats.atk;
    expect(dummy.maxHp - dummy.hp).toBeCloseTo(atk * 2);
    expect(rider.chargeReady).toBe(false);
    // 1.5 intervals later exactly one more (plain) hit has landed
    run(s, secs((def("ironHorse").stats.atkIntervalMs * 1.5) / 1000));
    expect(dummy.maxHp - dummy.hp).toBeCloseTo(atk * 3);
  });
});
