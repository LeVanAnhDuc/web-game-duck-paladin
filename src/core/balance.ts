import type { Difficulty, UnitClass } from "./types";

/**
 * Per difficulty: the enemy energy regen multiplier, the gold multiplier and how many levels
 * the stage's `enemyLevel` moves (ADR-0012). The level offset carries the difficulty now:
 * with the old regen spread on top, Easy and Hard drifted 25+ points past their bands.
 */
export const DIFFICULTY: Record<Difficulty, { enemyRegen: number; gold: number; enemyLevelOffset: number }> = {
  easy: { enemyRegen: 1.0, gold: 0.8, enemyLevelOffset: -2 },
  normal: { enemyRegen: 1.0, gold: 1.0, enemyLevelOffset: 0 },
  hard: { enemyRegen: 1.03, gold: 1.5, enemyLevelOffset: 2 },
};

export const LEVEL = { min: 1, max: 30, statPctPerLevel: 0.06, priceGrowth: 1.15 };

/**
 * Enemy stats by enemy level (ADR-0012, replaces STAGE_SCALING + CHAPTER_SCALING): hp and
 * atk follow the players' own curve, LEVEL.statPctPerLevel per level, with no cap at LEVEL.max;
 * speed and size grow per level up to their caps.
 */
export const ENEMY_LEVEL = {
  min: 1,
  speedPerLevel: 0.02,
  speedCap: 0.2,
  sizePerLevel: 0.03,
  sizeCap: 0.25,
  /** Easy/Hard move the level by at least their offset, or this share of it (3 from level 17) */
  offsetPct: 0.15,
};

/** Level skills (unit-roles design §2) switch on at `unlock` and reach full strength at `strong`. */
export const SKILL_LEVELS = { unlock: 8, strong: 15 };

/** Roles (unit-roles design §1). */
export const ROLES = {
  /** a support stops this far behind the frontmost own melee / reach / guard unit */
  supportHoldOffset: 40,
  /** with no such unit on the field, a support waits this far out of its own gate */
  supportHomeOffset: 60,
  /** a hit from at most this range is a melee hit (reflect answers only those) */
  meleeMaxRange: 80,
  /** damage reduction never goes past this share, however many sources stack */
  defenseCap: 0.75,
};

export const TERRAIN_BUFF_PCT = 0.15;

/** Drops on every won stage (ADR-0016, FR-60). Boss stages always drop; chance applies to the rest. */
export const DROPS = {
  chance: { easy: 0.1, normal: 0.2, hard: 0.3 },
  /** pool weight of the current chapter's gear vs older chapters' */
  newestWeight: 3,
  olderWeight: 1,
};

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
/** Share of a hero skill's `stun` a boss suffers (chapter-6 design §4.2: a boss fight never locks up). */
export const BOSS_SKILL_STUN_SHARE = 0.5;
/** Share of a hero skill's `rout` a boss suffers (chapter-7 design §4: as the chapter-6 stun). */
export const BOSS_SKILL_ROUT_SHARE = 0.5;
export const ROUND_PAUSE_MS = 3000;
export const TICK_MS = 1000 / 60;
export const MAX_ELAPSED_MS = 250;
export const BARRIER_OFFSET = 60;
/** base max hp before modifiers; the enemy base also scales with the enemy level's hp/atk multiplier */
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
