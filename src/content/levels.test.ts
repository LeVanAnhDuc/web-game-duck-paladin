import { describe, expect, it } from "vitest";
import { content } from "./index";
import { chapterList } from "../core/campaign";

/** Enemy levels of a chapter's stages, in stage order. */
const levelsOf = (chapter: number): number[] =>
  content.stages
    .filter((s) => s.chapter === chapter)
    .sort((a, b) => a.index - b.index)
    .map((s) => s.enemyLevel ?? 0);

describe("enemy levels (FR-56, ADR-0015)", () => {
  it("every chapter follows the overlapping level rule", () => {
    const chapters = chapterList(content).map((ch) => levelsOf(ch.id));
    for (const [i, levels] of chapters.entries()) {
      expect(levels.length, `chapter ${i + 1} has stages`).toBeGreaterThan(0);
      for (const l of levels) expect(l, `chapter ${i + 1} floor`).toBeGreaterThanOrEqual(3);
      for (let j = 1; j < levels.length; j++) {
        expect(levels[j], `chapter ${i + 1} stage ${j + 1}`).toBeGreaterThanOrEqual(levels[j - 1] as number);
      }
    }
    for (let i = 0; i + 1 < chapters.length; i++) {
      const cur = chapters[i] as number[];
      const next = chapters[i + 1] as number[];
      const mid = cur[Math.ceil(cur.length / 2) - 1] as number;
      const first = next[0] as number;
      expect(first, `chapter ${i + 2} opens near chapter ${i + 1}'s middle`).toBeGreaterThanOrEqual(mid - 1);
      expect(first).toBeLessThanOrEqual(mid + 1);
      expect(first, `chapter ${i + 2} opens above chapter ${i + 1}'s first`).toBeGreaterThan(cur[0] as number);
      expect(first, `chapter ${i + 2} opens within chapter ${i + 1}'s last`).toBeLessThanOrEqual(cur[cur.length - 1] as number);
    }
  });

  it("keeps chapter 1 as shipped", () => {
    expect(levelsOf(1)).toEqual([3, 3, 5, 6, 7, 8, 9, 9, 10, 10]);
  });
});
