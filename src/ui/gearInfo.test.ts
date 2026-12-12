import { describe, expect, it } from "vitest";
import { content } from "../content";
import type { Modifier } from "../core/types";
import { describeGear, skillEffectText } from "./gearInfo";

describe("describeGear (FR-40 popover)", () => {
  it("a skill: name +N, type, effect at the current level, the next level, cost and cooldown", () => {
    const g = describeGear(content, { kind: "skill", defId: "mua_ten", plus: 3 });
    expect(g).toMatchObject({
      title: "Mưa tên +3",
      plus: 3,
      tier: "green",
      type: "Kỹ năng",
      // 70 × (1 + 3 × 0.05) = 80.5
      effect: "Gây 81 sát thương vùng",
      next: "+4: Gây 84 sát thương vùng",
      cost: "35 năng lượng · hồi chiêu 8 giây",
    });
  });

  it("+0 has no '+0' in the title", () => {
    expect(describeGear(content, { kind: "skill", defId: "hoi_mau", plus: 0 })?.title).toBe("Hồi máu");
  });

  it("an item: every modifier scaled by the plus, no energy cost", () => {
    const g = describeGear(content, { kind: "item", defId: "giap_sat", plus: 0 });
    expect(g).toMatchObject({ title: "Giáp sắt", type: "Vật phẩm", effect: "+15% máu anh hùng", cost: null, tier: "plain" });
    expect(g?.next).toMatch(/^\+1: \+15\.\d% máu anh hùng$/);
  });

  it("the max level shows no next line, and +9 is purple", () => {
    const g = describeGear(content, { kind: "item", defId: "kiem_dong", plus: 10 });
    expect(g?.next).toBeNull();
    expect(g?.tier).toBe("purple");
    expect(g?.maxed).toBe(true);
  });

  it("a ★ skill says so and has no next level (it is never forged)", () => {
    const g = describeGear(content, { kind: "skill", defId: "nho_tre", plus: 0 });
    expect(g?.type).toBe("Kỹ năng ★");
    expect(g?.next).toBeNull();
    expect(g?.effect).toBe("Gây 120 sát thương vùng");
  });

  it("battle modifiers raise the power and cut the cooldown", () => {
    const mods: Modifier[] = [
      { target: { skillId: "mua_ten" }, stat: "power", pct: 0.1 },
      { target: "economy", stat: "skillCooldown", pct: -0.25 },
    ];
    const g = describeGear(content, { kind: "skill", defId: "mua_ten", plus: 0 }, mods);
    expect(g?.effect).toBe("Gây 77 sát thương vùng");
    expect(g?.cost).toBe("35 năng lượng · hồi chiêu 6 giây");
  });

  it("an unknown id gives null", () => {
    expect(describeGear(content, { kind: "item", defId: "nope", plus: 0 })).toBeNull();
  });
});

describe("skillEffectText", () => {
  it("scales the main number and keeps durations", () => {
    expect(skillEffectText({ kind: "shield", amount: 100, durationMs: 5000 }, 1.5)).toBe("Khiên 150 máu trong 5 giây");
    expect(skillEffectText({ kind: "haste", pct: 0.2, durationMs: 4000 }, 1.5)).toBe("Lính nhanh hơn 30% trong 4 giây");
  });
});
