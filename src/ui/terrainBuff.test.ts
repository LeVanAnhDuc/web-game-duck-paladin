import { describe, expect, it } from "vitest";
import { content } from "../content";
import { TERRAIN_BUFF_PCT } from "../core/balance";
import {
  compactTerrainBuff,
  describeTerrainBuff,
  favouredTerrain,
  favouredTerrainLabel,
  terrainBuff,
  terrainHeroIds,
} from "./terrainBuff";

const PCT = Math.round(TERRAIN_BUFF_PCT * 100);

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
    expect(terrainHeroIds(content, "plain")).toEqual(["giong"]);
    expect(terrainHeroIds(content, "mountain")).toEqual(["sontinh"]);
    expect(terrainHeroIds(content, "village")).toEqual([]);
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
    expect(describeTerrainBuff(content, "village", "giong", ["giong"])).toBe("Không có buff địa hình ở màn này");
  });
});

describe("compactTerrainBuff (battle HUD)", () => {
  it("on-terrain: terrain, hero and ★ with the amounts", () => {
    expect(compactTerrainBuff(content, "plain", "giong")).toBe(`Đồng bằng · Thánh Gióng và lính ★ +${PCT}% máu, công`);
  });

  it("off-terrain: only the terrain name", () => {
    expect(compactTerrainBuff(content, "village", "giong")).toBe("Làng");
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
