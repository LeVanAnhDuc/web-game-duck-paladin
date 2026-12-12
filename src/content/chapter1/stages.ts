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

function poolFor(index: number): string[] {
  const pool = ["an_giao", "an_cung"];
  if (index >= 3) pool.push("an_khien");
  if (index >= 4) pool.push("an_chienxa");
  if (index >= 5) pool.push("an_phuthuy");
  if (index >= 7) pool.push("an_thuchien");
  return pool;
}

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
    quotaPerRound: 120 + (index - 1) * 20,
    boss: isBoss,
    enemyPool: poolFor(index),
    eliteId: "an_tinhnhue",
    ...(isBoss ? { bossId: "an_tuong" } : {}),
    goldReward: GOLD[i] as number,
    missions: isBoss ? 2 : 1,
    ...(isBoss ? { drops: BOSS_DROPS } : {}),
  };
});
