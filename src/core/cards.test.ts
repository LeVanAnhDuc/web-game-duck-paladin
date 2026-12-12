import { describe, expect, it } from "vitest";
import { createRng } from "./rng";
import {
  applyCardMidBattle,
  cardLevelDelta,
  cardLevelPct,
  cardModifiers,
  cardOwnership,
  rollCardOffer,
} from "./cards";
import { step } from "./battle/step";
import { addCombatant, createBattle, type BattleState } from "./battle/state";
import { buyGear, newProfile } from "./profile";
import { makeConfig, testContent } from "./testFixtures";
import type { ContentIndex, SpecialBonus, UnitClass, UnitDef } from "./types";

const owned = (over: Partial<Parameters<typeof rollCardOffer>[2]> = {}) => ({
  cards: {},
  heroes: ["giong"],
  units: ["militia", "ironHorse"],
  skills: ["ironWhip"],
  unitClasses: ["infantry", "cavalry"] as UnitClass[],
  ...over,
});

/** testContent plus a common-skill card and a class card. */
const withSkillAndClassCards: ContentIndex = {
  ...testContent,
  cards: {
    ...testContent.cards,
    fireRainCard: {
      id: "fireRainCard",
      maxLevel: 4,
      perLevel: { target: { skillId: "fireRain" }, stat: "power", pct: 0.05 },
      maxBonus: { kind: "repeatSkill", skillId: "fireRain" },
      requires: { skillId: "fireRain" },
    },
    archerDrill: {
      id: "archerDrill",
      maxLevel: 5,
      perLevel: { target: { unitClass: "archer" }, stat: "atk", pct: 0.04 },
      maxBonus: { target: { unitClass: "archer" }, stat: "hp", pct: 0.08 },
      requires: { unitClass: "archer" },
    },
  },
};

/** testContent plus two max-20 cards on the diminishing curve (ADR-0008). */
const withCurves: ContentIndex = {
  ...testContent,
  cards: {
    ...testContent.cards,
    wellspring: {
      id: "wellspring",
      maxLevel: 20,
      perLevel: { target: "economy", stat: "unitEnergyRegen", pct: 0.03 },
      curve: { kneeLevel: 10, pctAfterKnee: 0.015 },
      maxBonus: { target: "economy", stat: "skillEnergyRegen", pct: 0.05 },
    },
    quickDrums: {
      id: "quickDrums",
      maxLevel: 20,
      perLevel: { target: "economy", stat: "skillCooldown", pct: -0.02 },
      curve: { kneeLevel: 10, pctAfterKnee: -0.01 },
      maxBonus: { target: "economy", stat: "skillEnergyRegen", pct: 0.05 },
    },
  },
};

describe("cardLevelPct (diminishing curve)", () => {
  const def = (id: string) => withCurves.cards[id]!;

  it("+% cards: +3% a level to 10 (30%), then +1.5% (45% at 20)", () => {
    expect(cardLevelPct(def("wellspring"), 0)).toBe(0);
    expect(cardLevelPct(def("wellspring"), 1)).toBeCloseTo(0.03);
    expect(cardLevelPct(def("wellspring"), 10)).toBeCloseTo(0.3);
    expect(cardLevelPct(def("wellspring"), 11)).toBeCloseTo(0.315);
    expect(cardLevelPct(def("wellspring"), 15)).toBeCloseTo(0.375);
    expect(cardLevelPct(def("wellspring"), 20)).toBeCloseTo(0.45);
  });

  it("cooldown cards: -2% a level to 10 (-20%), then -1% (-30% at 20), capped at maxLevel", () => {
    expect(cardLevelPct(def("quickDrums"), 10)).toBeCloseTo(-0.2);
    expect(cardLevelPct(def("quickDrums"), 20)).toBeCloseTo(-0.3);
    expect(cardLevelPct(def("quickDrums"), 99)).toBeCloseTo(-0.3);
  });

  it("a card without a curve is linear", () => {
    expect(cardLevelPct(testContent.cards.drill!, 3)).toBeCloseTo(0.06);
  });

  it("cardModifiers uses the curve, and the max bonus only at 20", () => {
    expect(cardModifiers(withCurves, { wellspring: 15 }).mods).toEqual([
      { target: "economy", stat: "unitEnergyRegen", pct: expect.closeTo(0.375, 9) },
    ]);
    expect(cardModifiers(withCurves, { wellspring: 20 }).mods).toHaveLength(2);
  });

  it("each step adds the curve's pct for that level; summed it equals cardModifiers", () => {
    expect(cardLevelDelta(withCurves, "wellspring", 9).mods).toEqual([
      { target: "economy", stat: "unitEnergyRegen", pct: 0.03 },
    ]);
    expect(cardLevelDelta(withCurves, "wellspring", 10).mods).toEqual([
      { target: "economy", stat: "unitEnergyRegen", pct: 0.015 },
    ]);
    for (const id of ["wellspring", "quickDrums"]) {
      const sum = Array.from({ length: 20 }, (_, l) => cardLevelDelta(withCurves, id, l))
        .flatMap((d) => d.mods)
        .filter((m) => m.stat === def(id).perLevel.stat)
        .reduce((a, m) => a + m.pct, 0);
      expect(sum, id).toBeCloseTo(cardLevelPct(def(id), 20));
    }
  });
});

describe("cardModifiers", () => {
  it("level 3/5 scales perLevel by 3 and has no max bonus", () => {
    const r = cardModifiers(testContent, { drill: 3 });
    expect(r.mods).toHaveLength(1);
    expect(r.mods[0]?.stat).toBe("atk");
    expect(r.mods[0]?.pct).toBeCloseTo(3 * 0.02);
    expect(r.specials).toEqual([]);
  });

  it("level 5/5 adds a modifier maxBonus", () => {
    const r = cardModifiers(testContent, { drill: 5 });
    expect(r.mods).toHaveLength(2);
    expect(r.mods[0]?.pct).toBeCloseTo(5 * 0.02);
    expect(r.mods[1]).toEqual({ target: "units", stat: "hp", pct: 0.05 });
  });

  it("level 5/5 adds a special maxBonus", () => {
    const r = cardModifiers(testContent, { granary: 5 });
    expect(r.specials).toEqual([{ kind: "killEnergy", amount: 2 }]);
  });

  it("ignores level 0 and unknown cards", () => {
    expect(cardModifiers(testContent, { drill: 0, nope: 2 })).toEqual({ mods: [], specials: [] });
  });
});

describe("rollCardOffer", () => {
  it("offers distinct cards, at most count", () => {
    for (let seed = 1; seed < 30; seed++) {
      const o = rollCardOffer(createRng(seed), testContent, owned());
      expect(new Set(o).size).toBe(o.length);
      expect(o.length).toBeLessThanOrEqual(3);
    }
    expect(rollCardOffer(createRng(1), testContent, owned(), 2)).toHaveLength(2);
  });

  it("skips maxed cards", () => {
    for (let seed = 1; seed < 30; seed++) {
      expect(rollCardOffer(createRng(seed), testContent, owned({ cards: { drill: 5 } }))).not.toContain(
        "drill",
      );
    }
  });

  it("skips cards whose hero or unit is not owned", () => {
    for (let seed = 1; seed < 40; seed++) {
      const o = rollCardOffer(createRng(seed), testContent, owned());
      expect(o).not.toContain("mountainWard");
    }
    const none = owned({ heroes: [], units: [] });
    for (let seed = 1; seed < 40; seed++) {
      const o = rollCardOffer(createRng(seed), testContent, none, 9);
      expect(o).not.toContain("ironStable");
      expect(o).not.toContain("mountainWard");
    }
    const withSon = rollCardOffer(createRng(1), testContent, owned({ heroes: ["giong", "sonTinh"] }), 9);
    expect(withSon).toContain("mountainWard");
  });

  it("skips skill cards for skills the player does not own", () => {
    for (let seed = 1; seed < 40; seed++) {
      const o = rollCardOffer(createRng(seed), withSkillAndClassCards, owned(), 9);
      expect(o).not.toContain("fireRainCard");
    }
    const withRain = rollCardOffer(
      createRng(1),
      withSkillAndClassCards,
      owned({ skills: ["ironWhip", "fireRain"] }),
      9,
    );
    expect(withRain).toContain("fireRainCard");
  });

  it("skips class cards when no owned unit has that class", () => {
    for (let seed = 1; seed < 40; seed++) {
      const o = rollCardOffer(createRng(seed), withSkillAndClassCards, owned(), 9);
      expect(o).not.toContain("archerDrill");
    }
    const withArcher = rollCardOffer(
      createRng(1),
      withSkillAndClassCards,
      owned({ unitClasses: ["infantry", "archer"] }),
      9,
    );
    expect(withArcher).toContain("archerDrill");
  });

  it("returns fewer than count, and [] when every card is maxed", () => {
    const some = rollCardOffer(createRng(1), testContent, owned({ cards: { drill: 5, granary: 5 } }));
    expect(some).toEqual(["ironStable"]);
    const all = rollCardOffer(
      createRng(1),
      testContent,
      owned({ cards: { drill: 5, granary: 5, ironStable: 5 } }),
    );
    expect(all).toEqual([]);
  });

  it("is deterministic for a seed", () => {
    expect(rollCardOffer(createRng(7), testContent, owned(), 2)).toEqual(
      rollCardOffer(createRng(7), testContent, owned(), 2),
    );
  });
});

describe("cardOwnership", () => {
  it("collects heroes, units, gear skills + signatures and owned unit classes", () => {
    let p = newProfile(testContent);
    p.gold = 10_000;
    const bought = buyGear(p, testContent, "skill", "fireRain");
    if (!bought.ok) throw new Error("buyGear failed");
    p = bought.profile;
    const o = cardOwnership(p, testContent);
    expect(o.heroes).toEqual(["giong"]);
    expect([...o.units].sort()).toEqual(["ironHorse", "militia"]);
    expect([...o.skills].sort()).toEqual(["fireRain", "ironWhip"]);
    expect([...o.unitClasses].sort()).toEqual(["cavalry", "infantry"]);
    expect(o.cards).toBe(p.cards);
  });
});

function bare(): BattleState {
  const s = createBattle(makeConfig());
  s.units = [];
  s.hero.combatantId = null;
  s.hero.respawnMs = Infinity;
  s.ai.enabled = false;
  return s;
}

describe("cardLevelDelta", () => {
  it("is one perLevel step below max", () => {
    expect(cardLevelDelta(testContent, "drill", 2)).toEqual({
      mods: [{ target: "units", stat: "atk", pct: 0.02 }],
      specials: [],
    });
  });

  it("adds the max bonus on the step that reaches maxLevel", () => {
    expect(cardLevelDelta(testContent, "drill", 4).mods).toEqual([
      { target: "units", stat: "atk", pct: 0.02 },
      { target: "units", stat: "hp", pct: 0.05 },
    ]);
    expect(cardLevelDelta(testContent, "granary", 4).specials).toEqual([{ kind: "killEnergy", amount: 2 }]);
  });

  it("is empty for unknown or already-maxed cards", () => {
    expect(cardLevelDelta(testContent, "nope", 0)).toEqual({ mods: [], specials: [] });
    expect(cardLevelDelta(testContent, "drill", 5)).toEqual({ mods: [], specials: [] });
  });

  it("summed over levels equals cardModifiers at the final level", () => {
    for (const id of ["drill", "granary", "mountainWard"]) {
      const max = testContent.cards[id]!.maxLevel;
      const deltas = Array.from({ length: max }, (_, l) => cardLevelDelta(testContent, id, l));
      const full = cardModifiers(testContent, { [id]: max });
      const pct = (ms: { stat: string; pct: number }[], stat: string) =>
        ms.filter((m) => m.stat === stat).reduce((a, m) => a + m.pct, 0);
      const mods = deltas.flatMap((d) => d.mods);
      for (const stat of new Set(full.mods.map((m) => m.stat))) {
        expect(pct(mods, stat), `${id}.${stat}`).toBeCloseTo(pct(full.mods, stat));
      }
      expect(deltas.flatMap((d) => d.specials)).toEqual(full.specials);
    }
  });
});

describe("applyCardMidBattle", () => {
  const withCard = (level: number) =>
    createBattle(makeConfig({ ...cardModifiers(testContent, { mountainWard: level }) }));

  it("picking a card via cardLevelDelta matches a fresh battle at the new level (no double count)", () => {
    const s = withCard(1);
    const d = cardLevelDelta(testContent, "mountainWard", 1);
    applyCardMidBattle(s, d.mods, d.specials);
    const fresh = withCard(2);
    const hero = s.units.find((u) => u.isHero)!;
    const freshHero = fresh.units.find((u) => u.isHero)!;
    expect(hero.maxHp).toBeCloseTo(freshHero.maxHp);
    expect(hero.stats).toEqual(freshHero.stats);
  });

  it("a base-hp card raises the player base max hp mid-battle, keeping the ratio", () => {
    const s = withCard(2);
    s.bases.player.hp = s.bases.player.maxHp / 2;
    const d = cardLevelDelta(testContent, "mountainWard", 2); // reaches max: +10% baseHp
    applyCardMidBattle(s, d.mods, d.specials);
    const fresh = withCard(3);
    expect(s.bases.player.maxHp).toBeGreaterThan(withCard(2).bases.player.maxHp);
    expect(s.bases.player.maxHp).toBeCloseTo(fresh.bases.player.maxHp);
    expect(s.bases.player.hp / s.bases.player.maxHp).toBeCloseTo(0.5);
  });

  it("later summons are stronger; units already out keep their stats", () => {
    const s = bare();
    s.energy.unit.value = s.energy.unit.max;
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    const before = s.units[0]!;
    const atk0 = before.stats.atk;
    applyCardMidBattle(s, [{ target: "units", stat: "atk", pct: 0.5 }], []);
    s.cooldowns.units = [0, 0, 0];
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    const after = s.units[s.units.length - 1]!;
    expect(before.stats.atk).toBe(atk0);
    expect(after.stats.atk).toBeGreaterThan(atk0);
    expect(after.stats.atk).toBeCloseTo(atk0 * 1.5);
  });

  it("does not mutate the caller's config arrays and records specials", () => {
    const cfg = makeConfig();
    const s = createBattle(cfg);
    applyCardMidBattle(s, [{ target: "units", stat: "atk", pct: 0.1 }], [{ kind: "killEnergy", amount: 1 }]);
    expect(cfg.mods).toHaveLength(0);
    expect(cfg.specials).toHaveLength(0);
    expect(s.cfg.mods).toHaveLength(1);
    expect(s.cfg.specials).toHaveLength(1);
  });

  it("recomputes the live hero stats, keeping the hp ratio", () => {
    const s = createBattle(makeConfig());
    s.ai.enabled = false;
    const hero = s.units.find((u) => u.isHero)!;
    hero.hp = hero.maxHp / 2;
    const maxBefore = hero.maxHp;
    applyCardMidBattle(s, [{ target: "hero", stat: "hp", pct: 0.2 }], []);
    // giong is on his own terrain: modifiers add to the +15% buff, not multiply it
    const grown = (maxBefore / 1.15) * (1.15 + 0.2);
    expect(hero.maxHp).toBeCloseTo(grown);
    expect(hero.hp / hero.maxHp).toBeCloseTo(0.5);
    expect(hero.stats.hp).toBeCloseTo(grown);
  });

  it("raises the energy regen rates", () => {
    const s = createBattle(makeConfig());
    const r = s.energy.unit.regenPerSec;
    const k = s.energy.skill.regenPerSec;
    applyCardMidBattle(
      s,
      [
        { target: "economy", stat: "unitEnergyRegen", pct: 0.5 },
        { target: "economy", stat: "skillEnergyRegen", pct: 0.25 },
      ],
      [],
    );
    expect(s.energy.unit.regenPerSec).toBeCloseTo(r * 1.5);
    expect(s.energy.skill.regenPerSec).toBeCloseTo(k * 1.25);
  });

  it("a regen card and a regen item add up on the same bar (one sum, ADR-0008)", () => {
    const s = createBattle(makeConfig({ mods: [{ target: "economy", stat: "unitEnergyRegen", pct: 0.1 }] }));
    const base = s.energy.unit.regenPerSec / 1.1;
    const d = cardLevelDelta(withCurves, "wellspring", 0);
    applyCardMidBattle(s, d.mods, d.specials);
    expect(s.energy.unit.regenPerSec).toBeCloseTo(base * 1.13);
  });

  it("a shorter cooldown applies to the next summon and cast, not to running ones", () => {
    const s = bare();
    s.energy.unit.value = s.energy.unit.max;
    s.energy.skill.value = s.energy.skill.max;
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    const running = s.cooldowns.units[0]!;
    applyCardMidBattle(
      s,
      [
        { target: "economy", stat: "unitCooldown", pct: -0.2 },
        { target: "economy", stat: "skillCooldown", pct: -0.3 },
      ],
      [],
    );
    expect(s.cooldowns.units[0]).toBe(running);
    step(s, [{ type: "summon", rosterIndex: 1 }]);
    expect(s.cooldowns.units[1]).toBeCloseTo(testContent.units.spearman!.cooldownMs * 0.8);
  });
});

describe("specials in battle", () => {
  it("killEnergy adds amount per enemy death, summed across bonuses", () => {
    const s = bare();
    s.cfg = { ...s.cfg, specials: [{ kind: "killEnergy", amount: 2 }, { kind: "killEnergy", amount: 3 }] };
    s.energy.unit.value = 0;
    s.energy.unit.regenPerSec = 0;
    const bandit = testContent.units.bandit as UnitDef;
    for (let i = 0; i < 2; i++) {
      addCombatant(s, "enemy", bandit, { ...bandit.stats }, 500).hp = 0;
    }
    step(s, []);
    expect(s.energy.unit.value).toBe(10);
  });

  it("without killEnergy a death adds nothing", () => {
    const s = bare();
    s.energy.unit.value = 0;
    s.energy.unit.regenPerSec = 0;
    const bandit = testContent.units.bandit as UnitDef;
    addCombatant(s, "enemy", bandit, { ...bandit.stats }, 500).hp = 0;
    step(s, []);
    expect(s.energy.unit.value).toBe(0);
  });

  function duel(specials: SpecialBonus[], foeId: string): number {
    const s = createBattle(makeConfig({ specials }));
    s.units = [];
    s.hero.combatantId = null;
    s.hero.respawnMs = Infinity;
    s.ai.enabled = false;
    const mil = testContent.units.militia as UnitDef;
    const foe = testContent.units[foeId] as UnitDef;
    addCombatant(s, "player", mil, { ...mil.stats, atk: 10 }, 500);
    const f = addCombatant(s, "enemy", foe, { ...foe.stats, hp: 1000, atk: 0, speed: 0 }, 520);
    step(s, []);
    return 1000 - f.hp;
  }

  it("pierce raises player damage against shield-class enemies only", () => {
    expect(duel([], "anElite")).toBeCloseTo(10);
    expect(duel([{ kind: "pierce", pct: 0.5 }], "anElite")).toBeCloseTo(15);
    expect(duel([{ kind: "pierce", pct: 0.5 }], "bandit")).toBeCloseTo(10);
  });
});
