import { describe, expect, it } from "vitest";
import { manifestFromFiles, planImport, shouldStripBackground, staleFiles } from "./importPlan";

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

describe("scenery groups", () => {
  it("imports bases and far backgrounds from the allow-list, not from content", () => {
    const plan = planImport(
      ["bases/base_player_full.svg", "bases/base_enemy_full.svg", "backgrounds/village_far.svg"],
      IDS,
    );
    expect(plan.skipped).toEqual([]);
    expect(plan.entries).toEqual([
      { id: "base_player", group: "bases", ext: "svg", source: "bases/base_player_full.svg", dest: "bases/base_player.svg", facing: "right" },
      { id: "base_enemy", group: "bases", ext: "svg", source: "bases/base_enemy_full.svg", dest: "bases/base_enemy.svg", facing: "left" },
      { id: "village_far", group: "backgrounds", ext: "svg", source: "backgrounds/village_far.svg", dest: "backgrounds/village_far.svg", facing: "right" },
    ]);
  });

  it("skips scenery ids outside the allow-list and content ids in scenery groups", () => {
    const plan = planImport(
      ["bases/base_castle_full.svg", "backgrounds/moon_far.svg", "bases/danbinh_full.svg", "units/base_player_full.svg"],
      IDS,
    );
    expect(plan.entries).toEqual([]);
    expect(plan.skipped.map((s) => s.source)).toEqual([
      "bases/base_castle_full.svg",
      "backgrounds/moon_far.svg",
      "bases/danbinh_full.svg",
      "units/base_player_full.svg",
    ]);
  });

  it("ignores background files without the _far suffix", () => {
    expect(planImport(["backgrounds/village.svg", "backgrounds/village_far_full.svg"], IDS)).toEqual({
      entries: [],
      skipped: [],
    });
  });

  it("strips the paper background of everything but backgrounds", () => {
    expect(shouldStripBackground("units")).toBe(true);
    expect(shouldStripBackground("bases")).toBe(true);
    expect(shouldStripBackground("backgrounds")).toBe(false);
  });

  it("keeps present scenery files in the manifest and reports their stale extension", () => {
    const entries = manifestFromFiles(["bases/base_enemy.svg", "backgrounds/plain_far.svg", "backgrounds/x.svg"], IDS);
    expect(entries.map((e) => e.id).sort()).toEqual(["base_enemy", "plain_far"]);
    const imported = planImport(["backgrounds/plain_far.png"], IDS).entries;
    expect(staleFiles(["backgrounds/plain_far.svg"], imported)).toEqual(["backgrounds/plain_far.svg"]);
  });
});

describe("merge with existing art", () => {
  it("keeps an existing svg when incoming does not have it", () => {
    const entries = manifestFromFiles(["units/danbinh.svg", "heroes/giong.svg"], IDS);
    expect(entries.map((e) => e.dest).sort()).toEqual(["heroes/giong.svg", "units/danbinh.svg"]);
  });

  it("png replaces svg for the same id, and the old svg is reported stale", () => {
    const present = ["units/danbinh.svg", "units/danbinh.png"];
    expect(manifestFromFiles(present, IDS)[0]?.ext).toBe("png");
    const imported = planImport(["units/danbinh_full.png"], IDS).entries;
    expect(staleFiles(["units/danbinh.svg"], imported)).toEqual(["units/danbinh.svg"]);
    expect(staleFiles(["units/danbinh.png", "heroes/giong.svg"], imported)).toEqual([]);
  });

  it("ignores unknown ids and stray files", () => {
    expect(manifestFromFiles(["units/ghost.svg", "units/readme.txt"], IDS)).toEqual([]);
  });
});