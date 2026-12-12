import { describe, expect, it } from "vitest";
import { content } from "../content";
import { isNewDrop, dropTable } from "./drops";
import { applyStageResult, newProfile } from "./profile";
import { createRng } from "./rng";
import { bossStage, testContent as c } from "./testFixtures";

describe("dropTable", () => {
  it("is empty for a stage without drops", () => {
    expect(dropTable(c.stages[0]!)).toBeNull();
  });

  it("lists each entry with its chance from the weights and the overall plus range", () => {
    const table = dropTable(bossStage)!;
    expect(table.entries).toEqual([
      { kind: "item", defId: "bronzeHelm", plus: [1, 3], chance: 0.25 },
      { kind: "skill", defId: "fireRain", plus: [2, 4], chance: 0.75 },
    ]);
    expect(table.plus).toEqual([1, 4]);
    expect(table.skills).toBe(1);
    expect(table.items).toBe(1);
  });

  it("is null for a drop table on a non-boss stage (core never rolls it)", () => {
    expect(dropTable({ ...bossStage, boss: false })).toBeNull();
  });

  it("chapter 1: only the boss stage drops, 6 skills + 6 items at +0…+2, chances summing to 1", () => {
    const tables = content.stages.map((s) => dropTable(s));
    expect(tables.slice(0, 9).every((t) => t === null)).toBe(true);
    const boss = tables[9]!;
    expect(boss.skills).toBe(6);
    expect(boss.items).toBe(6);
    expect(boss.plus).toEqual([0, 2]);
    expect(boss.entries.reduce((s, e) => s + e.chance, 0)).toBeCloseTo(1, 9);
  });
});

describe("boss drop roll", () => {
  it("is fixed by the seed", () => {
    const roll = (seed: number) => applyStageResult(newProfile(c), c, bossStage, "normal", true, createRng(seed), 0).drop;
    for (let seed = 1; seed <= 10; seed++) expect(roll(seed)).toEqual(roll(seed));
  });

  it("reaches both ends of the plus range and every entry over many seeds", () => {
    const pluses = new Set<number>();
    const ids = new Set<string>();
    for (let seed = 1; seed <= 400; seed++) {
      const d = applyStageResult(newProfile(content), content, content.stages[9]!, "normal", true, createRng(seed), 0).drop!;
      pluses.add(d.plus);
      ids.add(d.defId);
    }
    expect([...pluses].sort()).toEqual([0, 1, 2]);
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
