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

/**
 * Normal win reward: picks up above chapter 4's last stage (1500) and keeps rising. Kept from the
 * content pass: the expected profile is at the level cap (30) from 5-6 either way.
 */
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
 * pool from 5-8. The fire lances' share is the dial (owner ruling 2026-12-21); the rattan shield
 * is one copy at most, since a heavy shield weight let the gun and the reflect hold the bot's
 * melee stream off for 600 s (timeouts). On the compressed curve (ADR-0017) the riders and the
 * shield mostly come in once through EXTRA: each rider or shield copy in the base pool made a
 * stage easier, and the drummer is kept in every pool because without it Easy read 100%. Tuned with
 * `pnpm sim 200 --chapter 5` (docs/specs/chapter-1/balance-sim.md, lần 8 and lần 9).
 */
/** The base pool of each stage, before the builder triples it and appends `EXTRA`. */
export const POOLS: string[][] = [
  [GIAO, TRONG, HOATHUONG, HOATHUONG, HOATHUONG, HOATHUONG, HOATHUONG, HOATHUONG],
  [GIAO, TRONG, HOATHUONG, HOATHUONG, HOATHUONG],
  [GIAO, TRONG, HOATHUONG, HOATHUONG],
  [GIAO, TRONG, HOATHUONG, HOATHUONG, HOATHUONG, HOATHUONG, HOATHUONG],
  [TRONG, HOATHUONG, HOATHUONG, HOATHUONG],
  [GIAO, TRONG, HOATHUONG, HOATHUONG, HOATHUONG, KY, KHIEN],
  [GIAO, GIAO, TRONG, HOATHUONG, HOATHUONG, HOATHUONG, KY, KHIEN],
  [TRONG, HOATHUONG, HOATHUONG, HOATHUONG, KY, KY, KY, KY, PHAO],
  [TRONG, HOATHUONG, HOATHUONG, HOATHUONG, KY, KY, KY, KY, PHAO],
  [TRONG, HOATHUONG, HOATHUONG, HOATHUONG, KY, KY, KY, KHIEN, PHAO],
];

/**
 * Enemy level per stage at Normal (ADR-0015, compressed by ADR-0017): 5-1 opens at chapter 4's
 * middle (4-5/4-6, levels 21-22) and the chapter ends at 28, leaving 29-30 to chapter 6. Normal never
 * passes 30 (design §6.1). 5-4 stays at 23: at 24 no pool held Normal under 80% with Hard over
 * 25% (lần 9).
 */
const LEVELS = [22, 22, 23, 23, 25, 25, 26, 27, 27, 28];

/**
 * The fine dial, after the tripled pool. The gun is the heavy dial, as chapter 3's catapult:
 * once a stage through here on 5-5 to 5-7, then in the base pool (three copies) from 5-8 with
 * one more copy here.
 */
const EXTRA: string[][] = [
  [GIAO],
  [],
  [HOATHUONG],
  [KY, KHIEN, GIAO],
  [KY, KHIEN, PHAO],
  [PHAO],
  [PHAO, GIAO],
  [PHAO, KY, KY],
  [PHAO, KY, KY],
  [PHAO],
];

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
