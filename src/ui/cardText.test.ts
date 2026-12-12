import { describe, expect, it } from "vitest";
import { content } from "../content";
import { cardIcon, describeCard } from "./cardText";

describe("describeCard", () => {
  it("a unit-class card: name, per-level gain, level step and max bonus", () => {
    const d = describeCard(content, "card_spear_atk", 2);
    expect(d.name).toBe("Thẻ công giáo binh");
    expect(d.from).toBe(2);
    expect(d.to).toBe(3);
    expect(d.maxLevel).toBe(5);
    expect(d.perLevel).toBe("+4% công lính giáo mỗi cấp");
    expect(d.maxBonus).toBe("+8% máu lính giáo");
    expect(d.reachesMax).toBe(false);
  });

  it("reachesMax is true only for the pick that lands on the max level", () => {
    expect(describeCard(content, "card_hero_speed", 2).reachesMax).toBe(true);
    expect(describeCard(content, "card_hero_speed", 1).reachesMax).toBe(false);
  });

  it("negative gains keep their sign", () => {
    expect(describeCard(content, "card_respawn", 0).perLevel).toBe("-10% thời gian hồi sinh anh hùng mỗi cấp");
  });

  it("special max bonuses read as sentences", () => {
    expect(describeCard(content, "card_nho_tre", 0).maxBonus).toBe("Nhổ tre kích hoạt 2 lần");
    expect(describeCard(content, "card_unit_energy", 0).maxBonus).toBe("Mỗi địch bị hạ +2 năng lượng lính");
    expect(describeCard(content, "card_hero_atk", 0).maxBonus).toBe("+10% sát thương lên lính khiên địch");
  });

  it("skill and star unit cards name their target", () => {
    expect(describeCard(content, "card_nho_tre", 0).perLevel).toBe("+5% sức mạnh Nhổ tre mỗi cấp");
    expect(describeCard(content, "card_ngua_sat", 0).perLevel).toBe("+4% sức mạnh Ngựa sắt mỗi cấp");
    expect(describeCard(content, "card_base_hp", 0).perLevel).toBe("+6% máu nhà mỗi cấp");
  });

  it("every chapter card has a complete Vietnamese description", () => {
    for (const id of Object.keys(content.cards)) {
      const d = describeCard(content, id, 0);
      for (const text of [d.name, d.perLevel, d.maxBonus]) {
        expect(text, id).not.toMatch(/[{}]|ui\.|undefined|NaN/);
        expect(text.length, id).toBeGreaterThan(3);
      }
    }
  });
});

describe("cardIcon", () => {
  it("skill cards use the skill icon, unit cards a unit portrait", () => {
    expect(cardIcon(content, "card_nho_tre")).toEqual({ kind: "icon", id: "nho_tre" });
    expect(cardIcon(content, "card_ngua_sat")).toEqual({ kind: "unit", id: "ngua_sat" });
    expect(cardIcon(content, "card_spear_atk")).toEqual({ kind: "unit", id: "giaobinh" });
  });

  it("a class card prefers a unit the player owns", () => {
    expect(cardIcon(content, "card_cavalry_hp", ["voi_chin_nga"])).toEqual({ kind: "unit", id: "voi_chin_nga" });
  });

  it("hero and economy cards get a code icon", () => {
    expect(cardIcon(content, "card_hero_atk")).toEqual({ kind: "icon", id: "kiem_dong" });
    expect(cardIcon(content, "card_unit_energy")).toEqual({ kind: "icon", id: "bao_gao" });
    expect(cardIcon(content, "card_gold")).toEqual({ kind: "glyph", id: "gold" });
    expect(cardIcon(content, "card_hero_speed")).toEqual({ kind: "glyph", id: "speed" });
    expect(cardIcon(content, "card_respawn")).toEqual({ kind: "glyph", id: "respawn" });
  });
});
