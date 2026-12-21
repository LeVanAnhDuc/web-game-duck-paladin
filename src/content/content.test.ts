import { describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { content } from "./index";
import { t } from "../i18n";
import vi from "../i18n/vi.json";
import { ENERGY } from "../core/balance";
import { roleOf } from "../core/levelSkills";
import { unitPower } from "../core/stats";
import type { Modifier, UnitDef } from "../core/types";

const all = Object.values(content.units);
const players = all.filter((u) => u.side === "player");
const enemies = all.filter((u) => u.side === "enemy");
const commons = players.filter((u) => !u.heroId);
const stars = players.filter((u) => u.heroId);
/** Chapter 1 only: the chapter 2 roster has its own suite (chapter2.test.ts). */
const ch1Stages = content.stages.filter((s) => s.chapter === 1);

describe("chapter 1 content: counts", () => {
  it("has the full roster (chapter 1 plus chapters 2 to 7)", () => {
    expect(Object.keys(content.heroes)).toHaveLength(2 + 2 + 2 + 2 + 2 + 2 + 2);
    expect(commons).toHaveLength(6);
    expect(stars).toHaveLength(4 + 4 + 4 + 4 + 4 + 4 + 4);
    expect(ch1Stages).toHaveLength(10);
    expect(content.stages).toHaveLength(10 + 10 + 10 + 10 + 10 + 10 + 10);
    expect(Object.keys(content.cards)).toHaveLength(32 + 4 + 4 + 4 + 4 + 4 + 4);
    expect(Object.values(content.skills).filter((s) => !s.signature)).toHaveLength(6 + 2 + 2 + 2 + 2 + 2 + 2);
    expect(Object.values(content.skills).filter((s) => s.signature)).toHaveLength(2 + 2 + 2 + 2 + 2 + 2 + 2);
    expect(Object.keys(content.items)).toHaveLength(6 + 2 + 2 + 2 + 2 + 2 + 2);
    expect(enemies).toHaveLength(8 + 8 + 8 + 8 + 8 + 8 + 8);
  });

  it("matches the spec ids and stage layout", () => {
    expect(content.giftHeroIds).toEqual(["giong"]);
    expect(content.starterUnitIds).toEqual(["danbinh"]);
    expect(content.heroes.giong?.affinity).toBe("plain");
    expect(content.heroes.giong?.price).toBe(0);
    expect(content.heroes.sontinh?.affinity).toBe("mountain");
    expect(content.heroes.sontinh?.price).toBeGreaterThan(0);
    expect(ch1Stages.map((s) => s.terrain)).toEqual([
      "village", "plain", "bamboo", "plain", "mountain",
      "river", "bamboo", "mountain", "plain", "mountain",
    ]);
    // the river stage swapped a village one: no hero favours either, so no buff moved
    // (chapter 4's heroes favour the river; chapter 1's still favour neither)
    const ch1Heroes = ["giong", "sontinh"].map((id) => content.heroes[id]!);
    expect(ch1Heroes.some((h) => h.affinity === "village" || h.affinity === "river")).toBe(false);
    const last = content.stages[9];
    expect(last?.boss).toBe(true);
    expect(last?.bossId).toBe("an_tuong");
    expect(last?.missions).toBe(2);
    expect(content.stages.slice(0, 9).every((s) => s.missions === 1 && !s.boss)).toBe(true);
    const lengths = ch1Stages.map((s) => s.length);
    expect(lengths[0]).toBe(2400);
    expect(lengths[9]).toBe(3200);
    expect([...lengths].sort((a, b) => a - b)).toEqual(lengths);
    expect(ch1Stages.map((s) => s.rounds)).toEqual([
      [3, 4], [3, 4], [3, 4], [3, 5], [3, 5], [3, 5], [4, 6], [4, 6], [4, 6], [4, 6],
    ]);
    expect(content.missionTemplates).toEqual([
      { kind: "kill", target: 15 },
      { kind: "kill", target: 25 },
      { kind: "summon", target: 12 },
      { kind: "cast", target: 4 },
      { kind: "holdBase", target: 70 },
    ]);
  });
});

describe("chapter 1 content: references", () => {
  const has = {
    unit: (id: string) => id in content.units,
    hero: (id: string) => id in content.heroes,
    skill: (id: string) => id in content.skills,
    item: (id: string) => id in content.items,
  };

  it("lists every non-signature skill and every item in exactly one chapter's dropIds", () => {
    const counts = new Map<string, number>();
    for (const ch of content.chapters ?? []) for (const id of ch.dropIds) counts.set(id, (counts.get(id) ?? 0) + 1);
    const droppable = [
      ...Object.values(content.skills).filter((s) => !s.signature).map((s) => s.id),
      ...Object.keys(content.items),
    ];
    for (const id of droppable) expect(counts.get(id), id).toBe(1);
    expect([...counts.keys()].sort()).toEqual([...droppable].sort());
  });

  it("resolves every referenced id", () => {
    for (const u of players) {
      if (u.heroId) expect(has.hero(u.heroId), u.id).toBe(true);
    }
    for (const h of Object.values(content.heroes)) {
      expect(has.skill(h.signatureSkillId), h.id).toBe(true);
      expect(content.skills[h.signatureSkillId]?.signature).toBe(true);
      for (const id of h.uniqueUnitIds) {
        expect(has.unit(id), id).toBe(true);
        expect(content.units[id]?.heroId).toBe(h.id);
      }
    }
    for (const id of [...content.giftHeroIds]) expect(has.hero(id), id).toBe(true);
    for (const id of content.starterUnitIds) expect(has.unit(id), id).toBe(true);
    for (const s of content.stages) {
      for (const id of s.enemyPool) {
        expect(content.units[id]?.side, id).toBe("enemy");
      }
      expect(content.units[s.eliteId]?.elite, s.id).toBe(true);
      if (s.bossId) expect(content.units[s.bossId]?.boss, s.id).toBe(true);
    }
    for (const ch of content.chapters ?? []) {
      for (const id of ch.dropIds) {
        expect(has.skill(id) || has.item(id), id).toBe(true);
        if (has.skill(id)) expect(content.skills[id]?.signature).toBe(false);
      }
    }
    for (const c of Object.values(content.cards)) {
      if (c.requires?.heroId) expect(has.hero(c.requires.heroId), c.id).toBe(true);
      if (c.requires?.unitId) expect(has.unit(c.requires.unitId), c.id).toBe(true);
      for (const m of [c.perLevel, c.maxBonus]) {
        if ("kind" in m) {
          if (m.kind === "repeatSkill") expect(has.skill(m.skillId), c.id).toBe(true);
          continue;
        }
        if (typeof m.target === "object") {
          if ("unitId" in m.target) expect(has.unit(m.target.unitId), c.id).toBe(true);
          if ("skillId" in m.target) expect(has.skill(m.target.skillId), c.id).toBe(true);
        }
      }
    }
    for (const it of Object.values(content.items)) {
      for (const m of it.mods) {
        if (typeof m.target === "object" && "unitId" in m.target) {
          expect(has.unit(m.target.unitId), it.id).toBe(true);
        }
      }
    }
  });

  it("keeps record keys equal to ids", () => {
    for (const rec of [content.units, content.heroes, content.skills, content.items, content.cards]) {
      for (const [k, v] of Object.entries(rec)) expect(v.id).toBe(k);
    }
  });
});

describe("chapter 1 content: cards", () => {
  it("has bounded levels, a max bonus and ASCII snake_case ids", () => {
    for (const c of Object.values(content.cards)) {
      expect(c.id).toMatch(/^card_[a-z0-9_]+$/);
      expect(c.maxBonus).toBeDefined();
      if (c.curve) continue;
      expect(c.maxLevel, c.id).toBeGreaterThanOrEqual(3);
      expect(c.maxLevel, c.id).toBeLessThanOrEqual(5);
    }
  });

  // docs/specs/cards-wave/design.md: the four cards-wave cards and card_gold go to 20 on the curve
  const LONG = ["card_unit_regen", "card_skill_regen", "card_unit_cooldown", "card_skill_cooldown", "card_gold"];

  it("only the cards-wave cards reach level 20, all on the knee-10 curve", () => {
    const long = Object.values(content.cards).filter((c) => c.curve || c.maxLevel > 5);
    expect(long.map((c) => c.id).sort()).toEqual([...LONG].sort());
    for (const c of long) {
      expect(c.maxLevel, c.id).toBe(20);
      expect(c.curve?.kneeLevel, c.id).toBe(10);
      // half the step after the knee: +3% / +1.5% (45% cap), cooldowns -2% / -1% (-30% cap)
      expect(c.curve?.pctAfterKnee, c.id).toBeCloseTo(c.perLevel.pct / 2);
      const cooldown = c.perLevel.stat === "unitCooldown" || c.perLevel.stat === "skillCooldown";
      expect(c.perLevel.pct, c.id).toBeCloseTo(cooldown ? -0.02 : 0.03);
    }
  });

  it("one card per bar and per cooldown; no max bonus moves a bar or a cooldown (45% / -30% caps)", () => {
    const PACE = ["unitEnergyRegen", "skillEnergyRegen", "unitCooldown", "skillCooldown"];
    for (const stat of PACE) {
      expect(Object.values(content.cards).filter((c) => c.perLevel.stat === stat).map((c) => c.id), stat).toHaveLength(1);
    }
    for (const c of Object.values(content.cards)) {
      if ("kind" in c.maxBonus) continue;
      expect(PACE, c.id).not.toContain(c.maxBonus.stat);
    }
    expect(content.cards.card_unit_energy).toBeUndefined();
    expect(content.cards.card_skill_energy).toBeUndefined();
  });

  it("gates signature-skill and star-unit cards on their hero", () => {
    const gated = Object.values(content.cards).filter((c) => c.requires?.heroId);
    expect(gated).toHaveLength(4 + 4 + 4 + 4 + 4 + 4 + 4);
    expect(content.cards.card_nho_tre?.requires?.heroId).toBe("giong");
    expect(content.cards.card_doi_non?.requires?.heroId).toBe("sontinh");
    expect(content.cards.card_ngua_sat?.requires?.heroId).toBe("giong");
    expect(content.cards.card_voi_chin_nga?.requires?.heroId).toBe("sontinh");
  });

  it("gates common-skill cards on the skill and class cards on the class (spec 5.10)", () => {
    for (const c of Object.values(content.cards)) {
      const t = c.perLevel.target;
      if (typeof t !== "object") continue;
      if ("skillId" in t && !content.skills[t.skillId]?.signature) {
        expect(c.requires?.skillId, c.id).toBe(t.skillId);
      }
      if ("unitClass" in t) expect(c.requires?.unitClass, c.id).toBe(t.unitClass);
    }
    expect(Object.values(content.cards).filter((c) => c.requires?.skillId)).toHaveLength(6);
    expect(Object.values(content.cards).filter((c) => c.requires?.unitClass)).toHaveLength(12);
    for (const c of Object.values(content.cards)) {
      if (c.requires?.skillId) expect(content.skills[c.requires.skillId], c.id).toBeDefined();
    }
  });
});

describe("chapter 1 content: modifiers the core reads", () => {
  const ENTITY_STATS = ["hp", "atk", "atkIntervalMs", "range", "speed", "size", "power"];
  const allowed = (m: Modifier): boolean => {
    const t = m.target;
    if (t === "units") return ENTITY_STATS.includes(m.stat);
    if (t === "hero") return [...ENTITY_STATS, "respawnMs"].includes(m.stat);
    if (t === "economy") {
      return ["unitEnergyRegen", "skillEnergyRegen", "goldGain", "unitCooldown", "skillCooldown"].includes(m.stat);
    }
    if (t === "base") return m.stat === "baseHp";
    if ("skillId" in t) return m.stat === "power";
    return ENTITY_STATS.includes(m.stat); // { unitClass } | { unitId }
  };

  it("only uses (target, stat) pairs the core resolves", () => {
    const bad: string[] = [];
    const check = (owner: string, m: Modifier): void => {
      if (!allowed(m)) bad.push(`${owner}: ${JSON.stringify(m)}`);
    };
    for (const c of Object.values(content.cards)) {
      check(`${c.id}.perLevel`, c.perLevel);
      if (!("kind" in c.maxBonus)) check(`${c.id}.maxBonus`, c.maxBonus);
    }
    for (const it of Object.values(content.items)) {
      for (const m of it.mods) check(it.id, m);
    }
    expect(bad).toEqual([]);
  });
});

describe("chapter 1 content: sanity of numbers", () => {
  it("has positive combat stats everywhere", () => {
    const stats = [...all.map((u) => u.stats), ...Object.values(content.heroes).map((h) => h.stats)];
    for (const s of stats) {
      expect(s.atkIntervalMs).toBeGreaterThan(0);
      expect(s.hp).toBeGreaterThan(0);
      expect(s.speed).toBeGreaterThan(0);
    }
  });

  it("keeps costs within the energy pools", () => {
    for (const u of enemies) expect(u.cost, u.id).toBeLessThanOrEqual(ENERGY.enemyMax);
    for (const u of players) expect(u.cost, u.id).toBeLessThanOrEqual(ENERGY.unitMax);
  });

  it("gives every stage a positive quota and rising gold", () => {
    for (const s of content.stages) expect(s.quotaPerRound).toBeGreaterThan(0);
    const gold = content.stages.map((s) => s.goldReward);
    expect([...gold].sort((a, b) => a - b)).toEqual(gold);
    expect(gold[0]).toBe(150);
    expect(gold[9]).toBe(600);
  });
});

describe("chapter 1 content: price yardstick (spec 5.6)", () => {
  // healers, drummers and guards are paid for their heal, aura or shield, not hp * dps
  // (unit-roles design §1): the yardstick holds among the fighters
  const fighters = players.filter((u) => !["healer", "drummer", "guard"].includes(roleOf(u)));
  const ratio = (u: UnitDef): number => unitPower(u.stats) / u.cost;
  const sorted = fighters.map(ratio).sort((a, b) => a - b);
  const median =
    sorted.length % 2
      ? (sorted[(sorted.length - 1) / 2] as number)
      : ((sorted[sorted.length / 2 - 1] as number) + (sorted[sorted.length / 2] as number)) / 2;

  it("keeps power per cost within 20% of the median for every fighting player unit, stars included", () => {
    for (const u of fighters) {
      expect(ratio(u) / median, u.id).toBeGreaterThanOrEqual(0.8);
      expect(ratio(u) / median, u.id).toBeLessThanOrEqual(1.2);
    }
  });

  it("makes pricier fighting units stronger", () => {
    for (const a of fighters) {
      for (const b of fighters) {
        if (a.cost > b.cost) {
          expect(unitPower(a.stats), `${a.id} vs ${b.id}`).toBeGreaterThan(unitPower(b.stats));
        }
      }
    }
  });

  it("sells common units (except danbinh) and never sells star units", () => {
    for (const u of stars) expect(u.unlockPrice, u.id).toBeUndefined();
    for (const u of commons) {
      if (u.id === "danbinh") expect(u.unlockPrice).toBeUndefined();
      else expect(u.unlockPrice, u.id).toBeGreaterThan(0);
    }
  });

  it("gives each common unit a distinct role", () => {
    expect(content.units.danbinh?.unitClass).toBe("infantry");
    expect(content.units.cungthu?.unitClass).toBe("archer");
    expect(content.units.giaobinh?.unitClass).toBe("spear");
    expect(content.units.khienmay?.unitClass).toBe("shield");
    expect(content.units.thaylang?.ability?.kind).toBe("heal");
    expect(content.units.trongdong?.ability?.kind).toBe("aura");
    expect(content.units.ngua_sat?.ability?.kind).toBe("charge");
    expect(content.units.voi_chin_nga?.ability?.kind).toBe("charge");
    expect(content.units.doi_tre?.unitClass).toBe("spear");
    expect(content.units.son_binh?.unitClass).toBe("shield");
  });
});

describe("chapter 1 content: i18n", () => {
  const ids = [
    ...Object.keys(content.heroes),
    ...Object.keys(content.units),
    ...Object.keys(content.skills),
    ...Object.keys(content.items),
    ...Object.keys(content.cards),
    ...content.stages.map((s) => s.id),
    ...content.stages.map((s) => s.terrain),
    "river",
  ];

  it("names every content id in vi.json", () => {
    const table = vi as Record<string, string>;
    for (const id of ids) expect(table[id], id).toBeTruthy();
  });

  it("t() returns the key when missing", () => {
    expect(t("giong")).toBe("Thánh Gióng");
    expect(t("no_such_key")).toBe("no_such_key");
  });

  it("keeps Vietnamese text out of src/core and src/content (NFR-I18N-01)", () => {
    const files: string[] = [];
    const walk = (dir: string): void => {
      if (!existsSync(dir)) return;
      for (const n of readdirSync(dir)) {
        const p = join(dir, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith(".ts") && !p.endsWith(".test.ts")) files.push(p);
      }
    };
    walk("src/core");
    walk("src/content");
    const stripComments = (s: string): string =>
      s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    const offenders = files.filter((f) => /[À-ỹ]/.test(stripComments(readFileSync(f, "utf8"))));
    expect(offenders).toEqual([]);
  });
});
