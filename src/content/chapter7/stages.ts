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
 * the armoured men from 7-2, the drummers from 7-3, the riders from 7-4, the arrow tower in the
 * base pool from 7-5. The bows sit in every base pool (owner ruling: a ranged foe from 7-1).
 * As chapter 6, the melee ids make a stage easier for the bot, so most come in once through
 * EXTRA, and the arrow tower comes in early through EXTRA (chapter 6's lesson: a bow-only stage
 * on a flat curve reads Easy too high). Starting values for Task 5.
 */
/** The base pool of each stage, before the builder triples it and appends `EXTRA`. */
export const POOLS: string[][] = [
  [GIAO, CUNG, CUNG, CUNG, CUNG],
  [GIAO, GIAO, CUNG, CUNG, CUNG, CUNG],
  [GIAO, CUNG, CUNG, CUNG, CUNG, TRONG],
  [GIAO, CUNG, CUNG, CUNG, CUNG, TRONG],
  [CUNG, CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, TRONG, LAUTEN],
  [CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, LAUTEN],
  [CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, TRONG],
  [CUNG, CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, LAUTEN],
  [CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, KY, TRONG, LAUTEN],
  [CUNG, CUNG, CUNG, CUNG, GIAPSI, KY, KY, LAUTEN],
];

/**
 * Every stage at Normal sits at the level cap (ADR-0017): the step up past it is enemy power
 * (ADR-0018), 7-1 exactly 1, so 7-1 meets 6-10's strength and the chapter climbs from there.
 */
const LEVELS = [30, 30, 30, 30, 30, 30, 30, 30, 30, 30];

/** Enemy power per stage (ADR-0018, design §5). Start for Task 5. */
const POWER = [1.0, 1.02, 1.03, 1.05, 1.06, 1.08, 1.09, 1.11, 1.12, 1.14];

/** The fine dial, after the tripled pool: one copy of each id. */
const EXTRA: string[][] = [
  [],
  [GIAPSI, LAUTEN],
  [GIAPSI, LAUTEN],
  [GIAPSI, KY, LAUTEN],
  [],
  [GIAO, GIAO, TRONG],
  [LAUTEN, LAUTEN],
  [TRONG],
  [],
  [TRONG],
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
