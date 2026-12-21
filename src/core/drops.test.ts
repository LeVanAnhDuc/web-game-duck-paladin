import { describe, expect, it } from "vitest";
import { content } from "../content";
import { dropPlusRange, dropTable, isNewDrop } from "./drops";
import { applyStageResult, newProfile } from "./profile";
import { createRng } from "./rng";
import { bossStage, testContent as c } from "./testFixtures";

const stageOf = (id: string) => content.stages.find((s) => s.id === id)!;

describe("dropPlusRange (ADR-0016)", () => {
  it("scales with the chapter: normal [N-1, N], boss [N, N+1], clamped to the enhance cap", () => {
    expect(dropPlusRange(1, false)).toEqual([0, 1]);
    expect(dropPlusRange(1, true)).toEqual([1, 2]);
    expect(dropPlusRange(3, false)).toEqual([2, 3]);
    expect(dropPlusRange(3, true)).toEqual([3, 4]);
    expect(dropPlusRange(12, true)).toEqual([10, 10]);
  });
});

describe("dropTable", () => {
  it("a normal stage: chance follows difficulty, 12 chapter 1 pieces at +0..+1, chances sum to 1", () => {
    const s = stageOf("c1s3");
    const t = dropTable(content, s, "normal")!;
    expect(t.chance).toBe(0.2);
    expect(dropTable(content, s, "easy")!.chance).toBe(0.1);
    expect(dropTable(content, s, "hard")!.chance).toBe(0.3);
    expect(t.entries).toHaveLength(12);
    expect(t.skills).toBe(6);
    expect(t.items).toBe(6);
    expect(t.plus).toEqual([0, 1]);
    expect(t.entries.every((e) => e.plus[0] === 0 && e.plus[1] === 1)).toBe(true);
    expect(t.entries.reduce((a, e) => a + e.chance, 0)).toBeCloseTo(1, 9);
  });

  it("every entry carries the chapter whose dropIds listed it", () => {
    const entries = dropTable(content, stageOf("c3s1"), "normal")!.entries;
    const owner = (defId: string) => content.chapters!.find((ch) => ch.dropIds.includes(defId))!.id;
    expect(entries.every((e) => [1, 2, 3].includes(e.chapter) && e.chapter === owner(e.defId))).toBe(true);
    expect(new Set(entries.map((e) => e.chapter))).toEqual(new Set([1, 2, 3]));
  });

  it("a boss stage always drops, from the whole chapter 1+2 pool, chapter 2 gear weighted 3x", () => {
    const t = dropTable(content, stageOf("c2s10"), "easy")!;
    expect(t.chance).toBe(1);
    expect(t.entries).toHaveLength(16);
    expect(t.plus).toEqual([2, 3]);
    const new2 = t.entries.find((e) => e.defId === "hoa_cong")!;
    const old1 = t.entries.find((e) => e.defId === "hoi_mau")!;
    expect(new2.chance).toBeCloseTo(3 * old1.chance, 9);
  });

  it("replaying a chapter 1 stage lists only chapter 1 gear, even with chapter 2 present", () => {
    const t = dropTable(content, stageOf("c1s4"), "normal")!;
    expect(t.entries.map((e) => e.defId).sort()).toEqual(content.chapters![0]!.dropIds.slice().sort());
  });

  it("works on the test fixture content too", () => {
    expect(dropTable(c, bossStage, "normal")!.chance).toBe(1);
  });
});

describe("drop roll", () => {
  it("is fixed by the seed", () => {
    const roll = (seed: number) => applyStageResult(newProfile(c), c, bossStage, "normal", true, createRng(seed), 0).drop;
    for (let seed = 1; seed <= 10; seed++) expect(roll(seed)).toEqual(roll(seed));
  });

  it("a chapter 1 boss reaches every plus in +1..+2 and every entry over many seeds", () => {
    const pluses = new Set<number>();
    const ids = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const d = applyStageResult(newProfile(content), content, stageOf("c1s10"), "normal", true, createRng(seed), 0).drop!;
      pluses.add(d.plus);
      ids.add(d.defId);
    }
    expect([...pluses].sort()).toEqual([1, 2]);
    expect(ids.size).toBe(12);
  });
});

describe("isNewDrop", () => {
  const drop = { uid: "g5", kind: "item" as const, defId: "bronzeHelm", plus: 1 };

  it("is new when no other piece of that kind and def is owned", () => {
    expect(isNewDrop([drop], drop)).toBe(true);
    expect(isNewDrop([{ uid: "g1", kind: "skill", defId: "fireRain", plus: 0 }, drop], drop)).toBe(true);
  });

  it("is not new when another copy is owned, whatever its plus", () => {
    expect(isNewDrop([{ uid: "g1", kind: "item", defId: "bronzeHelm", plus: 3 }, drop], drop)).toBe(false);
  });
});
