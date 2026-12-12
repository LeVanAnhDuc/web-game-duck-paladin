import type { Difficulty, UnitClass } from "./types";

export const DIFFICULTY: Record<Difficulty, { enemyRegen: number; gold: number }> = {
  easy: { enemyRegen: 0.915, gold: 0.8 },
  normal: { enemyRegen: 1.0, gold: 1.0 },
  hard: { enemyRegen: 1.12, gold: 1.5 },
};

export const STAGE_SCALING = {
  hpAtkPerStage: 0.053,
  speedPerStage: 0.02,
  speedCap: 0.2,
  sizePerStage: 0.03,
  sizeCap: 0.25,
};

/**
 * Enemy hp/atk multiplier per chapter past the first, on top of STAGE_SCALING, which
 * restarts at each chapter's stage 1 (ADR-0009). Chapter N: (1 + hpAtkPerChapter)^(N - 1).
 */
export const CHAPTER_SCALING = { hpAtkPerChapter: 0.25 };

export const LEVEL = { min: 1, max: 20, statPctPerLevel: 0.06, priceGrowth: 1.15 };

export const TERRAIN_BUFF_PCT = 0.15;

export const ENHANCE = {
  maxPlus: 10,
  maxRate: [1, 0.9, 0.8, 0.65, 0.5, 0.35, 0.25, 0.15, 0.08, 0.04],
  maxMaterials: 5,
};

/** enhancement gold cost as a share of the def's base price, per (plus + 1) */
export const ENHANCE_COST_PCT = 0.2;
/** each +level adds this share of the base price to a gear piece's price/value */
export const GEAR_PLUS_PRICE_STEP = 0.5;
export const ITEM_SLOTS = 2;
export const SKILL_SLOTS = 3;

export const LOSS_GOLD_PCT = 0.25;
/**
 * Gold per stage index paid instead of a card when `rollCardOffer` returns [] (every
 * card the player may get is maxed). The caller pays CARD_FALLBACK_GOLD × the stage's campaign position (core/campaign stageOrder).
 */
export const CARD_FALLBACK_GOLD = 50;
/**
 * Floor of the summon / skill cooldown multiplier (ADR-0008): however many cooldown
 * modifiers stack, a cooldown never drops below this share of the def's `cooldownMs`.
 */
export const COOLDOWN_MIN_MUL = 0.5;
export const RESPAWN_MS = 5000;
export const ROUND_PAUSE_MS = 3000;
export const TICK_MS = 1000 / 60;
export const MAX_ELAPSED_MS = 250;
export const BARRIER_OFFSET = 60;
/** base max hp before modifiers; the enemy base also scales with the stage hp/atk multiplier */
export const BASE_HP = 1000;

export const ENERGY = {
  unitMax: 100,
  unitRegenPerSec: 8,
  skillMax: 100,
  skillRegenPerSec: 5,
  enemyMax: 100,
  enemyRegenPerSec: 11.75,
};

/** attacker class -> class it deals COUNTER_DAMAGE_MUL damage to */
export const COUNTER: Partial<Record<UnitClass, UnitClass>> = {
  spear: "cavalry",
  cavalry: "archer",
  archer: "infantry",
};
export const COUNTER_DAMAGE_MUL = 1.5;
