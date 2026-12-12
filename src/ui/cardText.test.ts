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
    expect(describeCard(content, "card_unit_regen", 0).maxBonus).toBe("Mỗi địch bị hạ +2 năng lượng lính");
    expect(describeCard(content, "card_hero_atk", 0).maxBonus).toBe("+10% sát thương lên lính khiên địch");
  });

  it("skill and star unit cards name their target", () => {
    expect(describeCard(content, "card_nho_tre", 0).perLevel).toBe("+5% sức mạnh Nhổ tre mỗi cấp");
    expect(describeCard(content, "card_ngua_sat", 0).perLevel).toBe("+4% sức mạnh Ngựa sắt mỗi cấp");
    expect(describeCard(content, "card_base_hp", 0).perLevel).toBe("+6% máu nhà mỗi cấp");
  });

  it("every chapter card has a complete Vietnamese description", () => {
    for (const id of Object.keys(content.cards)) {
      for (const level of [0, 1, content.cards[id]!.maxLevel]) {
        const d = describeCard(content, id, level);
        for (const text of [d.name, d.perLevel, d.maxBonus, d.value]) {
          expect(text, id).not.toMatch(/[{}]|ui\.|undefined|NaN/);
          expect(text.length, id).toBeGreaterThan(3);
        }
      }
    }
  });
});

describe("describeCard value line (current → next)", () => {
  it("shows the total now and after the pick, on the curve", () => {
    expect(describeCard(content, "card_unit_regen", 9).value).toBe("Hồi năng lượng lính +27% → +30%");
    expect(describeCard(content, "card_unit_regen", 15).value).toBe("Hồi năng lượng lính +37.5% → +39%");
    expect(describeCard(content, "card_skill_regen", 0).value).toBe("Hồi năng lượng kỹ năng +0% → +3%");
  });

  it("cooldown cards read as a shrinking wait, capped at -30%", () => {
    expect(describeCard(content, "card_unit_cooldown", 10).value).toBe("Thời gian chờ triệu lính -20% → -21%");
    expect(describeCard(content, "card_skill_cooldown", 19).value).toBe("Thời gian chờ kỹ năng -29% → -30%");
  });

  it("says tối đa at the max level", () => {
    const d = describeCard(content, "card_skill_cooldown", 20);
    expect(d.value).toBe("Thời gian chờ kỹ năng -30% (tối đa)");
    expect(d.from).toBe(20);
    expect(d.to).toBe(20);
    expect(describeCard(content, "card_spear_atk", 5).value).toBe("Công lính giáo +20% (tối đa)");
  });

  it("works for every card, linear ones too", () => {
    expect(describeCard(content, "card_spear_atk", 2).value).toBe("Công lính giáo +8% → +12%");
    expect(describeCard(content, "card_nho_tre", 0).value).toBe("Sức mạnh Nhổ tre +0% → +5%");
    expect(describeCard(content, "card_gold", 10).value).toBe("Vàng nhận được +30% → +31.5%");
    expect(describeCard(content, "card_base_hp", 4).value).toBe("Máu nhà +24% → +30%");
  });

  it("the new cards are named in Vietnamese", () => {
    expect(describeCard(content, "card_unit_regen", 0).name).toBe("Thẻ nguồn năng lượng lính");
    expect(describeCard(content, "card_skill_regen", 0).name).toBe("Thẻ nguồn năng lượng kỹ năng");
    expect(describeCard(content, "card_unit_cooldown", 0).name).toBe("Thẻ triệu lính nhanh");
    expect(describeCard(content, "card_skill_cooldown", 0).name).toBe("Thẻ kỹ năng hồi nhanh");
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
    expect(cardIcon(content, "card_gold")).toEqual({ kind: "glyph", id: "gold" });
    expect(cardIcon(content, "card_hero_speed")).toEqual({ kind: "glyph", id: "speed" });
    expect(cardIcon(content, "card_respawn")).toEqual({ kind: "glyph", id: "respawn" });
  });

  it("the cards-wave cards each get their own glyph", () => {
    expect(cardIcon(content, "card_unit_regen")).toEqual({ kind: "glyph", id: "unitRegen" });
    expect(cardIcon(content, "card_skill_regen")).toEqual({ kind: "glyph", id: "skillRegen" });
    expect(cardIcon(content, "card_unit_cooldown")).toEqual({ kind: "glyph", id: "unitCooldown" });
    expect(cardIcon(content, "card_skill_cooldown")).toEqual({ kind: "glyph", id: "skillCooldown" });
  });
});
