import type { StageDef, TerrainId } from "../../core/types";

/**
 * Village, plain, mountain and river (chapters-2-5 design §2). Hai Ba Trung (plain) and
 * Ba Trieu (mountain) each get three stages, the boss fight at Me Linh is on the plain the
 * gifted hero favours, and the Han tower ships come up the river twice.
 */
const TERRAINS: TerrainId[] = [
  "village",
  "plain",
  "mountain",
  "river",
  "plain",
  "mountain",
  "village",
  "river",
  "mountain",
  "plain",
];

/** Normal win reward: picks up just above chapter 1's last stage (600) and keeps rising. */
const GOLD = [650, 675, 700, 725, 750, 775, 800, 825, 850, 900];

const ALL6 = ["han_kich", "han_no", "han_khien", "han_ky", "han_thuy", "han_quansai"];

/**
 * Enemy pool per stage; a repeated id is a weight. Tuned with `pnpm sim` against the same
 * win-rate bands as chapter 1 (docs/specs/chapter-1/balance-sim.md, chapter 2 table).
 * Pools were searched one id at a time around a base army, under the cards-wave sim (card
 * offers per battle seed); the tower ship (han_thuy) is the heavy dial from stage 4 on.
 */
const POOLS: string[][] = [
  ["han_no", "han_khien", "han_khien"],
  ["han_kich", "han_kich", "han_no", "han_no", "han_khien", "han_ky", "han_quansai"],
  ["han_kich", "han_kich", "han_kich", "han_no", "han_no", "han_no", "han_ky", "han_ky", "han_quansai", "han_khien", "han_khien", "han_khien"],
  ["han_kich", "han_no", "han_khien", "han_khien", "han_ky", "han_thuy"],
  ["han_kich", "han_no", "han_no", "han_khien", "han_ky"],
  ["han_kich", "han_kich", "han_no", "han_khien", "han_ky", "han_quansai", "han_quansai", "han_thuy"],
  ["han_kich", "han_kich", "han_no", "han_khien", "han_ky", "han_quansai", "han_thuy"],
  ["han_kich", "han_no", "han_khien", "han_khien", "han_ky", "han_thuy", "han_thuy", "han_quansai"],
  ["han_kich", "han_kich", "han_no", "han_khien", "han_khien", "han_khien", "han_thuy", "han_thuy", "han_thuy", "han_quansai"],
  ["han_kich", "han_no", "han_khien", "han_thuy", "han_thuy", "han_thuy", "han_quansai", "han_quansai"],
];

/** Enemy level per stage at Normal: starts at chapter 1's middle and climbs about +1 a stage (ADR-0015). */
const LEVELS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

/**
 * The fine dial (lần 5): the pool above three times over, plus these crossbows. Searched over
 * seeds 1-200 (the balance gate) once the levels were spread one per stage.
 */
const NO = "han_no";
const EXTRA: string[][] = [[], [NO, NO], [], [NO, NO], [NO, NO, NO, NO], [NO, NO], [NO, NO, NO], [NO, NO, NO, NO], [NO, NO, NO, NO], [NO, NO, NO, NO]];

/** A stage's pool: POOLS three times, then EXTRA. */
const poolAt = (i: number): string[] => {
  const base = POOLS[i] as string[];
  return [...base, ...base, ...base, ...(EXTRA[i] as string[])];
};

function roundsFor(index: number): [number, number] {
  if (index <= 3) return [3, 5];
  if (index <= 6) return [4, 5];
  return [4, 6];
}

export const stages: StageDef[] = TERRAINS.map((terrain, i): StageDef => {
  const index = i + 1;
  const isBoss = index === 10;
  return {
    id: `c2s${index}`,
    chapter: 2,
    index,
    terrain,
    length: 2600 + Math.round(((index - 1) * 900) / 9),
    rounds: roundsFor(index),
    quotaPerRound: 200 + (index - 1) * 20,
    boss: isBoss,
    enemyPool: poolAt(i),
    eliteId: "han_hieuuy",
    ...(isBoss ? { bossId: "han_thaithu" } : {}),
    goldReward: GOLD[i] as number,
    missions: isBoss ? 2 : 1,
    enemyLevel: LEVELS[i] as number,
  };
});
