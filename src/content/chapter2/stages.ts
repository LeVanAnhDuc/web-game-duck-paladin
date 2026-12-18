import type { StageDef, TerrainId } from "../../core/types";
import { buildChapterStages } from "../stageBuilder";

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

/**
 * Enemy level per stage at Normal (ADR-0015): 2-1 opens one above chapter 1's middle stage,
 * then the curve jumps to where the level-30 profile is (lần 6: at 7..16 the first six stages
 * read 92-99% Normal, the expected Giong being level 17-22).
 */
const LEVELS = [8, 12, 13, 14, 14, 14, 14, 15, 15, 16];

/**
 * The fine dial: the pool above three times over, plus these crossbows. Searched over seeds
 * 1-200 (the balance gate) in lần 5, and again for 2-1 and 2-7 on the lần 6 levels.
 */
const NO = "han_no";
const EXTRA: string[][] = [[NO, NO], [NO, NO], [], [NO, NO], [NO, NO, NO, NO], [NO, NO], [NO, NO], [NO, NO, NO, NO], [NO, NO, NO, NO], [NO, NO, NO, NO]];

export const stages: StageDef[] = buildChapterStages({
  chapter: 2,
  terrains: TERRAINS,
  gold: GOLD,
  pools: POOLS,
  extra: EXTRA,
  levels: LEVELS,
  eliteId: "han_hieuuy",
  bossId: "han_thaithu",
  length: { start: 2600, span: 900 },
  quota: { start: 200, step: 20 },
});
