import type { StageDef, TerrainId } from "../../core/types";
import { buildChapterStages } from "../stageBuilder";

/**
 * Plain, mountain, village and citadel (chapters-4-5 design §3.2): Quang Trung favours the
 * plain, Le Loi the mountains, three stages each; the boss falls on the plain.
 */
const TERRAINS: TerrainId[] = [
  "plain",
  "mountain",
  "village",
  "citadel",
  "plain",
  "mountain",
  "village",
  "citadel",
  "mountain",
  "plain",
];

/** Normal win reward: picks up above chapter 4's last stage (1500) and keeps rising. Placeholder. */
const GOLD = [1550, 1575, 1600, 1625, 1650, 1675, 1700, 1725, 1750, 1800];

const GIAO = "minh_giao";
const HOATHUONG = "minh_hoathuong";
const TRONG = "minh_tuongtrong";
const KY = "thanh_ky";
const KHIEN = "thanh_khienmay";
const PHAO = "thanh_phao";

/**
 * Enemy pool per stage; a repeated id is a weight. History's order (design §5.5): the Ming alone
 * on 5-1 to 5-3, the Qing riders and rattan shields joining from 5-4, the Qing over half the
 * pool from 5-8. Placeholder until the chapter 5 balance pass (plan Task 9).
 */
const POOLS: string[][] = [
  [GIAO, GIAO, HOATHUONG],
  [GIAO, GIAO, HOATHUONG, TRONG],
  [GIAO, HOATHUONG, HOATHUONG, TRONG],
  [GIAO, HOATHUONG, TRONG, KY, KHIEN],
  [GIAO, HOATHUONG, TRONG, KY, KHIEN],
  [GIAO, HOATHUONG, TRONG, KY, KY, KHIEN],
  [GIAO, HOATHUONG, TRONG, KY, KY, KHIEN, KHIEN],
  [GIAO, HOATHUONG, KY, KY, KHIEN, KHIEN],
  [GIAO, HOATHUONG, TRONG, KY, KY, KHIEN, KHIEN],
  [GIAO, HOATHUONG, KY, KY, KHIEN, KHIEN],
];

/**
 * Enemy level per stage at Normal (ADR-0015): 5-1 opens one above chapter 4's middle stage
 * (4-5, level 22) and climbs to the 30 cap at 5-10; Normal never passes 30 (design §6.1).
 */
const LEVELS = [23, 23, 24, 25, 26, 27, 27, 28, 29, 30];

/**
 * The fine dial, after the tripled pool. The gun is the heavy dial, as chapter 3's catapult:
 * it comes in only here, once a stage, from 5-5.
 */
const EXTRA: string[][] = [[], [], [], [], [PHAO], [PHAO], [PHAO], [PHAO], [PHAO], [PHAO]];

export const stages: StageDef[] = buildChapterStages({
  chapter: 5,
  terrains: TERRAINS,
  gold: GOLD,
  pools: POOLS,
  extra: EXTRA,
  levels: LEVELS,
  eliteId: "thanh_dedoc",
  bossId: "thanh_tongdoc",
  length: { start: 2900, span: 900 },
  quota: { start: 260, step: 20 },
});
