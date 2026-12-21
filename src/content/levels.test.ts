import { describe, expect, it } from "vitest";
import { content } from "./index";
import { LEVEL } from "../core/balance";
import { chapterList } from "../core/campaign";
import { enemyLevelMultiplier } from "../core/stats";
import type { StageDef } from "../core/types";

/** A chapter's stages, in stage order. */
const stagesOf = (chapter: number): StageDef[] =>
  content.stages.filter((s) => s.chapter === chapter).sort((a, b) => a.index - b.index);

/** Enemy levels of a chapter's stages, in stage order. */
const levelsOf = (chapter: number): number[] => stagesOf(chapter).map((s) => s.enemyLevel ?? 0);

/** A stage's enemy strength E (ADR-0018): the level multiplier times the stage's enemy power. */
const strengthOf = (stage: StageDef): number =>
  enemyLevelMultiplier(stage.enemyLevel ?? 1).hpAtk * (stage.enemyPower ?? 1);

/** A chapter past the cap: every Normal level at LEVEL.max. */
const flatAtCap = (levels: number[]): boolean => levels.every((l) => l === LEVEL.max);

const EPS = 1e-9;
/** One level of the curve near the cap, in strength (ADR-0018). */
const MID_TOLERANCE = 0.06;

const chapterIds = (): number[] => chapterList(content).map((ch) => ch.id);
/** Consecutive chapter pairs [N, N+1]. */
const pairs = (): [number, number][] => {
  const ids = chapterIds();
  return ids.slice(0, -1).map((id, i): [number, number] => [id, ids[i + 1] as number]);
};
const mid = <T>(xs: T[]): T => xs[Math.ceil(xs.length / 2) - 1] as T;

describe("enemy levels (FR-56, ADR-0015, ADR-0018)", () => {
  it("every Normal enemy level is between 3 and LEVEL.max", () => {
    for (const id of chapterIds()) {
      const levels = levelsOf(id);
      expect(levels.length, `chapter ${id} has stages`).toBeGreaterThan(0);
      for (const l of levels) {
        expect(l, `chapter ${id} floor`).toBeGreaterThanOrEqual(3);
        expect(l, `chapter ${id} cap`).toBeLessThanOrEqual(LEVEL.max);
      }
    }
  });

  it("chapters below the cap follow the overlapping level rule", () => {
    for (const id of chapterIds()) {
      const levels = levelsOf(id);
      if (flatAtCap(levels)) continue;
      for (let j = 1; j < levels.length; j++) {
        expect(levels[j], `chapter ${id} stage ${j + 1}`).toBeGreaterThanOrEqual(levels[j - 1] as number);
      }
    }
    for (const [n, next] of pairs()) {
      const cur = levelsOf(n);
      const nxt = levelsOf(next);
      if (flatAtCap(nxt)) continue;
      const m = mid(cur);
      const first = nxt[0] as number;
      expect(first, `chapter ${next} opens near chapter ${n}'s middle`).toBeGreaterThanOrEqual(m - 1);
      expect(first).toBeLessThanOrEqual(m + 1);
      expect(first, `chapter ${next} opens above chapter ${n}'s first`).toBeGreaterThan(cur[0] as number);
      expect(first, `chapter ${next} opens within chapter ${n}'s last`).toBeLessThanOrEqual(cur[cur.length - 1] as number);
    }
  });

  it("chapters past the cap stay at Normal level 30 with non-decreasing power ≥ 1 (ADR-0018)", () => {
    for (const id of chapterIds()) {
      const stages = stagesOf(id);
      if (!flatAtCap(stages.map((s) => s.enemyLevel ?? 0))) continue;
      for (const [j, s] of stages.entries()) {
        expect(s.enemyLevel, s.id).toBe(30);
        expect(s.enemyPower ?? 1, `${s.id} power`).toBeGreaterThanOrEqual(1);
        if (j > 0) expect(s.enemyPower ?? 1, `${s.id} power`).toBeGreaterThanOrEqual(stages[j - 1]?.enemyPower ?? 1);
      }
    }
  });

  it("a chapter past the cap opens above the previous chapter's first strength and within its last", () => {
    for (const [n, next] of pairs()) {
      const nxt = stagesOf(next);
      if (!flatAtCap(nxt.map((s) => s.enemyLevel ?? 0))) continue;
      const cur = stagesOf(n).map(strengthOf);
      const first = strengthOf(nxt[0] as StageDef);
      expect(first, `chapter ${next} opens above chapter ${n}'s first`).toBeGreaterThan((cur[0] as number) + EPS);
      expect(first, `chapter ${next} opens within chapter ${n}'s last`).toBeLessThanOrEqual((cur[cur.length - 1] as number) + EPS);
    }
  });

  it("a chapter past the cap opens near the previous chapter's middle when both are flat at the cap", () => {
    for (const [n, next] of pairs()) {
      const prev = stagesOf(n);
      const nxt = stagesOf(next);
      if (!flatAtCap(prev.map((s) => s.enemyLevel ?? 0)) || !flatAtCap(nxt.map((s) => s.enemyLevel ?? 0))) continue;
      const m = strengthOf(mid(prev));
      const first = strengthOf(nxt[0] as StageDef);
      expect(Math.abs(first - m), `chapter ${next} opens near chapter ${n}'s middle`).toBeLessThanOrEqual(MID_TOLERANCE + EPS);
    }
  });

  it("keeps chapter 1 as shipped", () => {
    expect(levelsOf(1)).toEqual([3, 3, 5, 6, 7, 8, 9, 9, 10, 10]);
  });

  it("keeps chapters 2–6 levels as shipped", () => {
    expect(levelsOf(2)).toEqual([8, 12, 13, 14, 14, 14, 14, 15, 15, 16]);
    expect(levelsOf(3)).toEqual([15, 15, 15, 17, 18, 18, 19, 19, 21, 21]);
    expect(levelsOf(4)).toEqual([18, 19, 19, 20, 21, 22, 23, 24, 25, 25]);
    expect(levelsOf(5)).toEqual([22, 22, 23, 23, 25, 25, 26, 27, 27, 28]);
    expect(levelsOf(6)).toEqual([25, 26, 26, 27, 28, 28, 29, 29, 30, 30]);
  });
});
