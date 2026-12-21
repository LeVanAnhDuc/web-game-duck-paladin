import type { StageDef, TerrainId } from "../../core/types";
import { buildChapterStages } from "../stageBuilder";

/**
 * Village, plain, mountain, river and citadel (chapter-7 design §3): the rising starts in Duong
 * Lam's village, comes down onto the plain and follows the Red River to Tong Binh's citadel,
 * where the boss falls. Phung Hung favours the village (three stages, all at most 3500 px, the
 * longest village stage the scenery budget has measured), Khuc Thua Du the plain (two).
 */
const TERRAINS: TerrainId[] = [
  "village",
  "plain",
  "village",
  "mountain",
  "village",
  "river",
  "plain",
  "river",
  "citadel",
  "citadel",
];

/** Normal win reward: picks up above chapter 6's last stage (2100) and keeps rising. */
const GOLD = [2150, 2175, 2200, 2225, 2250, 2275, 2300, 2325, 2350, 2400];

const GIAO = "annam_giao";
const CUNG = "annam_cung";
const GIAPSI = "annam_giapsi";
const TRONG = "annam_trong";
const KY = "annam_ky";
const LAUTEN = "annam_lauten";

/**
 * Enemy pool per stage; a repeated id is a weight. Design §3's order: spears and bows from 7-1,
 * the armoured men from 7-2, the drummers from 7-3, the riders from 7-4. The bows sit in every
 * base pool (owner ruling: a ranged foe from 7-1). Tuned in Task 5 (balance-sim.md lần 10):
 * at level 30 a pool of bows alone is a cliff (7-1 `[giao, cung x4]` reads Hard 6% at Normal
 * 77%), and the spread from Easy to Hard narrows only with a mixed pool. So the spears come in
 * by weight, and the arrow tower is the hard dial: exactly one copy through EXTRA on every stage
 * (two on 7-7), never in a base pool, where its three copies sank the stages to Normal 8-27%.
 */
/** The base pool of each stage, before the builder triples it and appends `EXTRA`. */
export const POOLS: string[][] = [
  [GIAO, GIAO, GIAO, GIAO, GIAO, CUNG, CUNG, CUNG, CUNG],
  [GIAO, GIAO, CUNG, CUNG, CUNG, CUNG],
  [GIAO, GIAO, GIAO, GIAO, CUNG, CUNG, CUNG, CUNG, CUNG, TRONG],
  [GIAO, GIAO, GIAO, CUNG, CUNG, CUNG, CUNG, TRONG],
  [CUNG, CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, TRONG],
  [GIAO, GIAO, GIAO, CUNG, CUNG, CUNG, CUNG, GIAPSI, KY],
  [GIAO, GIAO, CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, TRONG],
  [GIAO, GIAO, GIAO, GIAO, CUNG, CUNG, CUNG, CUNG, GIAPSI, KY],
  [CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, KY, TRONG],
  [GIAO, CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, KY],
];

/**
 * Every stage at Normal sits at the level cap (ADR-0017): the step up past it is enemy power
 * (ADR-0018), 7-1 exactly 1, so 7-1 meets 6-10's strength and the chapter climbs from there.
 */
const LEVELS = [30, 30, 30, 30, 30, 30, 30, 30, 30, 30];

/** Enemy power per stage (ADR-0018, design §5): Task 5 kept the starting array. */
const POWER = [1.0, 1.02, 1.03, 1.05, 1.06, 1.08, 1.09, 1.11, 1.12, 1.14];

/** The fine dial, after the tripled pool: one copy of each id. */
const EXTRA: string[][] = [
  [LAUTEN],
  [GIAPSI, LAUTEN, GIAO],
  [GIAPSI, LAUTEN],
  [GIAPSI, KY, LAUTEN],
  [LAUTEN],
  [LAUTEN, TRONG],
  [LAUTEN, LAUTEN],
  [LAUTEN],
  [LAUTEN, CUNG],
  [TRONG, LAUTEN],
];

export const stages: StageDef[] = buildChapterStages({
  chapter: 7,
  terrains: TERRAINS,
  gold: GOLD,
  pools: POOLS,
  extra: EXTRA,
  levels: LEVELS,
  power: POWER,
  eliteId: "annam_tuong",
  bossId: "annam_doho",
  length: { start: 3100, span: 900 },
  quota: { start: 300, step: 20 },
});
