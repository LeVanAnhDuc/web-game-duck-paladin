import { describe, expect, it } from "vitest";
import {
  manifestFromFiles,
  parseRigOverride,
  planImport,
  planParts,
  rigManifestSource,
  rigOverrideProblems,
  shouldStripBackground,
  staleFiles,
  FAR_IDS,
  TERRAINS,
} from "./importPlan";
import type { TerrainId } from "../core/types";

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

describe("planParts", () => {
  it("plans a part sheet per content id with its template and optional rig override", () => {
    const plan = planParts(
      ["parts/giong_parts.png", "parts/giong_rig.json", "parts/an_chienxa_parts.png", "parts/ngua_sat_rig.json"],
      [...IDS, "an_chienxa", "ngua_sat"],
    );
    expect(plan.skipped).toEqual([]);
    expect(plan.entries).toEqual([
      { id: "giong", template: "humanoid", sheet: "parts/giong_parts.png", rig: "parts/giong_rig.json", destDir: "parts/giong" },
      { id: "an_chienxa", template: "chariot", sheet: "parts/an_chienxa_parts.png", destDir: "parts/an_chienxa" },
    ]);
  });

  it("skips sheets of ids not in content and ignores other files", () => {
    const plan = planParts(["parts/ghost_parts.png", "parts/giong_parts.jpg", "parts\\danbinh_parts.png", "units/giong_parts.png"], IDS);
    expect(plan.entries.map((e) => e.id)).toEqual(["danbinh"]);
    expect(plan.skipped.map((s) => s.source)).toEqual(["parts/ghost_parts.png"]);
  });

  it("refuses a sheet whose id has no declared template instead of cutting it as a humanoid", () => {
    const plan = planParts(["parts/newbeast_parts.png", "parts/giong_parts.png"], [...IDS, "newbeast"]);
    expect(plan.entries.map((e) => e.id)).toEqual(["giong"]);
    expect(plan.skipped).toEqual([
      { source: "parts/newbeast_parts.png", reason: expect.stringMatching(/no template declared/), undeclared: true },
    ]);
  });
});

describe("parseRigOverride", () => {
  it("reads per-part anchors and keepWhite, and rejects malformed ones", () => {
    expect(parseRigOverride('{ "anchors": { "weapon": [0.3, 0.5] }, "keepWhite": ["torso"] }')).toEqual({
      anchors: { weapon: [0.3, 0.5] },
      keepWhite: ["torso"],
      cells: {},
      rotate: {},
      scale: {},
    });
    expect(() => parseRigOverride('{ "anchors": { "weapon": [0.3] } }')).toThrow(/weapon/);
    expect(() => parseRigOverride('{ "anchors": { "weapon": [2, 0] } }')).toThrow(/weapon/);
    expect(() => parseRigOverride('{ "keepWhite": "torso" }')).toThrow(/keepWhite/);
    expect(parseRigOverride("{}")).toEqual({ anchors: {}, keepWhite: [], cells: {}, rotate: {}, scale: {} });
  });

  it("reads cell remaps and part rotations, and rejects malformed ones", () => {
    const o = parseRigOverride('{ "cells": { "tail": [3, 0] }, "rotate": { "forearmFront": -90 } }');
    expect(o.cells).toEqual({ tail: [3, 0] });
    expect(o.rotate).toEqual({ forearmFront: -90 });
    expect(() => parseRigOverride('{ "cells": { "tail": [4, 0] } }')).toThrow(/tail/);
    expect(() => parseRigOverride('{ "cells": { "tail": [1.5, 0] } }')).toThrow(/tail/);
    expect(() => parseRigOverride('{ "rotate": { "head": "x" } }')).toThrow(/head/);
    expect(parseRigOverride('{ "scale": { "head": 1.2 } }').scale).toEqual({ head: 1.2 });
    expect(() => parseRigOverride('{ "scale": { "head": 9 } }')).toThrow(/head/);
  });
});

describe("rigOverrideProblems", () => {
  const empty = { anchors: {}, keepWhite: [], cells: {}, rotate: {}, scale: {} };
  it("accepts known part names and a swap of two cells", () => {
    expect(rigOverrideProblems({ ...empty, cells: { tail: [3, 0], accessory: [2, 0] } }, "quadruped")).toEqual([]);
  });
  it("names unknown parts per key and cells read twice", () => {
    const p = rigOverrideProblems(
      { anchors: { hed: [0.5, 0.5] }, keepWhite: ["cape"], cells: { tail: [3, 0] }, rotate: { arm: 10 }, scale: {} },
      "quadruped",
    );
    expect(p).toEqual([
      'anchors: unknown quadruped part "hed"',
      'keepWhite: unknown quadruped part "cape"',
      'rotate: unknown quadruped part "arm"',
      'cells: "tail" and "accessory" both read cell [3, 0]',
    ]);
  });
});

describe("rigManifestSource", () => {
  it("renders rig.json data as manifest entries with file paths", () => {
    const src = rigManifestSource({
      giong: { template: "humanoid", atlas: { w: 20, h: 20 }, parts: { head: { w: 10, h: 12, anchor: [0.5, 1], x: 2, y: 0, scale: 1.2 } } },
    });
    expect(src).toBe(
      '  giong: { template: "humanoid", atlas: "art/parts/giong/atlas.png", parts: {\n' +
        '    head: { x: 2, y: 0, w: 10, h: 12, anchor: [0.5, 1], scale: 1.2 },\n' +
        "  } },",
    );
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

describe("TERRAINS", () => {
  it("covers every TerrainId (typecheck cannot catch a missing entry in a list)", () => {
    // a Record forces a new TerrainId to be added here, which then fails the list below
    const all: Record<TerrainId, true> = { village: true, plain: true, bamboo: true, mountain: true, river: true, citadel: true };
    expect([...TERRAINS].sort()).toEqual(Object.keys(all).sort());
    expect(FAR_IDS).toContain("citadel_far");
  });
});
