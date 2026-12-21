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
 * from 6-4, the bed crossbow from 6-6 (EXTRA first, in the base pool from 6-8, as chapter 5's
 * gun). A ranged foe in every stage (owner ruling 2026-12-21). Starting pools for Task 5.
 */
const POOLS: string[][] = [
  [GIAO, GIAO, NO, NO, NO],
  [GIAO, NO, NO, THUYEN, THUYEN],
  [GIAO, NO, NO, NO, KHIEN],
  [GIAO, NO, NO, NO, KHIEN, KY],
  [GIAO, NO, NO, NO, KHIEN, KY, KY],
  [GIAO, NO, NO, THUYEN, THUYEN, KHIEN, KY, KY],
  [GIAO, NO, NO, NO, KHIEN, KY, KY],
  [NO, NO, NO, KHIEN, KY, KY, KY, SANGNO],
  [NO, NO, NO, KHIEN, KY, KY, KY, SANGNO],
  [NO, NO, THUYEN, THUYEN, KHIEN, KY, KY, SANGNO],
];

/**
 * Enemy level per stage at Normal (ADR-0015, ADR-0017): 6-1 opens at chapter 5's middle stage
 * (5-5, level 25) and reaches the 30 cap at 6-9; Normal never passes 30. Start for Task 5.
 */
const LEVELS = [25, 26, 26, 27, 28, 28, 29, 29, 30, 30];

/** The fine dial, after the tripled pool: the bed crossbow passes through on 6-6 and 6-7. */
const EXTRA: string[][] = [[], [], [], [], [], [SANGNO], [SANGNO, NO], [], [], []];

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
