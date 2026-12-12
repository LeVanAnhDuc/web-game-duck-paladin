import { describe, expect, it } from "vitest";
import { content as c } from "../../content";
import { ENHANCE } from "../../core/balance";
import { enhanceCost, previewEnhance } from "../../core/forge";
import { newProfile, type GearInstance, type Profile } from "../../core/profile";
import type { Rng } from "../../core/rng";
import { shopModel } from "./shopModel";
import {
  failLine,
  cleanSelection,
  emptySelection,
  failShake,
  FORGE_FX,
  forgeBurst,
  forgeInventory,
  forgePreview,
  forgeRun,
  materialRefusal,
  nextLevelLine,
  ratePct,
  refusalText,
  tapInventory,
  type ForgeSelection,
} from "./forgeModel";

const skill = (uid: string, plus = 0, defId = "hoi_mau"): GearInstance => ({ uid, kind: "skill", defId, plus });
const item = (uid: string, plus = 0, defId = "kiem_dong"): GearInstance => ({ uid, kind: "item", defId, plus });

function profile(gear: GearInstance[], gold = 10_000): Profile {
  const p = newProfile(c);
  p.gold = gold;
  p.gear = gear;
  return p;
}

const fixedRng = (v: number): Rng => ({ next: () => v, int: (min) => min, pick: <T>(xs: readonly T[]): T => xs[0] as T, state: () => 0 });

const sel = (targetUid: string | null, materialUids: string[] = []): ForgeSelection => ({ targetUid, materialUids });

describe("forgeInventory", () => {
  it("lists skills and items in purchase order, with who wears them and their role", () => {
    const p = profile([skill("g1"), item("g2"), skill("g3", 2)]);
    p.loadouts["giong"]!.items[0] = "g2";
    const list = forgeInventory(p, c, sel("g1", ["g3"]));
    expect(list.map((x) => [x.gear.uid, x.equippedBy, x.role])).toEqual([
      ["g1", null, "target"],
      ["g2", "giong", null],
      ["g3", null, "material"],
    ]);
  });

  it("never lists a ★ skill (forged through cards instead)", () => {
    const p = profile([skill("g1", 0, "nho_tre"), skill("g2")]);
    expect(forgeInventory(p, c, emptySelection()).map((x) => x.gear.uid)).toEqual(["g2"]);
  });
});

describe("selection rules", () => {
  const p = profile([skill("g1"), skill("g2"), item("g3"), item("g4"), item("g5"), item("g6"), item("g7"), item("g8")]);

  it("the first tap picks the target, tapping it again clears everything", () => {
    const a = tapInventory(p, emptySelection(), "g1");
    expect(a.selection).toEqual(sel("g1"));
    const b = tapInventory(p, sel("g1", ["g2"]), "g1");
    expect(b.selection).toEqual(emptySelection());
  });

  it("later taps add materials and tapping a material takes it out", () => {
    const a = tapInventory(p, sel("g1"), "g2");
    expect(a).toEqual({ selection: sel("g1", ["g2"]), refusal: null });
    expect(tapInventory(p, a.selection, "g2").selection).toEqual(sel("g1"));
  });

  it("refuses the target itself, worn gear, a duplicate and a sixth material", () => {
    const worn = profile([skill("g1"), item("g2"), item("g3")]);
    worn.loadouts["giong"]!.items[0] = "g2";
    expect(materialRefusal(worn, sel("g1"), "g2")).toBe("equipped");
    expect(tapInventory(worn, sel("g1"), "g2")).toEqual({ selection: sel("g1"), refusal: "equipped" });
    expect(materialRefusal(p, sel("g1"), "g1")).toBe("self");
    expect(materialRefusal(p, sel("g1", ["g2"]), "g2")).toBe("duplicate");
    expect(materialRefusal(p, sel(null), "g2")).toBe("noTarget");
    const full = sel("g1", ["g2", "g3", "g4", "g5", "g6"]);
    expect(full.materialUids).toHaveLength(ENHANCE.maxMaterials);
    expect(tapInventory(p, full, "g7").refusal).toBe("full");
  });

  it("names every refusal in Vietnamese", () => {
    expect(refusalText("equipped")).toBe("Món đang đeo không làm nguyên liệu được. Gỡ ở màn Chuẩn bị.");
    expect(refusalText("self")).toBe("Không dùng chính món đang rèn làm nguyên liệu");
    expect(refusalText("duplicate")).toBe("Món này đã ở ô nguyên liệu");
    expect(refusalText("full")).toBe(`Đã đủ ${ENHANCE.maxMaterials} nguyên liệu`);
  });

  it("cleanSelection drops consumed, worn and repeated pieces", () => {
    const q = profile([skill("g1"), item("g2"), item("g3")]);
    q.loadouts["giong"]!.items[0] = "g3";
    expect(cleanSelection(q, sel("g1", ["g2", "g2", "gone", "g3"]))).toEqual(sel("g1", ["g2"]));
    expect(cleanSelection(q, sel("gone", ["g2"]))).toEqual(emptySelection());
  });
});

describe("forgePreview", () => {
  it("maps core's preview: rate, fill, gold, the bar's max rate", () => {
    const p = profile([skill("g1", 4), skill("g2"), skill("g3")]);
    const v = forgePreview(p, c, sel("g1", ["g2", "g3"]));
    const core = previewEnhance(p, c, "g1", ["g2", "g3"]);
    if (!core.ok) throw new Error("core refused");
    expect(v.rate).toBe(core.rate);
    expect(v.fill).toBe(core.fill);
    expect(v.gold).toBe(core.gold);
    expect(v.maxRate).toBe(ENHANCE.maxRate[4]);
    expect(v.canForge).toBe(true);
    expect(v.blocker).toBeNull();
  });

  it("shows the cost but blocks without materials, without gold, and at the max level", () => {
    const p = profile([skill("g1", 2), skill("g2")], 0);
    const none = forgePreview(p, c, sel("g1"));
    expect(none.gold).toBe(enhanceCost(c, skill("g1", 2)));
    expect(none.canForge).toBe(false);
    expect(none.blocker).toBe("Thêm ít nhất 1 nguyên liệu");
    const poor = forgePreview(p, c, sel("g1", ["g2"]));
    expect(poor.canForge).toBe(false);
    expect(poor.shortBy).toBe(poor.gold);
    expect(poor.blocker).toBe(`Thiếu ${poor.gold} vàng`);
    expect(poor.rate).toBeGreaterThan(0);
    const top = forgePreview(profile([skill("g1", ENHANCE.maxPlus), skill("g2")]), c, sel("g1", ["g2"]));
    expect(top.canForge).toBe(false);
    expect(top.blocker).toBe("Đã đạt cấp tối đa");
    expect(top.nextLine).toBe(`Đã đạt +${ENHANCE.maxPlus}, cấp tối đa`);
  });

  it("asks for a target when none is picked", () => {
    const v = forgePreview(profile([skill("g1")]), c, emptySelection());
    expect(v.target).toBeNull();
    expect(v.blocker).toBe("Chạm một món trong kho để rèn");
  });

  it("formats the chance with a decimal only below 10%", () => {
    expect(ratePct(0.35)).toBe("35");
    expect(ratePct(0.04)).toBe("4");
    expect(ratePct(0.024)).toBe("2.4");
    expect(ratePct(1)).toBe("100");
  });
});

describe("nextLevelLine", () => {
  it("skills: the effect's number now and next, and the total bonus at the next level", () => {
    // hoi_mau heals 150, +5% per level: +5 = 187.5, +6 = 195
    expect(nextLevelLine(c, skill("g", 5))).toBe("+5 → +6: hồi máu 188 → 195 (+30%)");
    expect(nextLevelLine(c, skill("g", 0))).toBe("+0 → +1: hồi máu 150 → 158 (+5%)");
  });

  it("items: each modifier's percent now and next", () => {
    expect(nextLevelLine(c, item("g", 0))).toMatch(/^\+0 → \+1: \+15% → \+15\.\d% công anh hùng$/);
  });
});

describe("forgeRun", () => {
  it("success raises the target, spends gold and uses up the materials", () => {
    const p = profile([skill("g1", 1), skill("g2"), item("g3")]);
    const r = forgeRun(p, c, sel("g1", ["g2"]), fixedRng(0));
    if (!r.ok) throw new Error(r.message);
    expect(r.success).toBe(true);
    expect(r.plus).toBe(2);
    expect(r.profile.gear.map((g) => g.uid)).toEqual(["g1", "g3"]);
    expect(r.profile.gold).toBe(p.gold - enhanceCost(c, skill("g1", 1)));
  });

  it("failure keeps the level but still uses up materials and gold", () => {
    const p = profile([skill("g1", 6), skill("g2")]);
    const r = forgeRun(p, c, sel("g1", ["g2"]), fixedRng(0.999));
    if (!r.ok) throw new Error(r.message);
    expect(r.success).toBe(false);
    expect(r.plus).toBe(6);
    expect(r.profile.gear.map((g) => g.uid)).toEqual(["g1"]);
    expect(r.profile.gold).toBeLessThan(p.gold);
  });

  it("a refused attempt changes nothing and says why", () => {
    const p = profile([skill("g1"), skill("g2")], 0);
    const r = forgeRun(p, c, sel("g1", ["g2"]), fixedRng(0));
    expect(r).toEqual({ ok: false, reason: "insufficientGold", message: "Không đủ vàng" });
  });
});

describe("result effect budget", () => {
  it("bursts sparks on success, smoke on failure, 30% of each under reduced motion", () => {
    expect(forgeBurst(true, false)).toEqual({ sparks: 26, smoke: 0, perMaterial: 5 });
    expect(forgeBurst(false, false).smoke).toBe(10);
    expect(forgeBurst(true, true).sparks).toBe(Math.round(26 * 0.3));
    expect(forgeBurst(false, true).smoke).toBe(3);
  });

  it("shakes a failed piece briefly after the blow, never under reduced motion", () => {
    expect(Math.abs(failShake(30, false))).toBeGreaterThan(0);
    expect(failShake(500, false)).toBe(0);
    expect(failShake(-10, false)).toBe(0);
    for (const ms of [0, 30, 100, 300]) expect(failShake(ms, true)).toBe(0);
    expect(FORGE_FX.strike).toBeLessThan(FORGE_FX.end);
  });
});

describe("shop card level", () => {
  it("shows the highest forge level among owned copies, none at +0", () => {
    const p = profile([skill("a", 2), skill("b", 5), item("c", 7), item("d", 0, "giap_sat")]);
    const m = shopModel(p, c);
    expect(m.skills.find((e) => e.id === "hoi_mau")).toMatchObject({ owned: 2, bestPlus: 5 });
    expect(m.items.find((e) => e.id === "kiem_dong")).toMatchObject({ owned: 1, bestPlus: 7 });
    expect(m.items.find((e) => e.id === "giap_sat")?.bestPlus).toBeUndefined();
  });
});

describe("failLine", () => {
  it("never says +0: a failure at +0 keeps the level", () => {
    expect(failLine(0)).not.toContain("+0");
    expect(failLine(0)).toContain("giữ nguyên cấp");
    expect(failLine(3)).toContain("+3");
  });
});
