import { describe, expect, it } from "vitest";
import { ROLES, TICK_MS } from "../balance";
import { makeConfig, testContent } from "../testFixtures";
import type { CombatStats, LevelSkillEffect, UnitDef } from "../types";
import { damageReduction, dealDamage } from "./combat";
import { step } from "./step";
import { addCombatant, createBattle, type BattleEvent, type BattleState, type Combatant } from "./state";

/** createBattle without hero or AI; bases far apart so nothing reaches them. */
function bare(): BattleState {
  const s = createBattle(makeConfig());
  s.units = [];
  s.hero.combatantId = null;
  s.hero.respawnMs = Infinity;
  s.ai.enabled = false;
  s.bases.enemy.x = 5000;
  return s;
}

const base = testContent.units.militia as UnitDef;
const foeDef = testContent.units.bandit as UnitDef;

function unit(over: Partial<UnitDef>, stats: Partial<CombatStats> = {}): UnitDef {
  return { ...base, ...over, stats: { ...base.stats, ...stats, ...(over.stats ?? {}) } };
}

const skilled = (effect: LevelSkillEffect, over: Partial<UnitDef> = {}, stats: Partial<CombatStats> = {}): UnitDef =>
  unit({ ...over, levelSkill: { id: "x", effect } }, stats);

function put(s: BattleState, side: "player" | "enemy", d: UnitDef, x: number, level = 1, stats: Partial<CombatStats> = {}): Combatant {
  return addCombatant(s, side, d, { ...d.stats, ...stats }, x, level);
}

function run(s: BattleState, n: number): BattleEvent[] {
  const all: BattleEvent[] = [];
  for (let i = 0; i < n; i++) {
    step(s, []);
    all.push(...s.events);
  }
  return all;
}
const secs = (sec: number): number => Math.ceil((sec * 1000) / TICK_MS);
const still = { speed: 0 };

describe("supports hold behind the front line", () => {
  it("a healer stops ROLES.supportHoldOffset behind the frontmost melee unit", () => {
    const s = bare();
    const front = put(s, "player", unit({ id: "front" }), 400, 1, still);
    const healer = put(s, "player", unit({ id: "healer", role: "healer", ability: { kind: "heal", amount: 5, radius: 100 } }, { atk: 0, speed: 200 }), 0);
    run(s, secs(5));
    expect(healer.x).toBeCloseTo(front.x - ROLES.supportHoldOffset);
  });

  it("a drummer does not overtake its front line either, and follows it as it advances", () => {
    const s = bare();
    const front = put(s, "player", unit({ id: "front" }, { speed: 30 }), 200);
    const drum = put(s, "player", unit({ id: "drum", role: "drummer" }, { speed: 200 }), 0);
    run(s, secs(4));
    expect(drum.x).toBeLessThanOrEqual(front.x - ROLES.supportHoldOffset + 1e-6);
    expect(drum.x).toBeGreaterThan(200);
  });

  it("an archer is not a front line: a support with only archers ahead waits near its gate", () => {
    const s = bare();
    put(s, "player", unit({ id: "archer", role: "ranged" }, { speed: 0 }), 500);
    const healer = put(s, "player", unit({ id: "healer", role: "healer" }, { atk: 0, speed: 200 }), 0);
    run(s, secs(3));
    expect(healer.x).toBeCloseTo(s.bases.player.x + ROLES.supportHomeOffset);
  });

  it("enemy supports hold behind the enemy front line too", () => {
    const s = bare();
    const front = put(s, "enemy", { ...foeDef, id: "efront" }, 3000, 1, still);
    const drum = put(s, "enemy", { ...foeDef, id: "edrum", role: "drummer" }, 4900, 1, { speed: 300 });
    run(s, secs(8));
    expect(drum.x).toBeCloseTo(front.x + ROLES.supportHoldOffset);
  });
});

describe("ranges: units stop at their own range", () => {
  it("a reach unit stops 70 away and strikes from there", () => {
    const s = bare();
    const spear = put(s, "player", unit({ id: "spear", role: "reach" }, { range: 70, speed: 100 }), 0);
    const foe = put(s, "enemy", foeDef, 300, 1, { speed: 0, atk: 0, hp: 1e6 });
    run(s, secs(5));
    expect(foe.x - spear.x).toBeLessThanOrEqual(70);
    expect(foe.x - spear.x).toBeGreaterThan(65);
    expect(foe.hp).toBeLessThan(1e6);
  });
});

describe("guard (khiên mây)", () => {
  const guard = unit({ id: "guard", role: "guard", defense: 0.2, block: 0.3 }, { atk: 0 });

  it("raises its shield while a foe is in range and never strikes", () => {
    const s = bare();
    const g = put(s, "player", guard, 100, 1, still);
    const foe = put(s, "enemy", foeDef, 120, 1, { speed: 0, atk: 0 });
    run(s, 2);
    expect(g.blocking).toBe(true);
    run(s, secs(3));
    expect(foe.hp).toBe(foe.maxHp);
  });

  it("takes defense + block less damage while blocking, only defense otherwise", () => {
    const s = bare();
    const g = put(s, "player", guard, 100, 1, still);
    expect(damageReduction(g)).toBeCloseTo(0.2);
    g.blocking = true;
    expect(damageReduction(g)).toBeCloseTo(0.5);
    const hp = g.hp;
    expect(dealDamage(g, 100)).toBeCloseTo(50);
    expect(g.hp).toBeCloseTo(hp - 50);
  });

  it("caps every damage reduction at ROLES.defenseCap", () => {
    const s = bare();
    const g = put(s, "player", unit({ id: "g", defense: 0.6, block: 0.6 }), 0);
    g.blocking = true;
    expect(damageReduction(g)).toBe(ROLES.defenseCap);
  });
});

describe("healer", () => {
  const healer = unit({ id: "healer", role: "healer", ability: { kind: "heal", amount: 10, radius: 170 } }, { atk: 0, range: 170 });

  it("heals the ally with the lowest share of hp in range, scaled by its level", () => {
    const s = bare();
    const h = put(s, "player", healer, 100, 11, still);
    const a = put(s, "player", unit({ id: "a" }), 200, 1, { ...still, hp: 1000 });
    const b = put(s, "player", unit({ id: "b" }), 200, 1, { ...still, hp: 100 });
    a.hp = 600; // 60%, 400 missing
    b.hp = 50; // 50%, 50 missing
    run(s, 1);
    expect(b.hp).toBeCloseTo(50 + 10 * 1.6);
    expect(a.hp).toBe(600);
    expect(h.hp).toBe(h.maxHp);
  });

  it("thuốc quý: from level 8 a heal every 6 s is doubled and announced", () => {
    const s = bare();
    const d = { ...healer, levelSkill: { id: "thuoc_quy", effect: { kind: "surge", everyMs: [6000, 4000], mul: 2 } as const } };
    put(s, "player", d, 100, 8, still);
    const a = put(s, "player", unit({ id: "a" }), 150, 1, { ...still, hp: 10000 });
    a.hp = 1;
    const events = run(s, secs(6) + 2);
    const surges = events.filter((e) => e.type === "unitSkill" && e.skill === "surge");
    expect(surges).toHaveLength(1);
    // 7 heals in ~6 s (one at t=0, then every 1 s), one of them doubled
    const per = 10 * (1 + 7 * 0.06);
    expect(a.hp).toBeCloseTo(1 + 7 * per + per, 0);
  });
});

describe("drummer aura: +atk and +def growing with level, tempo from level 8", () => {
  const drum = (level: number) => ({
    def: unit({ id: "drum", role: "drummer", ability: { kind: "aura", stat: "atk", pct: 0.1, defPct: 0.05, perLevel: 0.01, radius: 150 }, levelSkill: { id: "trong_don", effect: { kind: "tempo", pct: [0.1, 0.15] } } }, { atk: 0 }),
    level,
  });

  it("allies in radius take less damage, more at a higher drummer level", () => {
    const s = bare();
    const d = drum(11);
    put(s, "player", d.def, 100, d.level, still);
    const a = put(s, "player", unit({ id: "a" }), 150, 1, still);
    run(s, 1);
    expect(a.auraDef).toBeCloseTo(0.05 + 0.1);
    expect(damageReduction(a)).toBeCloseTo(0.15);
  });

  it("from level 8 allies attack faster", () => {
    const hits = (level: number): number => {
      const s = bare();
      const d = drum(level);
      put(s, "player", d.def, 100, d.level, still);
      put(s, "player", unit({ id: "a" }), 150, 1, still);
      put(s, "enemy", foeDef, 170, 1, { speed: 0, atk: 0, hp: 1e9 });
      const ev = run(s, secs(10));
      const foe = s.units.find((u) => u.side === "enemy")!;
      void ev;
      return foe.maxHp - foe.hp;
    };
    const slow = hits(7);
    const fast = hits(8);
    // atk 10 × (1 + aura) per hit; 10% faster: about 1 more hit in 10 s
    expect(fast).toBeGreaterThan(slow);
  });
});

describe("level skills in battle", () => {
  it("khiên chông reflects a share of melee damage to the attacker, not of ranged damage", () => {
    const s = bare();
    const g = put(s, "player", skilled({ kind: "reflect", pct: [0.2, 0.35] }, { id: "g" }, { ...still, atk: 0, hp: 1e6 }), 100, 8);
    const melee = put(s, "enemy", foeDef, 120, 1, { speed: 0, atk: 10, hp: 1000 });
    const events = run(s, 1);
    expect(melee.hp).toBeCloseTo(1000 - 10 * 0.2);
    expect(events).toContainEqual({ type: "unitSkill", skill: "reflect", id: g.id, targets: [melee.id] });
    const archer = put(s, "enemy", { ...foeDef, id: "arch" }, 300, 1, { speed: 0, range: 250, atk: 10, hp: 1000 });
    run(s, 1);
    expect(archer.hp).toBe(1000);
  });

  it("locked below level 8: no reflect", () => {
    const s = bare();
    put(s, "player", skilled({ kind: "reflect", pct: [0.2, 0.35] }, { id: "g" }, { ...still, atk: 0, hp: 1e6 }), 100, 7);
    const melee = put(s, "enemy", foeDef, 120, 1, { speed: 0, atk: 10, hp: 1000 });
    run(s, 1);
    expect(melee.hp).toBe(1000);
  });

  it("đâm xuyên also hits 1 foe behind at 60% (2 from level 15)", () => {
    const pierce: LevelSkillEffect = { kind: "pierce", extra: [1, 2], pct: 0.6, depth: 50 };
    const at = (level: number): number[] => {
      const s = bare();
      put(s, "player", skilled(pierce, { id: "spear" }, { ...still, range: 70, atk: 10 }), 100, level);
      const foes = [160, 190, 200].map((x) => put(s, "enemy", foeDef, x, 1, { speed: 0, atk: 0, hp: 1000 }));
      run(s, 1);
      return foes.map((f) => 1000 - f.hp);
    };
    expect(at(7)).toEqual([10, 0, 0]);
    const l8 = at(8);
    expect(l8[0]).toBeCloseTo(10);
    expect(l8[1]).toBeCloseTo(6);
    expect(l8[2]).toBe(0);
    const l15 = at(15);
    expect(l15[1]).toBeCloseTo(6);
    expect(l15[2]).toBeCloseTo(6);
  });

  it("tên chùm: every 5th shot looses one 50% arrow per distinct foe (up to 3)", () => {
    const s = bare();
    const a = put(s, "player", skilled({ kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 }, { id: "arch", unitClass: "archer" }, { ...still, range: 220, atk: 10 }), 100, 8);
    const near = put(s, "enemy", foeDef, 200, 1, { speed: 0, atk: 0, hp: 1e6 });
    const far = put(s, "enemy", foeDef, 250, 1, { speed: 0, atk: 0, hp: 1e6 });
    const events = run(s, secs(4.5));
    // 5 shots: 4 plain hits of 10 on the nearest, then one arrow of 5 on each of the 2 foes
    expect(near.maxHp - near.hp).toBeCloseTo(4 * 10 * 1.5 + 5 * 1.5); // archer counters infantry
    expect(far.maxHp - far.hp).toBeCloseTo(5 * 1.5);
    expect(events.filter((e) => e.type === "unitSkill" && e.skill === "volley")).toHaveLength(1);
    void a;
  });

  it("tên chùm waits with a single foe in range: every shot stays a full one", () => {
    const s = bare();
    put(s, "player", skilled({ kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 }, { id: "arch", unitClass: "archer" }, { ...still, range: 220, atk: 10 }), 100, 8);
    const foe = put(s, "enemy", foeDef, 200, 1, { speed: 0, atk: 0, hp: 1e6 });
    const events = run(s, secs(6.5));
    expect(events.some((e) => e.type === "unitSkill" && e.skill === "volley")).toBe(false);
    expect(foe.maxHp - foe.hp).toBeCloseTo(7 * 10 * 1.5);
    // a second foe arrives: the waiting volley goes off on the next shot
    put(s, "enemy", foeDef, 210, 1, { speed: 0, atk: 0, hp: 1e6 });
    expect(run(s, secs(1)).some((e) => e.type === "unitSkill" && e.skill === "volley")).toBe(true);
  });

  it("đông người: +3% atk per nearby same-kind ally, at most 15%", () => {
    const dmg = (allies: number): number => {
      const s = bare();
      const d = skilled({ kind: "crowd", perAlly: [0.03, 0.04], max: [0.15, 0.2], radius: 90 }, { id: "dan" }, { ...still, atk: 10 });
      put(s, "player", d, 100, 8);
      for (let i = 0; i < allies; i++) put(s, "player", d, 40 + i, 8, { atk: 0 });
      const foe = put(s, "enemy", foeDef, 120, 1, { speed: 0, atk: 0, hp: 1e6 });
      run(s, 1);
      // allies at x 40.. strike nothing (out of range 30 of 120)
      return foe.maxHp - foe.hp;
    };
    expect(dmg(0)).toBeCloseTo(10);
    expect(dmg(2)).toBeCloseTo(10 * 1.06);
    expect(dmg(9)).toBeCloseTo(10 * 1.15);
  });

  it("vó lửa: the charge's first blow knocks the target back", () => {
    const s = bare();
    const horse = put(s, "player", skilled({ kind: "knockback", distance: [40, 70] }, { id: "horse", unitClass: "cavalry", ability: { kind: "charge", bonusPct: 0.5 } }, { ...still, atk: 10 }), 100, 8);
    const foe = put(s, "enemy", foeDef, 120, 1, { speed: 0, atk: 0, hp: 1e6 });
    const events = run(s, 1);
    expect(foe.x).toBeCloseTo(160);
    expect(events).toContainEqual({ type: "unitSkill", skill: "knockback", id: horse.id, targets: [foe.id] });
    // only the first blow
    run(s, secs(3));
    expect(horse.chargeReady).toBe(false);
  });

  it("húc văng: the charge's first blow stuns the target for 1 s; a stunned unit neither moves nor strikes", () => {
    const s = bare();
    put(s, "player", skilled({ kind: "stun", ms: [1000, 1500] }, { id: "ele", unitClass: "cavalry", ability: { kind: "charge", bonusPct: 0.4 } }, { ...still, atk: 10, hp: 1e6, atkIntervalMs: 5000 }), 100, 8);
    const foe = put(s, "enemy", foeDef, 120, 1, { speed: 0, atk: 10, hp: 1e6 });
    // both strike on tick 1 (simultaneous); the stun lands after the foe's first blow
    run(s, 1);
    expect(foe.stunMs).toBeGreaterThan(900);
    const hp = s.units[0]!.hp;
    run(s, secs(0.9));
    expect(s.units[0]!.hp).toBe(hp);
    run(s, secs(0.5));
    expect(s.units[0]!.hp).toBeLessThan(hp);
  });

  it("quét tre: each blow hits the 2 nearest foes in range", () => {
    const s = bare();
    put(s, "player", skilled({ kind: "cleave", targets: [2, 3] }, { id: "bamboo" }, { ...still, range: 70, atk: 10 }), 100, 8);
    const foes = [150, 160, 165].map((x) => put(s, "enemy", foeDef, x, 1, { speed: 0, atk: 0, hp: 1000 }));
    run(s, 1);
    expect(foes.map((f) => 1000 - f.hp)).toEqual([10, 10, 0]);
  });

  it("mình đá: takes 15% less damage", () => {
    const s = bare();
    const st = put(s, "player", skilled({ kind: "stoneskin", pct: [0.15, 0.25] }, { id: "stone" }), 100, 8);
    expect(dealDamage(st, 100)).toBeCloseTo(85);
  });
});

describe("knockback and stun spare walls and the hero", () => {
  const horse = (): UnitDef =>
    skilled({ kind: "knockback", distance: [40, 70] }, { id: "horse", side: "enemy", unitClass: "cavalry", ability: { kind: "charge", bonusPct: 0.5 } }, { ...still, atk: 10 });

  it("a wall is never shoved", () => {
    const s = bare();
    put(s, "enemy", horse(), 140, 8);
    const wall = put(s, "player", unit({ id: "wall" }, { ...still, atk: 0, hp: 1e6 }), 120);
    wall.stationary = true;
    const events = run(s, 1);
    expect(wall.x).toBe(120);
    expect(events.some((e) => e.type === "unitSkill")).toBe(false);
  });

  it("the hero is never shoved or stunned", () => {
    const s = bare();
    const hero = put(s, "player", unit({ id: "hero" }, { ...still, atk: 0, hp: 1e6 }), 120);
    hero.isHero = true;
    put(s, "enemy", horse(), 140, 8);
    put(
      s,
      "enemy",
      skilled({ kind: "stun", ms: [1000, 1500] }, { id: "ele", side: "enemy", unitClass: "cavalry", ability: { kind: "charge", bonusPct: 0.4 } }, { ...still, atk: 10 }),
      145,
      8,
    );
    run(s, 1);
    expect(hero.x).toBe(120);
    expect(hero.stunMs).toBe(0);
  });
});

describe("smooth monster skills (ADR-0012)", () => {
  it("a fractional cleave hits the last foe for its share", () => {
    const s = bare();
    const beast: UnitDef = { ...foeDef, id: "beast", levelSkill: { id: "x", effect: { kind: "cleave", targets: [2, 3] } } };
    addCombatant(s, "enemy", beast, { ...foeDef.stats, speed: 0, atk: 10, range: 70 }, 300, 1, { level: 11.5, smooth: true });
    const foes = [250, 240, 235].map((x) => put(s, "player", unit({ id: "f" }), x, 1, { ...still, atk: 0, hp: 1000 }));
    run(s, 1);
    const dmg = foes.map((f) => 1000 - f.hp);
    expect(dmg[0]).toBeCloseTo(10);
    expect(dmg[1]).toBeCloseTo(10);
    expect(dmg[2]).toBeCloseTo(5);
  });

  it("monster skills resolve at the Normal level of the stage: Hard moves stats, not the skill", () => {
    const def: UnitDef = { ...foeDef, levelSkill: { id: "x", effect: { kind: "cleave", targets: [2, 3] } } };
    const content = { ...testContent, units: { ...testContent.units, bandit: def, wolfRider: { ...testContent.units.wolfRider!, levelSkill: def.levelSkill } } };
    const first = (difficulty: "easy" | "hard"): Combatant => {
      const s = createBattle(makeConfig({ content, difficulty, stage: { ...testContent.stages[0]!, enemyLevel: 9 } }));
      s.bases.player.hp = 1e9;
      for (let i = 0; i < 600 && !s.units.some((u) => u.side === "enemy" && u.unitId !== "anElite"); i++) step(s, []);
      return s.units.find((u) => u.side === "enemy" && u.unitId !== "anElite")!;
    };
    const easy = first("easy");
    const hard = first("hard");
    expect(easy.level).toBe(7);
    expect(hard.level).toBe(11);
    expect(easy.skill).toEqual(hard.skill);
    expect(easy.skill).toMatchObject({ kind: "cleave", targets: expect.closeTo(2 + 1 / 7) });
  });
});

describe("support hold line: home floor, the hero, falling back", () => {
  const healer = (speed = 200): UnitDef => unit({ id: "healer", role: "healer" }, { atk: 0, speed });

  it("never holds nearer its gate than the home spot, even with the front line at the gate", () => {
    const s = bare();
    put(s, "player", unit({ id: "front" }), 20, 1, still);
    const h = put(s, "player", healer(), 0);
    run(s, secs(2));
    expect(h.x).toBeCloseTo(s.bases.player.x + ROLES.supportHomeOffset);
  });

  it("holds behind the hero when the hero is the only front line", () => {
    const s = bare();
    const hero = put(s, "player", unit({ id: "hero" }, still), 500);
    hero.isHero = true;
    const h = put(s, "player", healer(), 0);
    run(s, secs(4));
    expect(h.x).toBeCloseTo(500 - ROLES.supportHoldOffset);
  });

  it("walks back at its own pace when the front line falls back", () => {
    const s = bare();
    const front = put(s, "player", unit({ id: "front" }, still), 500);
    const h = put(s, "player", healer(60), 0);
    run(s, secs(12));
    expect(h.x).toBeCloseTo(460);
    front.x = 300;
    run(s, 1);
    // one tick of its own speed, not a jump
    expect(460 - h.x).toBeCloseTo((60 * TICK_MS) / 1000);
    run(s, secs(4));
    expect(h.x).toBeCloseTo(260);
  });
});

describe("enemy level skills", () => {
  it("enemies spawned by the AI carry the battle's enemy level, and their skill from level 8", () => {
    const def: UnitDef = { ...foeDef, levelSkill: { id: "giap_da", effect: { kind: "stoneskin", pct: [0.1, 0.2] } } };
    const content = { ...testContent, units: { ...testContent.units, bandit: def, wolfRider: { ...testContent.units.wolfRider!, levelSkill: def.levelSkill } } };
    const spawnAt = (enemyLevel: number): Combatant => {
      const cfg = makeConfig({ content, stage: { ...testContent.stages[0]!, enemyLevel } });
      const s = createBattle(cfg);
      s.bases.player.hp = 1e9;
      for (let i = 0; i < 600 && !s.units.some((u) => u.side === "enemy" && !u.isHero && u.unitId !== "anElite"); i++) step(s, []);
      return s.units.find((u) => u.side === "enemy" && u.unitId !== "anElite")!;
    };
    expect(spawnAt(7).skill).toBeNull();
    const e = spawnAt(8);
    expect(e.level).toBe(8);
    expect(e.skill).toEqual({ kind: "stoneskin", pct: 0.1 });
  });
});
