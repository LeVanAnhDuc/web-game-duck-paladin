import type { StageDef, TerrainId } from "../../core/types";
import { buildChapterStages } from "../stageBuilder";

const TERRAINS: TerrainId[] = [
  "village",
  "plain",
  "bamboo",
  "plain",
  "mountain",
  // the second village stage became the river (spec 5.12, settings-drops-river design.md):
  // neither chapter 1 hero favours either terrain, so no stage's buff, and no win rate, moves
  "river",
  "bamboo",
  "mountain",
  "plain",
  "mountain",
];

/**
 * Normal win reward per stage. Sized so the expected profile (src/sim/expectedProfile.ts:
 * each stage cleared REPLAY_FACTOR = 2 times, gold spent as it arrives) unlocks every
 * common unit and still levels its army about one level per stage, without grinding.
 * Rises fastest early, when each shop visit also pays for an unlock.
 */
const GOLD = [150, 250, 300, 350, 425, 475, 500, 525, 550, 600];

const P5 = ["an_giao", "an_cung", "an_khien", "an_chienxa", "an_phuthuy"];
const P6 = [...P5, "an_thuchien"];

/**
 * Enemy pool per stage. The AI picks uniformly from the list, so a repeated id is a
 * weight. The extra weights are each stage's difficulty dial, searched with `pnpm sim`
 * against the win-rate bands (docs/specs/chapter-1/balance-sim.md). an_cung is the
 * deadliest monster for the cheap-spear army a normal player fields and an_khien the
 * mildest; past that one extra id moves a stage by 10-30 points, not always the way its
 * stats suggest, so treat these as tuned rather than designed. Stage 7 has no an_phuthuy:
 * the 900-gold drum unlock just before it leaves the army a stage of levels behind.
 */
const POOLS: string[][] = [
  ["an_giao", "an_giao", "an_giao", "an_khien", "an_cung"],
  ["an_giao", "an_cung", "an_khien"],
  P6,
  [...P5, "an_cung", "an_cung", "an_phuthuy", "an_khien"],
  [...P5, ...P5, "an_cung", "an_khien", "an_khien"],
  [...P6, ...P6, "an_cung", "an_khien", "an_khien"],
  ["an_giao", "an_cung", "an_khien", "an_chienxa", "an_thuchien"],
  [...P6, ...P6, ...P6, "an_cung"],
  [...P6, "an_giao", "an_cung", "an_cung", "an_cung", "an_khien", "an_phuthuy"],
  [...P6, "an_khien", "an_khien"],
];

/**
 * Enemy level per stage at Normal (ADR-0012): drives the monsters' stats and, from level 8,
 * their skills. Starts at 3 so Easy (-2) still has a level to give on stage 1.
 */
const LEVELS = [3, 3, 5, 6, 7, 8, 9, 9, 10, 10];

/**
 * The fine dial (lần 5): the pool above three times over, plus these ids. One more an_cung
 * (harder) or an_khien (milder) in a pool of 15-60 moves Normal by a few points, where one
 * enemy level moves it by 15-20. Searched over seeds 1-200 (the balance gate).
 */
const EXTRA: string[][] = [["an_khien"], [], [], [], [], ["an_khien", "an_khien"], [], ["an_cung"], ["an_khien"], ["an_khien", "an_khien", "an_khien"]];

function roundsFor(index: number): [number, number] {
  if (index <= 3) return [3, 4];
  if (index <= 6) return [3, 5];
  return [4, 6];
}

export const stages: StageDef[] = buildChapterStages({
  chapter: 1,
  terrains: TERRAINS,
  gold: GOLD,
  pools: POOLS,
  extra: EXTRA,
  levels: LEVELS,
  eliteId: "an_tinhnhue",
  bossId: "an_tuong",
  length: { start: 2400, span: 800 },
  quota: { start: 120, step: 20 },
  rounds: roundsFor,
});
