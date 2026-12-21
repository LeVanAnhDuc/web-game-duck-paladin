import type { StageDef, TerrainId } from "../../core/types";

/**
 * Citadel, plain, village and mountain (chapter-3 design §4.5). Ly Bi (citadel) and Mai Thuc
 * Loan (plain) each get three stages; the boss fight is at the citadel the gifted hero favours.
 */
const TERRAINS: TerrainId[] = [
  "citadel",
  "plain",
  "village",
  "mountain",
  "citadel",
  "plain",
  "village",
  "mountain",
  "plain",
  "citadel",
];

/** Normal win reward: picks up above chapter 2's last stage (900) and keeps rising. Placeholder. */
const GOLD = [950, 975, 1000, 1025, 1050, 1075, 1100, 1125, 1150, 1200];

const GIAO = "luong_giao";
const CUNG = "luong_cung";
const MAYDA = "luong_mayda";
const THAY = "luong_thaytuong";
const KY = "duong_ky";
const KHIEN = "duong_khien";

/**
 * Enemy pool per stage; a repeated id is a weight. History's order: the Liang alone on 3-1 to
 * 3-3 (Ly Bi, 544), the catapult from 3-2, the Tang horse and shields joining from 3-4 and
 * outnumbering the Liang from 3-8 (Mai Thuc Loan, 722). Tuned with `pnpm sim --chapter 3`
 * over seeds 1-200 (docs/specs/chapter-1/balance-sim.md, lần 6). The catapult is the heavy
 * dial (3-7 read 59% Normal with it in the tripled pool, 94% with one copy), so on 3-2 to
 * 3-5 and 3-7 it comes in through EXTRA, once or twice, instead of three times over.
 */
const POOLS: string[][] = [
  [GIAO, GIAO, CUNG, THAY],
  [GIAO, GIAO, CUNG, THAY],
  [GIAO, GIAO, CUNG, CUNG, THAY, THAY],
  [GIAO, GIAO, CUNG, THAY, KY],
  [GIAO, CUNG, CUNG, THAY, KHIEN, KY],
  [GIAO, CUNG, MAYDA, THAY, KHIEN, KHIEN, KY],
  [GIAO, GIAO, CUNG, KHIEN, KHIEN, KY, KY],
  [GIAO, CUNG, MAYDA, KHIEN, KHIEN, KY, KY, KY],
  [GIAO, CUNG, MAYDA, KHIEN, KHIEN, KY, KY, KY],
  [CUNG, MAYDA, THAY, KHIEN, KHIEN, KY, KY, KY],
];

/**
 * Enemy level per stage at Normal (ADR-0015): 3-1 opens one above chapter 2's middle stage
 * (2-5, level 14) and the curve climbs where the sim asked for it.
 */
const LEVELS = [15, 15, 15, 17, 18, 18, 19, 19, 21, 21];

/** The fine dial, as chapter 2's: extra ids after the tripled pool. */
const EXTRA: string[][] = [[CUNG], [MAYDA], [MAYDA, GIAO], [MAYDA, CUNG], [MAYDA], [], [MAYDA, MAYDA], [GIAO], [MAYDA, GIAO, GIAO], [CUNG]];

/** A stage's pool: POOLS three times, then EXTRA. */
const poolAt = (i: number): string[] => {
  const base = POOLS[i] as string[];
  return [...base, ...base, ...base, ...(EXTRA[i] as string[])];
};

function roundsFor(index: number): [number, number] {
  if (index <= 3) return [3, 5];
  if (index <= 6) return [4, 5];
  return [4, 6];
}

export const stages: StageDef[] = TERRAINS.map((terrain, i): StageDef => {
  const index = i + 1;
  const isBoss = index === 10;
  return {
    id: `c3s${index}`,
    chapter: 3,
    index,
    terrain,
    length: 2700 + Math.round(((index - 1) * 900) / 9),
    rounds: roundsFor(index),
    quotaPerRound: 220 + (index - 1) * 20,
    boss: isBoss,
    enemyPool: poolAt(i),
    eliteId: "duong_douy",
    ...(isBoss ? { bossId: "duong_doho" } : {}),
    goldReward: GOLD[i] as number,
    missions: isBoss ? 2 : 1,
    enemyLevel: LEVELS[i] as number,
  };
});
