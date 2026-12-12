import { describe, expect, it } from "vitest";
import { BASE_HP, DIFFICULTY, LEVEL, ROUND_PAUSE_MS, TICK_MS } from "../balance";
import { enemyLevelMultiplier } from "../stats";
import { makeConfig, testContent } from "../testFixtures";
import type { Difficulty, StageDef } from "../types";
import { pickEnemy } from "./enemyAi";
import { step } from "./step";
import { createBattle, enemyStats, type BattleEvent, type BattleState } from "./state";

const stage1 = testContent.stages[0] as StageDef;

/** createBattle without the hero; the player base is made unbreakable so runs never end early. */
function arena(cfg: ReturnType<typeof makeConfig>): BattleState {
  const s = createBattle(cfg);
  s.units = [];
  s.hero.combatantId = null;
  s.hero.respawnMs = Infinity;
  s.bases.player.hp = 1e9;
  s.bases.player.maxHp = 1e9;
  return s;
}

function run(s: BattleState, ms: number): BattleEvent[] {
  const all: BattleEvent[] = [];
  const n = Math.ceil(ms / TICK_MS);
  for (let i = 0; i < n; i++) {
    step(s, []);
    all.push(...s.events);
  }
  return all;
}

const enemySpawns = (events: BattleEvent[]): string[] =>
  events.flatMap((e) => (e.type === "spawned" && e.side === "enemy" ? [e.unitId] : []));

describe("enemy ai", () => {
  it("same seed same spawn sequence", () => {
    const seq = (): string[] => enemySpawns(run(arena(makeConfig({ seed: 7 })), 60000)).slice(0, 5);
    const a = seq();
    expect(a).toHaveLength(5);
    expect(seq()).toEqual(a);
  });

  it("pickEnemy only returns pool members", () => {
    const s = arena(makeConfig());
    for (let i = 0; i < 20; i++) expect(stage1.enemyPool).toContain(pickEnemy(s).id);
  });

  it("hard spawns a little faster; easy and normal spawn alike (the level carries difficulty, ADR-0012)", () => {
    const count = (d: Difficulty): number =>
      enemySpawns(run(arena(makeConfig({ difficulty: d })), 60000)).length;
    const easy = count("easy");
    const normal = count("normal");
    const hard = count("hard");
    expect(hard).toBeGreaterThan(normal);
    expect(normal).toBe(easy);
  });

  it("emits roundStarted for round 1 on the first step", () => {
    const s = arena(makeConfig());
    step(s, []);
    expect(s.events).toContainEqual({ type: "roundStarted", round: 1 });
    step(s, []);
    expect(s.events.filter((e) => e.type === "roundStarted")).toHaveLength(0);
  });

  it("round advances after quota with pause", () => {
    const s = arena(makeConfig());
    const events: BattleEvent[] = [];
    let sawPause = false;
    let pauseSpawns = 0;
    for (let i = 0; i < 60 * 60 && s.round === 1; i++) {
      step(s, []);
      events.push(...s.events);
      if (s.phase === "roundPause") {
        sawPause = true;
        pauseSpawns += enemySpawns(s.events).length;
      }
    }
    expect(sawPause).toBe(true);
    expect(pauseSpawns).toBe(0);
    expect(s.round).toBe(2);
    expect(s.phase).toBe("fighting");
    expect(events.filter((e) => e.type === "roundStarted")).toEqual([
      { type: "roundStarted", round: 1 },
      { type: "roundStarted", round: 2 },
    ]);
    expect(s.ai.spentThisRound).toBeLessThan(s.ai.quota);
  });

  it("pause lasts ROUND_PAUSE_MS and keeps units on the field", () => {
    const s = arena(makeConfig());
    while (s.phase !== "roundPause") step(s, []);
    const t0 = s.nowMs;
    const ids = s.units.map((u) => u.id);
    expect(ids.length).toBeGreaterThan(0);
    step(s, []);
    // combat keeps running: units are still moving during the pause
    const first = s.units[0]!;
    const x0 = first.x;
    step(s, []);
    expect(first.x).not.toBe(x0);
    while (s.phase === "roundPause") step(s, []);
    // nowMs sums 1000/60 steps, so the difference carries float error in the last digits
    const EPS = 1e-6;
    expect(s.nowMs - t0).toBeGreaterThanOrEqual(ROUND_PAUSE_MS - TICK_MS - EPS);
    expect(s.nowMs - t0).toBeLessThanOrEqual(ROUND_PAUSE_MS + TICK_MS + EPS);
  });

  it("final round drops barrier and spawns elite", () => {
    const s = arena(makeConfig());
    const events = run(s, 40000);
    expect(s.round).toBe(2);
    expect(s.barrierUp).toBe(false);
    expect(events.filter((e) => e.type === "barrierDown")).toHaveLength(1);
    expect(enemySpawns(events)).toContain("anElite");
    // the AI keeps spawning after the elite
    const later = enemySpawns(run(s, 30000));
    expect(later.length).toBeGreaterThan(0);
  });

  it("elite costs no energy", () => {
    const stage: StageDef = { ...stage1, rounds: [1, 1] };
    const s = arena(makeConfig({ stage }));
    s.energy.enemy.regenPerSec = 0; // nothing can be bought
    step(s, []);
    expect(s.units.filter((u) => u.side === "enemy").map((u) => u.unitId)).toEqual(["anElite"]);
    expect(s.energy.enemy.value).toBe(0);
    expect(s.ai.spentThisRound).toBe(0);
  });

  it("boss stage spawns bossId on final round", () => {
    const stage: StageDef = { ...stage1, boss: true, bossId: "anBoss" };
    const s = arena(makeConfig({ stage }));
    const events = run(s, 40000);
    const spawns = enemySpawns(events);
    expect(spawns).toContain("anBoss");
    expect(spawns).not.toContain("anElite");
  });

  it("single-round stage is a final round from the first step", () => {
    const stage: StageDef = { ...stage1, rounds: [1, 1] };
    const s = arena(makeConfig({ stage }));
    step(s, []);
    expect(s.roundsTotal).toBe(1);
    expect(s.barrierUp).toBe(false);
    expect(s.events).toContainEqual({ type: "roundStarted", round: 1 });
    expect(s.events).toContainEqual({ type: "barrierDown" });
    expect(s.units.some((u) => u.unitId === "anElite")).toBe(true);
  });

  it("enemies at enemy level 6 have hp and atk x the level 6 multiplier, and carry that level", () => {
    const stage: StageDef = { ...stage1, enemyLevel: 6 };
    const s = arena(makeConfig({ stage }));
    run(s, 20000);
    const bandit = s.units.find((u) => u.side === "enemy" && u.unitId === "bandit");
    const wolf = s.units.find((u) => u.side === "enemy" && u.unitId === "wolfRider");
    const e = (bandit ?? wolf)!;
    const base = testContent.units[e.unitId]!.stats;
    expect(e.maxHp).toBeCloseTo(base.hp * (1 + 5 * LEVEL.statPctPerLevel));
    expect(e.stats.atk).toBeCloseTo(base.atk * (1 + 5 * LEVEL.statPctPerLevel));
    expect(e.level).toBe(6);
  });

  it("enemy base hp is BASE_HP x the enemy level's hpAtk", () => {
    const stage: StageDef = { ...stage1, enemyLevel: 4 };
    const s = createBattle(makeConfig({ stage }));
    expect(s.bases.enemy.maxHp).toBeCloseTo(BASE_HP * enemyLevelMultiplier(4).hpAtk);
    expect(s.bases.enemy.maxHp).toBeCloseTo(BASE_HP * (1 + 3 * LEVEL.statPctPerLevel));
  });

  it("difficulty shifts the enemy level: Easy -2, Hard +2, never below 1 (ADR-0012)", () => {
    const stage: StageDef = { ...stage1, enemyLevel: 5 };
    const at = (difficulty: Difficulty): number => createBattle(makeConfig({ stage, difficulty })).enemyLevel;
    expect(DIFFICULTY.easy.enemyLevelOffset).toBe(-2);
    expect(DIFFICULTY.hard.enemyLevelOffset).toBe(2);
    expect(at("easy")).toBe(3);
    expect(at("normal")).toBe(5);
    expect(at("hard")).toBe(7);
    expect(createBattle(makeConfig({ stage: { ...stage1, enemyLevel: 2 }, difficulty: "easy" })).enemyLevel).toBe(1);
    // no enemyLevel: level 1
    expect(createBattle(makeConfig()).enemyLevel).toBe(1);
  });
});

describe("enemyStats", () => {
  it("scales hp, atk, speed and size by the enemy level multipliers", () => {
    const m = enemyLevelMultiplier(6);
    const def = testContent.units.bandit!;
    const st = enemyStats(def, 6);
    expect(st.hp).toBeCloseTo(def.stats.hp * m.hpAtk);
    expect(st.atk).toBeCloseTo(def.stats.atk * m.hpAtk);
    expect(st.speed).toBeCloseTo(def.stats.speed * m.speed);
    expect(st.size).toBeCloseTo(def.stats.size * m.size);
    expect(st.range).toBe(def.stats.range);
    expect(st.atkIntervalMs).toBe(def.stats.atkIntervalMs);
    expect(m.speed).toBeCloseTo(1.1);
    expect(m.size).toBeCloseTo(1.15);
  });
});
