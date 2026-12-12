import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { content } from "../content";
import { ART_MANIFEST, RIG_MANIFEST, SCENERY_ART, artFacing } from "./manifest";
import { RIG_TEMPLATE, TEMPLATE_PARTS, declaredTemplate } from "./rig/templates";
import { BASE_IDS, FAR_IDS } from "./importPlan";
import { SCENERY_KEYS, artRequestFor, queueUnitArt, sceneryRequests } from "./loadArt";
import { placeholderSvg } from "./placeholder";
import type Phaser from "phaser";

const contentIds = new Set([
  ...Object.keys(content.units),
  ...Object.keys(content.heroes),
]);

describe("ART_MANIFEST", () => {
  it("only contains ids that exist in content", () => {
    for (const id of Object.keys(ART_MANIFEST)) {
      expect(contentIds.has(id), id).toBe(true);
    }
  });

  it("points at files under art/ with a known extension", () => {
    for (const [id, e] of Object.entries(ART_MANIFEST)) {
      expect(e.file, id).toMatch(/^art\/(heroes|units|enemies)\/[a-z_]+\.(svg|png)$/);
    }
  });

  it("faces enemies left and everything else right", () => {
    for (const id of Object.keys(ART_MANIFEST)) {
      const unit = content.units[id];
      expect(artFacing(id), id).toBe(unit?.side === "enemy" ? "left" : "right");
    }
  });

  it("defaults facing to the side of the unit when there is no file", () => {
    expect(artFacing("an_cung")).toBe("left");
    expect(artFacing("danbinh")).toBe("right");
  });

  it("can load every content id: from the manifest or from a code placeholder", () => {
    for (const id of contentIds) {
      const req = artRequestFor(id);
      if (ART_MANIFEST[id]) {
        expect(req.kind, id).toBe("file");
      } else {
        expect(req.kind, id).toBe("placeholder");
        if (req.kind === "placeholder") expect(req.url.startsWith("data:image/svg+xml;base64,")).toBe(true);
      }
    }
  });

  it("does not throw for an unknown id", () => {
    expect(artRequestFor("nope").kind).toBe("placeholder");
  });
});

describe("RIG_MANIFEST", () => {
  it("holds content ids with their template's part names, one atlas under art/parts and anchors in 0..1", () => {
    for (const [id, rig] of Object.entries(RIG_MANIFEST)) {
      expect(contentIds.has(id), id).toBe(true);
      expect(rig.template, id).toBe(RIG_TEMPLATE[id]);
      expect(rig.atlas).toBe(`art/parts/${id}/atlas.png`);
      for (const [name, p] of Object.entries(rig.parts)) {
        expect(TEMPLATE_PARTS[rig.template], `${id}/${name}`).toContain(name);
        expect(p.x >= 0 && p.y >= 0).toBe(true);
        expect(p.w > 0 && p.h > 0).toBe(true);
        for (const a of p.anchor) expect(a >= 0 && a <= 1, `${id}/${name}`).toBe(true);
      }
    }
  });

  it("declares a template for every id that has a part sheet or imported parts (no silent humanoid)", () => {
    const sheets = readdirSync("assets/incoming/parts")
      .map((f) => /^([a-z0-9_]+)_parts\.png$/.exec(f)?.[1])
      .filter((id): id is string => !!id);
    const imported = readdirSync("public/art/parts").filter((d) => existsSync(`public/art/parts/${d}/rig.json`));
    expect(sheets.length).toBeGreaterThan(30);
    for (const id of new Set([...sheets, ...imported])) expect(declaredTemplate(id), id).toBeDefined();
    for (const id of imported) expect(RIG_MANIFEST[id]?.template, id).toBe(declaredTemplate(id));
  });

  it("assigns the beasts, the chariot and the riders their templates and everyone else humanoid", () => {
    expect(RIG_TEMPLATE.ngua_sat).toBe("quadruped");
    expect(RIG_TEMPLATE.voi_chin_nga).toBe("quadruped");
    // the war elephant: its sheet was sliced as a humanoid while it was missing here
    expect(RIG_TEMPLATE.voi_me_linh).toBe("quadruped");
    expect(RIG_TEMPLATE.an_thuchien).toBe("quadruped");
    expect(RIG_TEMPLATE.an_chienxa).toBe("chariot");
    for (const id of ["haibatrung", "batrieu", "han_ky"]) expect(RIG_TEMPLATE[id], id).toBe("rider");
    expect(RIG_TEMPLATE.giong).toBe("humanoid");
    expect(Object.keys(RIG_TEMPLATE).sort()).toEqual([...contentIds].sort());
  });
});

describe("SCENERY_ART", () => {
  it("only holds allow-listed base and far-background ids, never content ids", () => {
    for (const [id, e] of Object.entries(SCENERY_ART)) {
      expect(contentIds.has(id), id).toBe(false);
      expect([...BASE_IDS, ...FAR_IDS], id).toContain(id);
      expect(e.file, id).toMatch(/^art\/(bases|backgrounds)\/[a-z_]+\.(svg|png)$/);
    }
  });

  it("keeps scenery out of the character manifest", () => {
    for (const id of [...BASE_IDS, ...FAR_IDS]) expect(ART_MANIFEST[id], id).toBeUndefined();
  });
});

describe("sceneryRequests", () => {
  it("always loads the code ground layer, and the code far layer only without far art, as base64 svg", () => {
    const reqs = sceneryRequests("river");
    expect(reqs.map((r) => r.key)).toContain(SCENERY_KEYS.groundCode("river"));
    for (const t of ["river", "village"] as const) {
      const keys = sceneryRequests(t).map((r) => r.key);
      expect(keys.includes(SCENERY_KEYS.farCode(t))).toBe(!SCENERY_ART[`${t}_far`]);
    }
    for (const r of reqs.filter((q) => q.key.startsWith("terrain:"))) {
      expect(r.url.startsWith("data:image/svg+xml;base64,")).toBe(true);
    }
  });

  it("adds base and far art exactly when the scenery manifest has it", () => {
    const keys = sceneryRequests("village").map((r) => r.key);
    expect(keys.includes(SCENERY_KEYS.basePlayer)).toBe(!!SCENERY_ART.base_player);
    expect(keys.includes(SCENERY_KEYS.baseEnemy)).toBe(!!SCENERY_ART.base_enemy);
    expect(keys.includes(SCENERY_KEYS.farArt("village"))).toBe(!!SCENERY_ART.village_far);
    // no river far art was drawn: the code layer is the only far layer
    expect(sceneryRequests("river").some((r) => r.key === SCENERY_KEYS.farArt("river"))).toBe(!!SCENERY_ART.river_far);
  });
});

describe("placeholder url", () => {
  // every content id has a file by now, so an id outside content stands in for missing art
  it("round-trips through base64 back to the svg", () => {
    const req = artRequestFor("nope");
    expect(req.kind).toBe("placeholder");
    const b64 = req.url.split(";base64,").pop() as string;
    const svg = decodeURIComponent(escape(atob(b64)));
    expect(svg).toBe(placeholderSvg("nope", "player", "infantry"));
  });
});

describe("queueUnitArt", () => {
  function fakeScene(cached: string[] = []) {
    const calls: Array<{ fn: string; key: string; url: string; cfg?: unknown }> = [];
    const scene = {
      textures: { exists: (k: string) => cached.includes(k) },
      load: {
        svg: (key: string, url: string, cfg?: unknown) => calls.push({ fn: "svg", key, url, cfg }),
        image: (key: string, url: string) => calls.push({ fn: "image", key, url }),
      },
    } as unknown as Phaser.Scene;
    return { scene, calls };
  }

  it("loads files from the manifest and placeholders for the rest, once per id", () => {
    const { scene, calls } = fakeScene();
    queueUnitArt(scene, ["danbinh", "nope", "danbinh"]);
    const units = calls.filter((c) => c.key.startsWith("unit:"));
    expect(units).toHaveLength(2);
    expect(units[0]).toMatchObject({ fn: "svg", key: "unit:danbinh", cfg: { width: 256, height: 256 } });
    expect(units[0]?.url).toMatch(/art\/units\/danbinh\.svg$/);
    expect(units[1]).toMatchObject({ fn: "svg", key: "unit:nope" });
    expect(units[1]?.url.startsWith("data:image/svg+xml;base64,")).toBe(true);
  });

  it("also loads the one rig atlas of an id that has a part sheet, once", () => {
    const { scene, calls } = fakeScene();
    queueUnitArt(scene, ["danbinh", "danbinh"]);
    const parts = calls.filter((c) => c.key.startsWith("rig:"));
    expect(parts).toHaveLength(RIG_MANIFEST.danbinh ? 1 : 0);
    for (const c of parts) {
      expect(c).toMatchObject({ fn: "image", key: "rig:danbinh", url: expect.stringMatching(/art\/parts\/danbinh\/atlas\.png$/) });
    }
  });

  it("skips textures already cached", () => {
    const rigKeys = RIG_MANIFEST.danbinh ? ["rig:danbinh"] : [];
    const { scene, calls } = fakeScene(["unit:danbinh", ...rigKeys]);
    queueUnitArt(scene, ["danbinh"]);
    expect(calls).toEqual([]);
  });
});
