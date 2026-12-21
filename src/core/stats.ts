import { DIFFICULTY, ENEMY_LEVEL, LEVEL, TERRAIN_BUFF_PCT } from "./balance";
import type { CombatStats, Difficulty, ModTarget, Modifier, StageDef, StatKey } from "./types";

const clampLevel = (level: number): number =>
  Math.min(LEVEL.max, Math.max(LEVEL.min, level));

export function levelMultiplier(level: number): number {
  return 1 + (clampLevel(level) - 1) * LEVEL.statPctPerLevel;
}

/**
 * The enemies' level on a stage at a difficulty (ADR-0012): the stage's `enemyLevel` (1 when
 * absent) shifted by the difficulty's offset, never below ENEMY_LEVEL.min.
 */
export function enemyLevelFor(stage: Pick<StageDef, "enemyLevel">, d: Difficulty): number {
  const base = Math.floor(stage.enemyLevel ?? 1);
  const off = DIFFICULTY[d].enemyLevelOffset;
  // a level is a smaller step higher up the curve: from level 17 the offset grows to 3
  const shift = off === 0 ? 0 : Math.sign(off) * Math.max(Math.abs(off), Math.round(base * ENEMY_LEVEL.offsetPct));
  return Math.max(ENEMY_LEVEL.min, base + shift);
}

/** The stage's enemy power (ADR-0018): 1 when absent, i.e. every stage below the level cap. */
export function enemyPowerFor(stage: Pick<StageDef, "enemyPower">): number {
  return stage.enemyPower ?? 1;
}

/**
 * Enemy stat multipliers at an enemy level (ADR-0012). hp/atk: the players' own level curve
 * without its cap (LEVEL.max), so a level 12 monster is scaled exactly like a level 12 unit.
 */
export function enemyLevelMultiplier(level: number): { hpAtk: number; speed: number; size: number } {
  const n = Math.max(0, Math.floor(level) - ENEMY_LEVEL.min);
  return {
    hpAtk: 1 + n * LEVEL.statPctPerLevel,
    speed: 1 + Math.min(ENEMY_LEVEL.speedCap, n * ENEMY_LEVEL.speedPerLevel),
    size: 1 + Math.min(ENEMY_LEVEL.sizeCap, n * ENEMY_LEVEL.sizePerLevel),
  };
}

/** hp * dps */
export function unitPower(s: CombatStats): number {
  return s.hp * ((s.atk * 1000) / s.atkIntervalMs);
}

export function levelPrice(base: number, level: number): number {
  return Math.round(base * LEVEL.priceGrowth ** (clampLevel(level) - 1));
}

export function sumPct(
  mods: Modifier[],
  stat: StatKey | "power",
  match: (t: ModTarget) => boolean,
): number {
  let total = 0;
  for (const m of mods) {
    if (m.stat === stat && match(m.target)) total += m.pct;
  }
  return total;
}

/** hp/atk: base * levelMul * (1 + buff + sum pct). Other stats: base * (1 + own sum pct). */
export function resolveStats(
  base: CombatStats,
  opts: {
    level: number;
    buffed: boolean;
    mods: Modifier[];
    match: (t: ModTarget) => boolean;
  },
): CombatStats {
  const { level, buffed, mods, match } = opts;
  const levelMul = levelMultiplier(level);
  const buff = buffed ? TERRAIN_BUFF_PCT : 0;
  const power = sumPct(mods, "power", match);
  const core = (stat: "hp" | "atk"): number =>
    base[stat] * levelMul * (1 + buff + power + sumPct(mods, stat, match));
  const plain = (stat: Exclude<keyof CombatStats, "hp" | "atk">): number =>
    base[stat] * (1 + sumPct(mods, stat, match));
  return {
    hp: core("hp"),
    atk: core("atk"),
    atkIntervalMs: plain("atkIntervalMs"),
    range: plain("range"),
    speed: plain("speed"),
    size: plain("size"),
  };
}
