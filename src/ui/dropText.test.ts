import { describe, expect, it } from "vitest";
import { content } from "../content";
import { describeDropPool, dropKindLabel, dropName } from "./dropText";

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
