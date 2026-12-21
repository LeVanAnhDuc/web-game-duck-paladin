import type { StageDef, TerrainId } from "../core/types";

/** Everything that differs between two chapters' ten stages; the rest is shared shape. */
export interface ChapterStagesSpec {
  chapter: number;
  /** One terrain per stage (10). */
  terrains: TerrainId[];
  gold: number[];
  /** Enemy pool per stage; the builder triples it, then appends `extra` (the fine dial). */
  pools: string[][];
  extra: string[][];
  levels: number[];
  /** Enemy power per stage (ADR-0018); omitted below the level cap, so stages carry no field. */
  power?: number[];
  eliteId: string;
  bossId: string;
  /** Stage i: start + round(((i - 1) * span) / 9). */
  length: { start: number; span: number };
  /** Stage i: start + (i - 1) * step. */
  quota: { start: number; step: number };
  /** Defaults to chapters 2-5's curve. */
  rounds?: (index: number) => [number, number];
}

function defaultRounds(index: number): [number, number] {
  if (index <= 3) return [3, 5];
  if (index <= 6) return [4, 5];
  return [4, 6];
}

/** A stage's pool: the base pool three times over, then the extra ids. */
function poolAt(spec: ChapterStagesSpec, i: number): string[] {
  const base = spec.pools[i] as string[];
  return [...base, ...base, ...base, ...(spec.extra[i] as string[])];
}

export function buildChapterStages(spec: ChapterStagesSpec): StageDef[] {
  const rounds = spec.rounds ?? defaultRounds;
  return spec.terrains.map((terrain, i): StageDef => {
    const index = i + 1;
    const isBoss = index === 10;
    return {
      id: `c${spec.chapter}s${index}`,
      chapter: spec.chapter,
      index,
      terrain,
      length: spec.length.start + Math.round(((index - 1) * spec.length.span) / 9),
      rounds: rounds(index),
      quotaPerRound: spec.quota.start + (index - 1) * spec.quota.step,
      boss: isBoss,
      enemyPool: poolAt(spec, i),
      eliteId: spec.eliteId,
      ...(isBoss ? { bossId: spec.bossId } : {}),
      goldReward: spec.gold[i] as number,
      missions: isBoss ? 2 : 1,
      enemyLevel: spec.levels[i] as number,
      ...(spec.power ? { enemyPower: spec.power[i] as number } : {}),
    };
  });
}
