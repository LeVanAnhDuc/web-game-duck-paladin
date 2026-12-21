import { describe, expect, it } from "vitest";
import { botCommands } from "../../sim/bot";
import { expectedProfileAt } from "../../sim/expectedProfile";
import { TICK_MS } from "../balance";
import { stageAt, stageOrder } from "../campaign";
import { makeConfig, testContent } from "../testFixtures";
import frozenContent from "./fixtures/content-cf4ea03.json";
import type { ContentIndex, SkillDef, StageDef, UnitDef } from "../types";
import { hitDamage } from "./combat";
import { buildBattleConfig } from "./config";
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
function setup(slots: [SkillDef, SkillDef?], plus = 0): BattleState {
  const base = makeConfig();
  const s = createBattle(
    makeConfig({
      skills: {
        signature: base.skills.signature,
        slots: [{ def: slots[0], plus }, slots[1] ? { def: slots[1], plus } : null, null],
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

/** Casts a slot again at once: cooldown cleared, skill energy refilled. */
function recast(s: BattleState, slot: 0 | 1, id: string): void {
  s.cooldowns.skills[id] = 0;
  s.energy.skill.value = s.energy.skill.max;
  expect(castSkill(s, slot)).toBe(true);
}

const ticks = (s: BattleState, ms: number): void => {
  for (let t = 0; t < ms; t += TICK_MS) step(s, []);
};

/** A foe with atk 100 and 1000 hp (stats overridable). */
const enemyAt = (s: BattleState, x: number, id = "bandit", over: Partial<UnitDef["stats"]> = {}): Combatant =>
  addCombatant(s, "enemy", unit(id), { ...unit(id).stats, hp: 1000, atk: 100, ...over }, x);
const allyAt = (s: BattleState, x: number): Combatant =>
  addCombatant(s, "player", unit("militia"), { ...unit("militia").stats, hp: 5000 }, x);

// hero at 100: the area is [100, 300]
const weaken = (pct = 0.3, durationMs = 5000, id = "weak"): SkillDef =>
  skill(id, { kind: "weaken", pct, radius: 100, offset: 100, durationMs });

describe("weaken (FR-68, design §4.1)", () => {
  it("weaken lowers a foe's hit by pct and restores it exactly at expiry", () => {
    const s = setup([weaken()]);
    const foe = enemyAt(s, 150);
    const out = enemyAt(s, 400);
    const ally = allyAt(s, 150);
    expect(hitDamage(s, foe)).toBe(100);
    castSkill(s, 0);
    expect(foe.weakenPct).toBe(0.3);
    expect(foe.weakenMs).toBe(5000);
    expect(hitDamage(s, foe)).toBe(70);
    expect(out.weakenMs).toBe(0);
    expect(ally.weakenMs).toBe(0);
    ticks(s, 5000 + TICK_MS);
    expect(foe.weakenMs).toBe(0);
    expect(foe.weakenPct).toBe(0);
    expect(hitDamage(s, foe)).toBe(100);
  });

  it("a weaker or shorter recast keeps the stronger pct and the longer time", () => {
    const s = setup([weaken(0.3, 5000), weaken(0.1, 1000, "weak2")]);
    const foe = enemyAt(s, 150);
    castSkill(s, 0);
    recast(s, 1, "weak2");
    expect(foe.weakenPct).toBe(0.3);
    expect(foe.weakenMs).toBe(5000);
    ticks(s, 1000);
    expect(foe.weakenPct).toBe(0.3);
    expect(foe.weakenMs).toBeGreaterThan(0);
    // a stronger recast raises the pct; once expired, a weaker one replaces it
    const s2 = setup([weaken(0.1, 1000), weaken(0.3, 500, "weak2")]);
    const f2 = enemyAt(s2, 150);
    castSkill(s2, 0);
    recast(s2, 1, "weak2");
    expect(f2.weakenPct).toBe(0.3);
    expect(f2.weakenMs).toBe(1000);
    ticks(s2, 1000 + TICK_MS);
    expect(f2.weakenPct).toBe(0);
  });

  it("a weakened foe lands (1 − pct) on a unit and on the base", () => {
    const onAlly = (w: boolean): number => {
      const s = setup([weaken()]);
      const foe = enemyAt(s, 150);
      const ally = allyAt(s, 150);
      ally.stats = { ...ally.stats, atk: 0 };
      if (w) castSkill(s, 0);
      foe.atkTimerMs = 0;
      step(s, []);
      return 5000 - ally.hp;
    };
    expect(onAlly(false)).toBeGreaterThan(0);
    expect(onAlly(true)).toBeCloseTo(onAlly(false) * 0.7, 9);

    const onBase = (w: boolean): number => {
      const s = setup([skill("w", { kind: "weaken", pct: 0.3, radius: 100, offset: -90, durationMs: 5000 })]);
      const foe = enemyAt(s, 10);
      if (w) castSkill(s, 0);
      expect(foe.weakenMs > 0).toBe(w);
      const hp0 = s.bases.player.hp;
      foe.atkTimerMs = 0;
      step(s, []);
      return hp0 - s.bases.player.hp;
    };
    expect(onBase(false)).toBe(100);
    expect(onBase(true)).toBe(70);
  });

  it("a weakened foe takes the same damage as before", () => {
    const taken = (w: boolean): number => {
      const s = setup([weaken(), skill("blow", { kind: "damage", amount: 50, radius: 100, offset: 100 })]);
      const foe = enemyAt(s, 150);
      if (w) castSkill(s, 0);
      castSkill(s, 1);
      return 1000 - foe.hp;
    };
    expect(taken(false)).toBe(50);
    expect(taken(true)).toBe(50);
  });
});

describe("skill stun (FR-68, design §4.2)", () => {
  const blow = (ms: number, amount = 10): SkillDef =>
    skill("blow", { kind: "damage", amount, radius: 100, offset: 100, stun: { ms } });

  it("skill stun stops a foe's attack for ms; a boss for ms/2; only enemy-side units", () => {
    const s = setup([blow(2000)]);
    const foe = enemyAt(s, 150);
    const boss = enemyAt(s, 200, "anBoss");
    const ally = allyAt(s, 150);
    castSkill(s, 0);
    expect(foe.stunMs).toBe(2000);
    expect(boss.stunMs).toBe(1000);
    expect(ally.stunMs).toBe(0);

    // the stunned foe neither walks nor hits while the stun runs (the boss leaves the field)
    boss.hp = 0;
    ally.stats = { ...ally.stats, atk: 0 };
    foe.atkTimerMs = 0;
    const x0 = foe.x;
    const hp0 = ally.hp;
    ticks(s, 2000 - 2 * TICK_MS);
    expect(foe.x).toBe(x0);
    expect(ally.hp).toBe(hp0);
    ticks(s, 3 * TICK_MS);
    expect(foe.stunMs).toBe(0);
    expect(ally.hp).toBeLessThan(hp0);

    // the hero and walls are player-side: the side filter keeps every player unit out of the
    // blow, so a stun can only ever land on enemy-side units
    const s2 = setup([
      blow(2000),
      skill("wall", { kind: "wall", hp: 500, damage: 0, radius: 0, durationMs: 5000 }),
    ]);
    s2.hero.x = 150;
    castSkill(s2, 1);
    s2.hero.x = 100;
    const hero = addCombatant(s2, "player", unit("militia"), { ...unit("militia").stats }, 150);
    hero.isHero = true;
    allyAt(s2, 200);
    enemyAt(s2, 250);
    castSkill(s2, 0);
    const inArea = s2.units.filter((u) => Math.abs(u.x - 200) <= 100);
    expect(inArea.some((u) => u.stationary)).toBe(true);
    for (const u of inArea) expect(u.stunMs > 0, `${u.side} ${u.unitId}`).toBe(u.side === "enemy");
  });

  it("a skill stun announces one stun event from the hero listing every stunned foe", () => {
    const s = setup([blow(1000)]);
    const a = enemyAt(s, 150);
    const b = enemyAt(s, 250, "anBoss");
    enemyAt(s, 400);
    allyAt(s, 150);
    castSkill(s, 0);
    const stuns = s.events.filter((e) => e.type === "unitSkill" && e.skill === "stun");
    expect(stuns).toEqual([{ type: "unitSkill", skill: "stun", id: -1, targets: [a.id, b.id] }]);
    // no foe stunned, no event
    const s2 = setup([skill("plain", { kind: "damage", amount: 10, radius: 100, offset: 100 })]);
    enemyAt(s2, 150);
    castSkill(s2, 0);
    expect(s2.events.some((e) => e.type === "unitSkill")).toBe(false);
  });

  it("a longer running stun is kept; a foe killed by the blow is not stunned", () => {
    const s = setup([blow(500, 2000)]);
    const tough = enemyAt(s, 150, "bandit", { hp: 10000 });
    tough.stunMs = 1500;
    const frail = enemyAt(s, 160, "bandit", { hp: 1 });
    frail.hp = 1;
    castSkill(s, 0);
    expect(tough.stunMs).toBe(1500);
    expect(frail.hp).toBeLessThanOrEqual(0);
    expect(frail.stunMs).toBe(0);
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

/** The fields a chapter 1–5 battle is decided by; the new weaken fields are left out on purpose. */
function snapshot(s: BattleState): string {
  const units = s.units.map((u) =>
    [u.id, u.unitId, u.x, u.hp, u.maxHp, u.shield, u.atkTimerMs, u.stunMs, u.slowPct, u.slowMs].join(","),
  );
  return [s.nowMs, s.phase, s.round, s.bases.player.hp, s.bases.enemy.hp, s.energy.skill.value, ...units].join("|");
}

/**
 * All content as of cf4ea03 (before weaken and skill stun, before ADR-0017): a JSON dump of the
 * content index. The hash below then depends on combat code, the expected profile and the bot,
 * never on later balance edits to stages, pools or enemy stats.
 */
const content = frozenContent as unknown as ContentIndex;

/** Plays c5s5 at Normal with the bot, hashing the state after every tick. */
function battleHash(heroId: string, seed: number): { hash: number; ticks: number; phase: string } {
  const order = stageOrder(content, "c5s5");
  const stage = stageAt(content, order) as StageDef;
  const byChapter = { [stage.chapter]: heroId };
  const p = expectedProfileAt(content, order, undefined, seed, byChapter);
  const s = createBattle(buildBattleConfig(p, content, stage, "normal", heroId, seed));
  let h = 0x811c9dc5;
  let ticks = 0;
  while (s.nowMs < 600000 && s.phase !== "won" && s.phase !== "lost") {
    step(s, botCommands(s, { saveForStar: true }));
    h = fnv(h, snapshot(s));
    ticks++;
  }
  return { hash: h, ticks, phase: s.phase };
}

describe("chapters 1–5 are untouched by weaken and skill stun", () => {
  it("chapters 1–5 skills are tick-identical (c5s5, fixed seeds)", () => {
    const got = [battleHash("quangtrung", 1), battleHash("ngoquyen", 2)];
    // Recorded on cf4ea03 against the frozen content above. If this drifts, combat code, the
    // expected profile or the bot changed chapters 1-5 behaviour: prove it is intended before
    // re-recording. Do not re-record for a balance edit: the content here is frozen.
    expect(got, "chapters 1–5 battle drifted; re-record only after proving the change is not in c1–5 combat").toEqual([
      { hash: 965133363, ticks: 7707, phase: "won" },
      { hash: 2881578411, ticks: 12028, phase: "lost" },
    ]);
  });
});
