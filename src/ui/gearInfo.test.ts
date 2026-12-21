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

  it("the max level shows no next line, and +9 is rose", () => {
    const g = describeGear(content, { kind: "item", defId: "kiem_dong", plus: 10 });
    expect(g?.next).toBeNull();
    expect(g?.tier).toBe("rose");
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

describe("skillEffectText chapter 3 effects", () => {
  it("a wall with a base heal names both numbers, scaled by power", () => {
    const e = { kind: "wall", hp: 300, damage: 0, radius: 50, durationMs: 4000, baseHeal: 200 } as const;
    expect(skillEffectText(e, 1.5)).toBe("Dựng tường 450 máu, hồi 300 máu cho thành");
    expect(skillEffectText({ ...e, baseHeal: undefined })).toBe("Dựng tường 300 máu");
  });

  it("a summon says how many, which unit and for how long (power scales only the time)", () => {
    const e = { kind: "summon", unitId: "danbinh", count: 3, lifeMs: 10000, spacing: 30 } as const;
    expect(skillEffectText(e)).toBe("Gọi 3 Dân binh trong 10 giây");
    expect(skillEffectText(e, 1.5)).toBe("Gọi 3 Dân binh trong 15 giây");
  });
});

describe("skillEffectText chapter 5 effects", () => {
  it("a rush haste adds the faster summon cooldown, unscaled by power", () => {
    const e = { kind: "haste", pct: 0.6, durationMs: 6000, summonCdPct: 1 } as const;
    expect(skillEffectText(e)).toBe("Lính nhanh hơn 60% trong 6 giây, lính hồi nhanh 100%");
    expect(skillEffectText(e, 1.5)).toBe("Lính nhanh hơn 90% trong 6 giây, lính hồi nhanh 100%");
  });

  it("a summon with offset says the allies land ahead", () => {
    const e = { kind: "summon", unitId: "danbinh", count: 3, lifeMs: 10000, spacing: 30, offset: 160 } as const;
    expect(skillEffectText(e)).toBe("Gọi 3 Dân binh phía trước trong 10 giây");
  });
});

describe("skillEffectText", () => {
  it("scales the main number and keeps durations", () => {
    expect(skillEffectText({ kind: "shield", amount: 100, durationMs: 5000 }, 1.5)).toBe("Khiên 150 máu trong 5 giây");
    expect(skillEffectText({ kind: "haste", pct: 0.2, durationMs: 4000 }, 1.5)).toBe("Lính nhanh hơn 30% trong 4 giây");
  });
});

describe("skillEffectText chapter 4 effects", () => {
  it("a damage with slow names the slow, and power scales only the damage", () => {
    const e = { kind: "damage", amount: 100, radius: 60, offset: 40, slow: { pct: 0.4, durationMs: 3000 } } as const;
    expect(skillEffectText(e)).toBe("Gây 100 sát thương vùng, làm chậm 40% trong 3 giây");
    expect(skillEffectText(e, 1.5)).toBe("Gây 150 sát thương vùng, làm chậm 40% trong 3 giây");
    expect(skillEffectText({ kind: "damage", amount: 100, radius: 60, offset: 40 })).toBe("Gây 100 sát thương vùng");
  });

  it("inspire names the max hp, the heal and the time, power scaling only the heal", () => {
    const e = { kind: "inspire", hpPct: 0.2, healPct: 0.15, durationMs: 8000 } as const;
    expect(skillEffectText(e)).toBe("Lính thêm 20% máu tối đa trong 8 giây, hồi 15% máu");
    expect(skillEffectText(e, 1.2)).toBe("Lính thêm 20% máu tối đa trong 8 giây, hồi 18% máu");
  });
});

describe("skillEffectText chapter 6 effects", () => {
  it("a weaken names the cut and the time, unscaled by power", () => {
    const e = { kind: "weaken", pct: 0.3, radius: 200, offset: 160, durationMs: 5000 } as const;
    expect(skillEffectText(e)).toBe("Quân địch trong vùng đánh yếu đi 30% trong 5 giây");
    expect(skillEffectText(e, 1.5)).toBe("Quân địch trong vùng đánh yếu đi 30% trong 5 giây");
  });

  it("a damage with stun adds the stun and the boss's half, power scales only the damage", () => {
    const e = { kind: "damage", amount: 100, radius: 90, offset: 120, stun: { ms: 1500 } } as const;
    expect(skillEffectText(e)).toBe("Gây 100 sát thương vùng, làm choáng 1.5 giây (trùm 0.8 giây)");
    expect(skillEffectText(e, 1.5)).toBe("Gây 150 sát thương vùng, làm choáng 1.5 giây (trùm 0.8 giây)");
  });
});

describe("skillEffectText chapter 7 effects", () => {
  it("a damage with both stun and rout lists both", () => {
    const e = { kind: "damage", amount: 100, radius: 90, offset: 120, stun: { ms: 1500 }, rout: { ms: 2500 } } as const;
    expect(skillEffectText(e)).toBe(
      "Gây 100 sát thương vùng, làm choáng 1.5 giây (trùm 0.8 giây), quân trúng đòn tháo chạy 2.5 giây, trùm 1.3 giây",
    );
  });

  it("a damage with rout adds the rout and the boss's half, power scales only the damage", () => {
    const e = { kind: "damage", amount: 260, radius: 100, offset: 160, rout: { ms: 2500 } } as const;
    expect(skillEffectText(e)).toBe("Gây 260 sát thương vùng, quân trúng đòn tháo chạy 2.5 giây, trùm 1.3 giây");
    expect(skillEffectText(e, 1.5)).toBe("Gây 390 sát thương vùng, quân trúng đòn tháo chạy 2.5 giây, trùm 1.3 giây");
  });
});
