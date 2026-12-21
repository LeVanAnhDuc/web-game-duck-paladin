import type { StageDef, TerrainId } from "../../core/types";
import { buildChapterStages } from "../stageBuilder";

/**
 * River, plain, village and mountain (chapters-4-5 design §3.2). Both chapter 4 heroes favour
 * the river, so it gets four stages, the boss fight among them.
 */
const TERRAINS: TerrainId[] = [
  "river",
  "plain",
  "village",
  "mountain",
  "river",
  "plain",
  "village",
  "river",
  "mountain",
  "river",
];

/** Normal win reward: picks up above chapter 3's last stage (1200) and keeps rising. Placeholder. */
const GOLD = [1250, 1275, 1300, 1325, 1350, 1375, 1400, 1425, 1450, 1500];

const THUY = "namhan_thuy";
const THUYEN = "namhan_thuyen";
const TRONG = "namhan_trong";
const KYCUNG = "nguyen_kycung";
const THIETKY = "nguyen_thietky";
const KHIEN = "nguyen_khien";

/**
 * Enemy pool per stage; a repeated id is a weight. History's order: the Southern Han alone on
 * 4-1 to 4-3, the Yuan shields and iron horse joining from 4-4, the horse archers from 4-6,
 * the Yuan over half the pool from 4-8. Placeholder until the chapter 4 balance pass (plan
 * Task 9).
 */
const POOLS: string[][] = [
  [THUY, THUY, TRONG],
  [THUY, THUY, TRONG],
  [THUY, THUY, TRONG, TRONG],
  [THUY, THUY, TRONG, KHIEN, THIETKY],
  [THUY, TRONG, THUYEN, KHIEN, THIETKY],
  [THUY, TRONG, THUYEN, KHIEN, THIETKY, KYCUNG],
  [THUY, THUY, THUYEN, KHIEN, THIETKY, KYCUNG, KYCUNG],
  [THUY, THUYEN, KHIEN, KHIEN, THIETKY, KYCUNG, KYCUNG],
  [THUY, THUYEN, TRONG, KHIEN, THIETKY, THIETKY, KYCUNG, KYCUNG],
  [THUY, TRONG, THUYEN, KHIEN, KHIEN, THIETKY, KYCUNG, KYCUNG],
];

/**
 * Enemy level per stage at Normal (ADR-0015): 4-1 opens at chapter 3's middle stage (3-5,
 * level 18) and climbs to 26 (design §6.1).
 */
const LEVELS = [18, 19, 19, 20, 22, 22, 23, 24, 25, 26];

/**
 * The fine dial, as chapter 3's: extra ids after the tripled pool. The war junk is the heavy
 * dial, as chapter 3's catapult: it comes in here, once, before it joins the pools.
 */
const EXTRA: string[][] = [[], [THUYEN], [THUYEN], [THUYEN], [], [], [], [THUY], [THUYEN], [KYCUNG]];

export const stages: StageDef[] = buildChapterStages({
  chapter: 4,
  terrains: TERRAINS,
  gold: GOLD,
  pools: POOLS,
  extra: EXTRA,
  levels: LEVELS,
  eliteId: "nguyen_vanho",
  bossId: "nguyen_nguyensoai",
  length: { start: 2800, span: 900 },
  quota: { start: 240, step: 20 },
});
