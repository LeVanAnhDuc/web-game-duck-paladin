import { describe, expect, it } from "vitest";
import { content } from "../content";
import { describeDropPool, dropKindLabel, dropName } from "./dropText";

describe("drop text", () => {
  it("summarises the boss pool from core data", () => {
    expect(describeDropPool(content.stages[9]!)).toBe("Rơi 1 trong 12 món (6 kỹ năng, 6 vật phẩm), +0 đến +2");
  });

  it("is null for a stage that drops nothing", () => {
    expect(describeDropPool(content.stages[0]!)).toBeNull();
  });

  it("names a drop with its plus and its kind", () => {
    expect(dropName({ uid: "g1", kind: "skill", defId: "sam_set", plus: 2 })).toBe("Sấm sét +2");
    expect(dropName({ uid: "g1", kind: "item", defId: "kiem_dong", plus: 0 })).toBe("Kiếm đồng +0");
    expect(dropKindLabel("skill")).toBe("Kỹ năng");
    expect(dropKindLabel("item")).toBe("Vật phẩm");
  });
});
