import type { StageDef, TerrainId } from "../../core/types";
import { buildChapterStages } from "../stageBuilder";

/**
 * Citadel, river, mountain and plain (chapter-6 design §3): the war opens at Ung Chau's
 * citadel, holds the Nhu Nguyet river with Chi Lang's mountains between, and the boss falls on
 * the river. Ly Thuong Kiet favours the river (three stages), Le Hoan the mountains (two).
 */
const TERRAINS: TerrainId[] = [
  "citadel",
  "river",
  "citadel",
  "mountain",
  "plain",
  "river",
  "mountain",
  "plain",
  "citadel",
  "river",
];

/** Normal win reward: picks up above chapter 5's last stage (1800) and keeps rising. */
const GOLD = [1850, 1875, 1900, 1925, 1950, 1975, 2000, 2025, 2050, 2100];

const GIAO = "tong_giao";
const NO = "tong_no";
const THUYEN = "tong_thuyen";
const KHIEN = "tong_khien";
const KY = "tong_ky";
const SANGNO = "tong_sangno";

/**
 * Enemy pool per stage; a repeated id is a weight. Design §3's order: spears and crossbows
 * from 6-1, the war boats from 6-2 on river stages only, the big shields from 6-3, the riders
 * from 6-4. A ranged foe in every stage (owner ruling 2026-12-21). The crossbows' share is the
 * dial: every melee id (spear, shield, rider) makes a stage easier for the bot, so shields and
 * riders mostly come in once through EXTRA. The bed crossbow comes in once through EXTRA from
 * 6-2, earlier than design §3 planned: a crossbow-only stage on the compressed curve reads
 * Easy 99% at an in-band Normal, and the bed crossbow's slow, splashing bolt is what brings
 * Easy under 97% (design §5). In the base pool from 6-5. Tuned with `pnpm sim 200 --chapter 6`
 * (docs/specs/chapter-1/balance-sim.md, lần 9).
 */
/** The base pool of each stage, before the builder triples it and appends `EXTRA`. */
export const POOLS: string[][] = [
  [GIAO, NO, NO, NO, NO],
  [GIAO, GIAO, NO, NO, NO, NO],
  [GIAO, GIAO, NO, NO, NO, NO, NO],
  [GIAO, NO, NO, NO, NO],
  [NO, NO, NO, NO, NO, NO, KHIEN, KY, SANGNO],
  [NO, NO, NO, THUYEN, THUYEN],
  [NO, NO, NO, NO, KHIEN, KY],
  [NO, NO, NO, NO, NO, KHIEN, KY, SANGNO],
  [NO, NO, NO, NO, KHIEN, KY, KY, SANGNO],
  [NO, NO, THUYEN, THUYEN, KHIEN, KY, KY, SANGNO],
];

/**
 * Enemy level per stage at Normal (ADR-0015, ADR-0017): 6-1 opens at chapter 5's middle stage
 * (5-5, level 25) and reaches the 30 cap at 6-9; Normal never passes 30. Start for Task 5.
 */
const LEVELS = [25, 26, 26, 27, 28, 28, 29, 29, 30, 30];

/**
 * The fine dial, after the tripled pool: one copy of each id. The war boats of 6-2, the
 * shield of 6-3, the shields and riders of 6-4 and 6-6 (with two spears on 6-6), two more
 * riders on 6-9, the bed crossbow on 6-2 to 6-4, 6-6 and 6-7.
 */
const EXTRA: string[][] = [
  [],
  [THUYEN, THUYEN, SANGNO],
  [KHIEN, SANGNO],
  [KHIEN, KY, SANGNO],
  [],
  [KHIEN, KY, SANGNO, GIAO, GIAO],
  [SANGNO, SANGNO],
  [],
  [KY, KY],
  [],
];

export const stages: StageDef[] = buildChapterStages({
  chapter: 6,
  terrains: TERRAINS,
  gold: GOLD,
  pools: POOLS,
  extra: EXTRA,
  levels: LEVELS,
  eliteId: "tong_tuong",
  bossId: "tong_chutuong",
  length: { start: 3000, span: 900 },
  quota: { start: 280, step: 20 },
});
