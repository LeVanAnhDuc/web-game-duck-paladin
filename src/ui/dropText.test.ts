import { describe, expect, it } from "vitest";
import { content } from "../content";
import { dropTable } from "../core/drops";
import { describeDropPool, DROP_ICON_SLOT, dropIconRow, dropKindLabel, dropName } from "./dropText";

/**
 * Width of the prep plate's icon row at the narrowest layout that still draws icons. The hub area
 * is a fixed 1280 px canvas (`x 20, w 1240`), so the plate does not shrink with the window; compact
 * (< 0.75 css px per game px) drops the icons instead. prepPanel.ts: colA = 20 + 28, plate x =
 * colA + 2*162 + 150 + 24 = 546, plate w = 20 + 1240 - 28 - 300 - 20 - 546 = 366, row = w - 24.
 */
const NARROW_PW = 366 - 24;

describe("dropIconRow (FR-65)", () => {
  const stageOf = (id: string) => content.stages.find((s) => s.id === id)!;
  const entriesOf = (id: string) => dropTable(content, stageOf(id), "normal")!.entries;

  it("fits every icon when there is room", () => {
    const row = dropIconRow(entriesOf("c1s1"), 12 * DROP_ICON_SLOT, 1);
    expect(row.shown).toHaveLength(12);
    expect(row.more).toBe(0);
  });

  it("1-1 at the narrowest icon layout never overlaps", () => {
    const entries = entriesOf("c1s1");
    const row = dropIconRow(entries, NARROW_PW, 1);
    expect(row.shown.length + row.more).toBe(12);
    expect((row.shown.length + (row.more > 0 ? 1 : 0)) * DROP_ICON_SLOT).toBeLessThanOrEqual(NARROW_PW);
  });

  it("3-1 lists chapter 3 first", () => {
    const row = dropIconRow(entriesOf("c3s1"), 10 * DROP_ICON_SLOT, 3);
    expect(row.shown).toHaveLength(9);
    expect(row.shown.slice(0, 4).map((e) => e.defId)).toEqual(["da_lan", "phong_hoa_dai", "lay_no_dong", "giap_la"]);
    expect(row.more).toBe(11);
  });

  it("5-1 lists chapter 5 first and sums to 28", () => {
    const row = dropIconRow(entriesOf("c5s1"), 10 * DROP_ICON_SLOT, 5);
    expect(row.shown.slice(0, 4).map((e) => e.defId)).toEqual(["hoa_phao", "an_tet_som", "guom_thuan_thien", "co_lenh"]);
    expect(row.shown.length + row.more).toBe(28);
  });
});

describe("drop text", () => {
  const stageOf = (id: string) => content.stages.find((s) => s.id === id)!;

  it("a normal stage shows the difficulty's chance and the plus range", () => {
    expect(describeDropPool(content, stageOf("c1s3"), "normal")).toBe("20% rơi 1 trong 12 món (6 kỹ năng, 6 vật phẩm), +0 đến +1");
    expect(describeDropPool(content, stageOf("c1s3"), "easy")).toContain("10%");
    expect(describeDropPool(content, stageOf("c1s3"), "hard")).toContain("30%");
  });

  it("a boss stage says it is certain", () => {
    const text = describeDropPool(content, stageOf("c1s10"), "normal")!;
    expect(text).toContain("Chắc chắn");
    expect(text).toContain("+1 đến +2");
  });

  it("names a drop with its plus and its kind", () => {
    expect(dropName({ uid: "g1", kind: "skill", defId: "sam_set", plus: 2 })).toBe("Sấm sét +2");
    expect(dropName({ uid: "g1", kind: "item", defId: "kiem_dong", plus: 0 })).toBe("Kiếm đồng +0");
    expect(dropKindLabel("skill")).toBe("Kỹ năng");
    expect(dropKindLabel("item")).toBe("Vật phẩm");
  });
});
