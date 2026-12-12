import { CHAPTER_SCALING, LEVEL, STAGE_SCALING, TERRAIN_BUFF_PCT } from "./balance";
import type { CombatStats, ModTarget, Modifier, StageDef, StatKey } from "./types";

const clampLevel = (level: number): number =>
  Math.min(LEVEL.max, Math.max(LEVEL.min, level));

export function levelMultiplier(level: number): number {
  return 1 + (clampLevel(level) - 1) * LEVEL.statPctPerLevel;
}

/** Chapter part of the enemy hp/atk multiplier: 1 in chapter 1, ×(1 + hpAtkPerChapter) per later chapter. */
export function chapterMultiplier(chapter: number): number {
  return (1 + CHAPTER_SCALING.hpAtkPerChapter) ** Math.max(0, Math.floor(chapter) - 1);
}

export function stageMultiplier(stage: StageDef): { hpAtk: number; speed: number; size: number } {
  const n = Math.max(0, stage.index - 1);
  return {
    hpAtk: (1 + STAGE_SCALING.hpAtkPerStage) ** n * chapterMultiplier(stage.chapter ?? 1),
    speed: 1 + Math.min(STAGE_SCALING.speedCap, n * STAGE_SCALING.speedPerStage),
    size: 1 + Math.min(STAGE_SCALING.sizeCap, n * STAGE_SCALING.sizePerStage),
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
