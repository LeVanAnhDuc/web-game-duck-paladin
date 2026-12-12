import type { DropEntry, StageDef, TerrainId } from "../../core/types";

const TERRAINS: TerrainId[] = [
  "village",
  "plain",
  "bamboo",
  "plain",
  "mountain",
  "village",
  "bamboo",
  "mountain",
  "plain",
  "mountain",
];

const GOLD = [60, 80, 100, 120, 140, 160, 180, 200, 225, 250];

const P5 = ["an_giao", "an_cung", "an_khien", "an_chienxa", "an_phuthuy"];
const P6 = [...P5, "an_thuchien"];

/**
 * Enemy pool per stage. The AI picks uniformly from the list, so a repeated id is a
 * weight. Tuned with `pnpm sim` (docs/specs/chapter-1/balance-sim.md): giao + cung is the
 * deadliest mix for the cheap-spear army a normal player fields, so early stages dilute
 * it with an_khien, plain stages (hero terrain buff) get extra giao + cung weight, and the
 * boss stage extra an_khien so the boss, not the escort, is the wall.
 */
const POOLS: string[][] = [
  ["an_giao", "an_giao", "an_khien", "an_cung"],
  ["an_giao", "an_cung", "an_khien"],
  ["an_giao", "an_cung", "an_khien", "an_chienxa"],
  [...P5, "an_giao", "an_cung"],
  P5,
  P6,
  P6,
  P5,
  [...P6, "an_giao", "an_cung"],
  [...P6, "an_khien", "an_khien"],
];

/** The boss stage runs longer rounds so the army is built up before the boss walks out. */
const BOSS_QUOTA_PER_ROUND = 360;

function roundsFor(index: number): [number, number] {
  if (index <= 3) return [3, 4];
  if (index <= 6) return [3, 5];
  return [4, 6];
}

const BOSS_DROPS: DropEntry[] = [
  ...["hoi_mau", "mua_ten", "khien", "com_nam", "sam_set", "trong_tran"].map(
    (defId): DropEntry => ({ kind: "skill", defId, plus: [0, 2], weight: 1 }),
  ),
  ...["giap_sat", "kiem_dong", "ngoc_trai", "bao_gao", "bua_ho_menh", "cung_dai"].map(
    (defId): DropEntry => ({ kind: "item", defId, plus: [0, 2], weight: 1 }),
  ),
];

export const stages: StageDef[] = TERRAINS.map((terrain, i): StageDef => {
  const index = i + 1;
  const isBoss = index === 10;
  return {
    id: `c1s${index}`,
    chapter: 1,
    index,
    terrain,
    length: 2400 + Math.round(((index - 1) * 800) / 9),
    rounds: roundsFor(index),
    quotaPerRound: isBoss ? BOSS_QUOTA_PER_ROUND : 120 + (index - 1) * 20,
    boss: isBoss,
    enemyPool: [...(POOLS[i] as string[])],
    eliteId: "an_tinhnhue",
    ...(isBoss ? { bossId: "an_tuong" } : {}),
    goldReward: GOLD[i] as number,
    missions: isBoss ? 2 : 1,
    ...(isBoss ? { drops: BOSS_DROPS } : {}),
  };
});
