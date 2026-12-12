import { describe, expect, it } from "vitest";
import { planImport } from "./importPlan";

const IDS = ["giong", "danbinh", "an_giao"];

describe("planImport", () => {
  it("maps *_full files to <group>/<id>.<ext> with a default facing per side", () => {
    const plan = planImport(
      ["heroes/giong_full.svg", "units/danbinh_full.png", "enemies/an_giao_full.svg"],
      IDS,
    );
    expect(plan.skipped).toEqual([]);
    expect(plan.entries).toEqual([
      { id: "giong", group: "heroes", ext: "svg", source: "heroes/giong_full.svg", dest: "heroes/giong.svg", facing: "right" },
      { id: "danbinh", group: "units", ext: "png", source: "units/danbinh_full.png", dest: "units/danbinh.png", facing: "right" },
      { id: "an_giao", group: "enemies", ext: "svg", source: "enemies/an_giao_full.svg", dest: "enemies/an_giao.svg", facing: "left" },
    ]);
  });

  it("skips ids missing from content and unrelated files, reporting them", () => {
    const plan = planImport(
      ["units/ghost_full.svg", "units/danbinh_ref.svg", "style/giong_ref_a.svg", "units/danbinh_full.gif"],
      IDS,
    );
    expect(plan.entries).toEqual([]);
    expect(plan.skipped.map((s) => s.source)).toEqual(["units/ghost_full.svg"]);
  });

  it("prefers png over svg when both exist for the same id", () => {
    const plan = planImport(["units/danbinh_full.svg", "units/danbinh_full.png"], IDS);
    expect(plan.entries).toHaveLength(1);
    expect(plan.entries[0]?.ext).toBe("png");
  });

  it("accepts windows separators", () => {
    const plan = planImport(["units\\danbinh_full.svg"], IDS);
    expect(plan.entries[0]?.dest).toBe("units/danbinh.svg");
  });
});
