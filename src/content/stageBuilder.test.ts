import { describe, expect, it } from "vitest";
import type { TerrainId } from "../core/types";
import { buildChapterStages } from "./stageBuilder";

const terrains: TerrainId[] = Array.from({ length: 10 }, () => "plain");
const pools = Array.from({ length: 10 }, (_, i) => [`a${i}`, `b${i}`]);
const extra = Array.from({ length: 10 }, (_, i) => [`x${i}`]);

const built = buildChapterStages({
  chapter: 9,
  terrains,
  gold: Array.from({ length: 10 }, (_, i) => 100 + i),
  pools,
  extra,
  levels: Array.from({ length: 10 }, (_, i) => 5 + i),
  eliteId: "elite",
  bossId: "boss",
  length: { start: 1000, span: 900 },
  quota: { start: 50, step: 10 },
});

describe("buildChapterStages", () => {
  it("builds ten stages with a boss on 10", () => {
    expect(built.map((s) => s.id)).toEqual(Array.from({ length: 10 }, (_, i) => `c9s${i + 1}`));
    const p3 = pools[2] as string[];
    expect(built[2]?.enemyPool).toEqual([...p3, ...p3, ...p3, "x2"]);
    const last = built[9];
    expect(last?.boss).toBe(true);
    expect(last?.bossId).toBe("boss");
    expect(last?.missions).toBe(2);
    for (const s of built.slice(0, 9)) {
      expect(s.bossId).toBeUndefined();
      expect(s.boss).toBe(false);
      expect(s.missions).toBe(1);
    }
    expect(last?.length).toBe(1900);
    expect(last?.quotaPerRound).toBe(140);
    expect(built[0]?.length).toBe(1000);
    expect(built[2]?.rounds).toEqual([3, 5]);
    expect(built[5]?.rounds).toEqual([4, 5]);
    expect(built[6]?.rounds).toEqual([4, 6]);
  });

  it("uses a custom rounds function when given", () => {
    const b = buildChapterStages({ ...{ chapter: 9, terrains, gold: Array(10).fill(1), pools, extra, levels: Array(10).fill(1), eliteId: "e", bossId: "b", length: { start: 1, span: 9 }, quota: { start: 1, step: 1 } }, rounds: () => [1, 2] });
    expect(b[4]?.rounds).toEqual([1, 2]);
  });
});
