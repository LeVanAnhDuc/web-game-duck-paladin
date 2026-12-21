import { describe, expect, it } from "vitest";
import { content } from "../../content";
import { botCommands } from "../../sim/bot";
import { expectedProfileAt } from "../../sim/expectedProfile";
import { enemyRoster } from "../../ui/unitInfo";
import { TICK_MS } from "../balance";
import { stageAt, stageOrder } from "../campaign";
import { enemyLevelFor } from "../stats";
import { makeConfig } from "../testFixtures";
import type { ContentIndex, Difficulty, StageDef, UnitDef } from "../types";
import { buildBattleConfig } from "./config";
import frozenContent from "./fixtures/content-a2b24b1.json";
import { createBattle, enemyStats, type BattleState, type Combatant } from "./state";
import { step } from "./step";

const DIFFICULTIES: Difficulty[] = ["easy", "normal", "hard"];
const c6s10 = content.stages.find((s) => s.id === "c6s10") as StageDef;
const def = content.units[c6s10.enemyPool[0] as string] as UnitDef;
const powered: StageDef = { ...c6s10, enemyPower: 1.2 };

/** A battle on `stage` against the real content, stepped until its first foe is on the field. */
function firstFoe(stage: StageDef, difficulty: Difficulty): { s: BattleState; foe: Combatant } {
  const s = createBattle(makeConfig({ content, stage, difficulty }));
  for (let t = 0; t < 60000; t += TICK_MS) {
    const foe = s.units.find((u) => u.side === "enemy");
    if (foe) return { s, foe };
    step(s, []);
  }
  throw new Error("no foe spawned within 60 s");
}

describe("enemy power past the level cap (FR-72, ADR-0018)", () => {
  it("enemyStats multiplies hp and atk by power and leaves speed and size", () => {
    const plain = enemyStats(def, 30);
    const strong = enemyStats(def, 30, 1.1);
    expect(strong.hp).toBeCloseTo(plain.hp * 1.1, 9);
    expect(strong.atk).toBeCloseTo(plain.atk * 1.1, 9);
    expect(strong.speed).toBe(plain.speed);
    expect(strong.size).toBe(plain.size);
    expect(strong.atkIntervalMs).toBe(plain.atkIntervalMs);
    expect(strong.range).toBe(plain.range);
  });

  it("power 1 is exact", () => {
    expect(enemyStats(def, 30, 1)).toEqual(enemyStats(def, 30));
  });

  it("a stage with enemyPower spawns stronger foes and a stronger base at every difficulty", () => {
    for (const d of DIFFICULTIES) {
      const plain = firstFoe(c6s10, d);
      const strong = firstFoe(powered, d);
      expect(strong.s.enemyPower, d).toBe(1.2);
      expect(plain.s.enemyPower, d).toBe(1);
      expect(strong.foe.unitId, d).toBe(plain.foe.unitId);
      expect(strong.foe.maxHp, d).toBeCloseTo(plain.foe.maxHp * 1.2, 6);
      expect(strong.s.bases.enemy.maxHp, d).toBeCloseTo(plain.s.bases.enemy.maxHp * 1.2, 6);
    }
  });

  it("the Enemy step roster shows the battle's numbers", () => {
    const roster = enemyRoster(content, powered, "hard");
    expect(roster.length).toBeGreaterThan(0);
    for (const e of roster) expect(e.stats).toEqual(enemyStats(e.def, enemyLevelFor(powered, "hard"), 1.2));
  });

  it("chapter 1-6 stages carry no enemyPower", () => {
    for (const s of content.stages.filter((st) => st.chapter <= 6)) expect(s.enemyPower, s.id).toBeUndefined();
  });
});

/** FNV-1a over a string, folded into a running 32-bit hash. */
function fnv(h: number, str: string): number {
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The fields a chapter 1–6 battle is decided by; fields added for chapter 7 are left out on purpose. */
function snapshot(s: BattleState): string {
  const units = s.units.map((u) =>
    [u.id, u.unitId, u.x, u.hp, u.maxHp, u.shield, u.atkTimerMs, u.stunMs, u.slowPct, u.slowMs, u.weakenPct, u.weakenMs].join(","),
  );
  return [s.nowMs, s.phase, s.round, s.bases.player.hp, s.bases.enemy.hp, s.energy.skill.value, ...units].join("|");
}

/**
 * All content as of a2b24b1 (chapter 6 shipped, before chapter 7): a JSON dump of the content
 * index. The hash below then depends on combat code, the expected profile and the bot, never on
 * later balance edits.
 */
const frozen = frozenContent as unknown as ContentIndex;

/** Plays c6s5 at Normal with the bot, hashing the state after every tick. */
function battleHash(heroId: string, seed: number): { hash: number; ticks: number; phase: string } {
  const order = stageOrder(frozen, "c6s5");
  const stage = stageAt(frozen, order) as StageDef;
  const p = expectedProfileAt(frozen, order, undefined, seed, { [stage.chapter]: heroId });
  const s = createBattle(buildBattleConfig(p, frozen, stage, "normal", heroId, seed));
  let h = 0x811c9dc5;
  let ticks = 0;
  while (s.nowMs < 600000 && s.phase !== "won" && s.phase !== "lost") {
    step(s, botCommands(s, { saveForStar: true }));
    h = fnv(h, snapshot(s));
    ticks++;
  }
  return { hash: h, ticks, phase: s.phase };
}

describe("chapters 1–6 are untouched by chapter 7", () => {
  it("chapters 1–6 are tick-identical (c6s5, fixed seeds)", () => {
    const got = [battleHash("lythuongkiet", 1), battleHash("quangtrung", 2)];
    // Recorded on a2b24b1 against the frozen content above. If this drifts, combat code, the
    // expected profile or the bot changed chapters 1-6 behaviour: prove it is intended before
    // re-recording. Do not re-record for a balance edit: the content here is frozen.
    expect(got, "chapters 1–6 battle drifted; re-record only after proving the change is not in c1–6 combat").toEqual([
      { hash: 32698907, ticks: 7818, phase: "won" },
      { hash: 3847914863, ticks: 8081, phase: "won" },
    ]);
  });
});
