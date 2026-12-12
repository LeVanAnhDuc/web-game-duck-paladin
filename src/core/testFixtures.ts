/**
 * Minimal ContentIndex used only by core tests. Later tasks extend this file instead of
 * creating new fixtures. Numbers here are test values, not balance.
 */
import type { BattleConfig } from "./battle/state";
import type { CombatStats, ContentIndex, HeroDef, StageDef, UnitDef } from "./types";

const stats = (s: Partial<CombatStats>): CombatStats => ({
  hp: 100,
  atk: 10,
  atkIntervalMs: 1000,
  range: 30,
  speed: 40,
  size: 1,
  ...s,
});

const units: Record<string, UnitDef> = {
  // common player units
  militia: {
    id: "militia",
    side: "player",
    unitClass: "infantry",
    cost: 20,
    cooldownMs: 2000,
    levelPriceBase: 50,
    stats: stats({ hp: 120, atk: 12 }),
  },
  spearman: {
    id: "spearman",
    side: "player",
    unitClass: "spear",
    cost: 30,
    cooldownMs: 3000,
    unlockPrice: 300,
    levelPriceBase: 60,
    stats: stats({ hp: 100, atk: 10, range: 40 }),
  },
  // hero ★ units
  ironHorse: {
    id: "ironHorse",
    side: "player",
    unitClass: "cavalry",
    cost: 40,
    cooldownMs: 4000,
    heroId: "giong",
    levelPriceBase: 80,
    stats: stats({ hp: 160, atk: 16, speed: 70 }),
  },
  waterArcher: {
    id: "waterArcher",
    side: "player",
    unitClass: "archer",
    cost: 40,
    cooldownMs: 4000,
    heroId: "sonTinh",
    stats: stats({ hp: 80, atk: 14, range: 150 }),
  },
  // enemies
  bandit: {
    id: "bandit",
    side: "enemy",
    unitClass: "infantry",
    cost: 15,
    cooldownMs: 0,
    stats: stats({ hp: 60, atk: 6 }),
  },
  wolfRider: {
    id: "wolfRider",
    side: "enemy",
    unitClass: "cavalry",
    cost: 25,
    cooldownMs: 0,
    stats: stats({ hp: 90, atk: 9, speed: 70 }),
  },
  anElite: {
    id: "anElite",
    side: "enemy",
    unitClass: "shield",
    cost: 50,
    cooldownMs: 0,
    elite: true,
    stats: stats({ hp: 400, atk: 20 }),
  },
  anBoss: {
    id: "anBoss",
    side: "enemy",
    unitClass: "infantry",
    cost: 80,
    cooldownMs: 0,
    boss: true,
    stats: stats({ hp: 1500, atk: 40, size: 2 }),
  },
};

const heroes: Record<string, HeroDef> = {
  giong: {
    id: "giong",
    affinity: "village",
    stats: stats({ hp: 500, atk: 30, speed: 60 }),
    signatureSkillId: "ironWhip",
    uniqueUnitIds: ["ironHorse"],
    price: 0,
    levelPriceBase: 100,
  },
  sonTinh: {
    id: "sonTinh",
    affinity: "mountain",
    stats: stats({ hp: 450, atk: 25, range: 80 }),
    signatureSkillId: "riseMountain",
    uniqueUnitIds: ["waterArcher"],
    price: 500,
    levelPriceBase: 120,
  },
};

const stage1: StageDef = {
  id: "c1s1",
  chapter: 1,
  index: 1,
  terrain: "village",
  length: 1000,
  rounds: [2, 2],
  quotaPerRound: 60,
  boss: false,
  enemyPool: ["bandit", "wolfRider"],
  eliteId: "anElite",
  goldReward: 100,
  missions: 2,
};

/** Boss stage with a drop table; kept out of testContent.stages so existing tests are unaffected. */
export const bossStage: StageDef = {
  ...stage1,
  id: "c1boss",
  index: 2,
  boss: true,
  bossId: "anBoss",
  goldReward: 300,
  drops: [
    { kind: "item", defId: "bronzeHelm", plus: [1, 3], weight: 1 },
    { kind: "skill", defId: "fireRain", plus: [2, 4], weight: 3 },
  ],
};

export const testContent: ContentIndex = {
  units,
  heroes,
  skills: {
    ironWhip: {
      id: "ironWhip",
      cost: 40,
      cooldownMs: 8000,
      effect: { kind: "damage", amount: 80, radius: 60, offset: 40 },
      plusPct: 0.05,
      price: 0,
      signature: true,
    },
    fireRain: {
      id: "fireRain",
      cost: 30,
      cooldownMs: 6000,
      effect: { kind: "damage", amount: 50, radius: 80, offset: 120 },
      plusPct: 0.05,
      price: 200,
      signature: false,
    },
  },
  items: {
    bronzeHelm: {
      id: "bronzeHelm",
      price: 150,
      mods: [{ target: "hero", stat: "hp", pct: 0.1 }],
      plusPct: 0.03,
    },
  },
  cards: {
    drill: {
      id: "drill",
      maxLevel: 5,
      perLevel: { target: "units", stat: "atk", pct: 0.02 },
      maxBonus: { target: "units", stat: "hp", pct: 0.05 },
    },
    granary: {
      id: "granary",
      maxLevel: 5,
      perLevel: { target: "economy", stat: "unitEnergyRegen", pct: 0.03 },
      maxBonus: { kind: "killEnergy", amount: 2 },
    },
    ironStable: {
      id: "ironStable",
      maxLevel: 5,
      perLevel: { target: { unitId: "ironHorse" }, stat: "power", pct: 0.03 },
      maxBonus: { kind: "pierce", pct: 0.1 },
      requires: { heroId: "giong", unitId: "ironHorse" },
    },
    mountainWard: {
      id: "mountainWard",
      maxLevel: 3,
      perLevel: { target: "hero", stat: "hp", pct: 0.04 },
      maxBonus: { target: "base", stat: "baseHp", pct: 0.1 },
      requires: { heroId: "sonTinh" },
    },
  },
  stages: [stage1],
  missionTemplates: [
    { kind: "kill", target: 10 },
    { kind: "summon", target: 8 },
  ],
  giftHeroIds: ["giong"],
  starterUnitIds: ["militia"],
};

/** Battle config: hero giong on village stage 1, roster [militia, spearman, ironHorse]. */
export function makeConfig(over: Partial<BattleConfig> = {}): BattleConfig {
  const c = testContent;
  return {
    content: c,
    stage: c.stages[0] as StageDef,
    difficulty: "normal",
    hero: { def: c.heroes.giong as HeroDef, level: 1 },
    roster: [
      { def: c.units.militia as UnitDef, level: 1 },
      { def: c.units.spearman as UnitDef, level: 1 },
      { def: c.units.ironHorse as UnitDef, level: 1 },
    ],
    skills: {
      signature: c.skills.ironWhip!,
      slots: [{ def: c.skills.fireRain!, plus: 0 }, null, null],
    },
    mods: [],
    specials: [],
    seed: 42,
    ...over,
  };
}
