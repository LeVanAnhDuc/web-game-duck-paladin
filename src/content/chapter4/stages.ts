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

/**
 * Normal win reward: picks up above chapter 3's last stage (1200) and keeps rising. Kept from
 * the content pass: Gióng is 26-28 through the chapter and every cell sits in its band with it
 * (balance-sim.md, lần 8).
 */
const GOLD = [1250, 1275, 1300, 1325, 1350, 1375, 1400, 1425, 1450, 1500];

const THUY = "namhan_thuy";
const THUYEN = "namhan_thuyen";
const TRONG = "namhan_trong";
const KYCUNG = "nguyen_kycung";
const THIETKY = "nguyen_thietky";
const KHIEN = "nguyen_khien";

/**
 * Enemy pool per stage; a repeated id is a weight. History's order: the Southern Han alone on
 * 4-1 to 4-3, the Yuan shields and iron horse joining from 4-4, the horse archers from 4-5,
 * the Yuan over half the pool from 4-8. The ranged share is the dial: melee-only pools read
 * 100% at any level up to 30, so the crossbow junk is in every stage from 4-1 (owner ruling
 * 2026-12-21). From 4-4 the shields and iron horse come in through EXTRA only: on the
 * compressed curve (ADR-0017) each copy in the base pool lifted Normal past 80%. Tuned with
 * `pnpm sim 200 --chapter 4` (docs/specs/chapter-1/balance-sim.md, lần 8 and lần 9).
 */
/** The base pool of each stage, before the builder triples it and appends `EXTRA`. */
export const POOLS: string[][] = [
  [THUY, TRONG, THUYEN, THUYEN],
  [THUY, TRONG, THUYEN, THUYEN, THUYEN],
  [THUY, TRONG, THUYEN, THUYEN],
  [TRONG, THUYEN, THUYEN, THUYEN],
  [TRONG, THUYEN, THUYEN, THUYEN, KYCUNG],
  [TRONG, THUYEN, THUYEN, THUYEN, THUYEN, THUYEN, KYCUNG, KYCUNG],
  [TRONG, THUYEN, THUYEN, KYCUNG, KYCUNG],
  [TRONG, THUYEN, THUYEN, KYCUNG, KYCUNG, KYCUNG],
  [TRONG, THUYEN, THUYEN, KYCUNG, KYCUNG, KYCUNG],
  [TRONG, THUYEN, THUYEN, KYCUNG, KYCUNG, KYCUNG],
];

/**
 * Enemy level per stage at Normal (ADR-0015, compressed by ADR-0017): 4-1 opens at chapter 3's
 * middle stage (3-5, level 18) and the chapter ends at 25 so chapter 6 fits under the cap of 30.
 * Difficulty past the compressed curve comes from pools and EXTRA, retuned in the chapter 6 plan.
 */
const LEVELS = [18, 19, 19, 20, 21, 22, 23, 24, 25, 25];

/** The fine dial, as chapter 3's: extra ids after the tripled pool. */
const EXTRA: string[][] = [
  [TRONG],
  [],
  [THUY, TRONG],
  [KHIEN, KHIEN, THIETKY, THUYEN, THUYEN],
  [KHIEN, KHIEN, THIETKY],
  [KHIEN, THIETKY],
  [KHIEN, THIETKY, THUY],
  [KHIEN, KHIEN, THIETKY, THIETKY, KYCUNG],
  [KHIEN, KHIEN, THIETKY, THIETKY, KYCUNG],
  [KHIEN, KHIEN, THIETKY],
];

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
