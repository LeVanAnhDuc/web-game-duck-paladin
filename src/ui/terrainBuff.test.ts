import { describe, expect, it } from "vitest";
import { content } from "../content";
import { TERRAIN_BUFF_PCT } from "../core/balance";
import {
  describeTerrainBuff,
  favouredTerrain,
  favouredTerrainLabel,
  heroTerrainBuffLabel,
  mapTerrainBuff,
  TERRAIN_PCT,
  terrainBuff,
  terrainHeroIds,
} from "./terrainBuff";

const PCT = TERRAIN_PCT;
/** Every terrain has a hero since chapter 7 (Phung Hung, village): drop him to keep one without. */
const { phunghung: _village, ...heroesBeforeCh7 } = content.heroes;
const noVillageHero = { ...content, heroes: heroesBeforeCh7 };

it("TERRAIN_PCT is the core buff as a whole percent", () => {
  expect(TERRAIN_PCT).toBe(Math.round(TERRAIN_BUFF_PCT * 100));
});

describe("terrainBuff", () => {
  it("is active only when the hero's affinity is the stage terrain, with the hero's ★ units", () => {
    expect(terrainBuff(content, "plain", "giong")).toEqual({
      terrain: "plain",
      heroId: "giong",
      active: true,
      pct: PCT,
      starUnitIds: ["ngua_sat", "doi_tre"],
    });
    expect(terrainBuff(content, "village", "giong").active).toBe(false);
    expect(terrainBuff(content, "mountain", "sontinh").starUnitIds).toEqual(["voi_chin_nga", "son_binh"]);
  });

  it("lists the heroes whose affinity is a terrain", () => {
    expect(terrainHeroIds(content, "plain")).toEqual(["giong", "haibatrung", "maithucloan", "quangtrung", "khucthuadu"]);
    expect(terrainHeroIds(content, "citadel")).toEqual(["lybi"]);
    expect(terrainHeroIds(content, "mountain")).toEqual(["sontinh", "batrieu", "leloi", "lehoan"]);
    expect(terrainHeroIds(content, "village")).toEqual(["phunghung"]);
  });
});

describe("describeTerrainBuff (prep panel)", () => {
  it("names the terrain, the hero, the ★ units and both boosted stats", () => {
    expect(describeTerrainBuff(content, "plain", "giong", ["giong"])).toBe(
      `Đồng bằng: Thánh Gióng +${PCT}% máu, +${PCT}% công · Lính ★ (Ngựa sắt, Đội tre) +${PCT}% máu, +${PCT}% công`,
    );
  });

  it("off-terrain: says there is no buff and which owned hero would get it", () => {
    expect(describeTerrainBuff(content, "mountain", "giong", ["giong", "sontinh"])).toBe(
      `Không có buff địa hình ở màn này · Chọn Sơn Tinh để được +${PCT}% máu, +${PCT}% công`,
    );
  });

  it("off-terrain with the matching hero not owned yet", () => {
    expect(describeTerrainBuff(content, "mountain", "giong", ["giong"])).toBe(
      "Không có buff địa hình ở màn này · Sơn Tinh (chưa có) hợp Núi",
    );
  });

  it("off-terrain with no hero for the terrain", () => {
    expect(describeTerrainBuff(noVillageHero, "village", "giong", ["giong"])).toBe("Không có buff địa hình ở màn này");
  });

  it("off-terrain: the village names chapter 7's Phung Hung", () => {
    expect(describeTerrainBuff(content, "village", "giong", ["giong"])).toBe(
      "Không có buff địa hình ở màn này · Phùng Hưng (chưa có) hợp Làng",
    );
  });
});

describe("heroTerrainBuffLabel (battle HUD)", () => {
  it("on-terrain: hero and ★ with the amounts", () => {
    expect(heroTerrainBuffLabel(content.heroes["giong"]!, "plain")).toBe(`Thánh Gióng và lính ★ +${PCT}% máu, công`);
  });

  it("off-terrain: none", () => {
    expect(heroTerrainBuffLabel(content.heroes["giong"]!, "village")).toBeNull();
  });
});

describe("mapTerrainBuff (chapter map)", () => {
  it("names the favoured hero with the stat and the percent", () => {
    expect(mapTerrainBuff(content, "plain", ["giong", "sontinh"])).toBe(`★ Thánh Gióng +${PCT}% máu, công`);
    expect(mapTerrainBuff(content, "mountain", ["giong", "sontinh"])).toBe(`★ Sơn Tinh +${PCT}% máu, công`);
  });

  it("names only the heroes it is given (a chapter map never names a later chapter's hero)", () => {
    // several heroes: short names, the percent kept
    expect(mapTerrainBuff(content, "plain")).toBe(`★ Gióng, Trưng, Mai, Quang Trung, Thừa Dụ +${PCT}%`);
    expect(mapTerrainBuff(content, "mountain")).toBe(`★ Sơn Tinh, Triệu, Lê Lợi, Lê Hoàn +${PCT}%`);
    expect(mapTerrainBuff(content, "mountain", ["batrieu"])).toBe(`★ Bà Triệu +${PCT}% máu, công`);
    expect(mapTerrainBuff(content, "plain", [])).toBeNull();
  });

  it("is null on a terrain no hero favours", () => {
    expect(mapTerrainBuff(noVillageHero, "village")).toBeNull();
    expect(mapTerrainBuff(content, "village", ["giong", "sontinh"])).toBeNull();
    expect(mapTerrainBuff(content, "river", ["giong", "sontinh"])).toBeNull();
  });
});

describe("river (Sông)", () => {
  /** Chapter 1 has no river hero; a later chapter's hero (data only) must be named the same way. */
  const withRiverHero = {
    ...content,
    heroes: { ...content.heroes, giong: { ...content.heroes["giong"]!, affinity: "river" as const } },
  };

  it("chapter 1: no hero is buffed on the river, and the text names chapter 4's river hero", () => {
    expect(terrainHeroIds(content, "river")).toEqual(["ngoquyen", "tranhungdao", "lythuongkiet"]);
    expect(terrainBuff(content, "river", "giong").active).toBe(false);
    expect(describeTerrainBuff(content, "river", "giong", ["giong"])).toBe(
      "Không có buff địa hình ở màn này · Ngô Quyền (chưa có) hợp Sông",
    );
    expect(mapTerrainBuff(content, "river", ["giong", "sontinh"])).toBeNull();
    expect(heroTerrainBuffLabel(content.heroes["giong"]!, "river")).toBeNull();
  });

  it("a river hero gets the same lines as any other terrain", () => {
    expect(describeTerrainBuff(withRiverHero, "river", "giong", ["giong"])).toBe(
      `Sông: Thánh Gióng +${PCT}% máu, +${PCT}% công · Lính ★ (Ngựa sắt, Đội tre) +${PCT}% máu, +${PCT}% công`,
    );
    expect(mapTerrainBuff(withRiverHero, "river", ["giong", "sontinh"])).toBe(`★ Thánh Gióng +${PCT}% máu, công`);
    expect(mapTerrainBuff(content, "river")).toBe(`★ Ngô Quyền, Hưng Đạo, Thường Kiệt +${PCT}%`);
    expect(favouredTerrainLabel(withRiverHero, "ngua_sat")).toBe(`Mạnh hơn ở Sông: +${PCT}% máu, công`);
  });
});

describe("favouredTerrain (barracks)", () => {
  it("a hero and its ★ units favour the hero's affinity; a common unit favours none", () => {
    expect(favouredTerrain(content, "giong")).toBe("plain");
    expect(favouredTerrain(content, "doi_tre")).toBe("plain");
    expect(favouredTerrain(content, "son_binh")).toBe("mountain");
    expect(favouredTerrain(content, "danbinh")).toBeNull();
  });

  it("labels the favoured terrain with the buff amount", () => {
    expect(favouredTerrainLabel(content, "ngua_sat")).toBe(`Mạnh hơn ở Đồng bằng: +${PCT}% máu, công`);
    expect(favouredTerrainLabel(content, "sontinh")).toBe(`Mạnh hơn ở Núi: +${PCT}% máu, công`);
    expect(favouredTerrainLabel(content, "cungthu")).toBeNull();
  });
});
