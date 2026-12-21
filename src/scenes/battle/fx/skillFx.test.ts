import { describe, expect, it } from "vitest";
import { content } from "../../../content";
import type { SkillDef } from "../../../core/types";
import {
  drawsAreaMark,
  facesHome,
  HEAL_LEAF_CAP,
  healLeafBudget,
  SHAKE_MAX_MS,
  SHAKE_MAX_PX,
  SLOW_TINT,
  STAKE_SPACING,
  skillArea,
  skillFxFor,
  skillShake,
  showsSweat,
  slowTintOver,
  stakeCount,
  statusWash,
  tintOver,
  WEAKEN_TINT,
} from "./skillFx";

const def = (id: string): SkillDef => {
  const d = content.skills[id];
  if (!d) throw new Error(id);
  return d;
};

describe("skillFxFor", () => {
  it("gives each chapter-1 skill its own effect", () => {
    const ids = ["nho_tre", "doi_non", "hoi_mau", "mua_ten", "khien", "com_nam", "sam_set", "trong_tran"];
    const kinds = ids.map((id) => skillFxFor(def(id)));
    expect(new Set(kinds).size).toBe(ids.length);
    expect(skillFxFor(def("nho_tre"))).toBe("bambooSweep");
    expect(skillFxFor(def("sam_set"))).toBe("lightning");
    expect(skillFxFor(def("com_nam"))).toBe("riceToBar");
  });

  it("falls back by effect kind for skills without a dedicated effect", () => {
    const base = { cost: 1, cooldownMs: 1, plusPct: 0, price: 0, signature: false };
    expect(skillFxFor({ ...base, id: "x", effect: { kind: "damage", amount: 1, radius: 10, offset: 0 } })).toBe("inkBurst");
    expect(skillFxFor({ ...base, id: "x", effect: { kind: "heal", amount: 1 } })).toBe("healLeaves");
    expect(skillFxFor({ ...base, id: "x", effect: { kind: "shield", amount: 1, durationMs: 1 } })).toBe("shieldRing");
    expect(skillFxFor({ ...base, id: "x", effect: { kind: "haste", pct: 0.1, durationMs: 1 } })).toBe("warDrum");
    expect(skillFxFor({ ...base, id: "x", effect: { kind: "unitEnergy", amount: 1 } })).toBe("riceToBar");
  });
});

describe("skillArea", () => {
  it("is where core deals the damage: hero x + offset, the skill's radius", () => {
    expect(skillArea(def("nho_tre"), 300)).toEqual({ centre: 350, radius: 70 });
    expect(skillArea(def("mua_ten"), 300)).toEqual({ centre: 450, radius: 90 });
    expect(skillArea(def("sam_set"), 300)).toEqual({ centre: 500, radius: 100 });
  });

  it("is centred on the hero for the wall, none for buffs", () => {
    expect(skillArea(def("doi_non"), 300)).toEqual({ centre: 300, radius: 60 });
    expect(skillArea(def("hoi_mau"), 300)).toBeNull();
    expect(skillArea(def("khien"), 300)).toBeNull();
  });
});

describe("drawsAreaMark", () => {
  it("marks the ground only for skills that hit an area, never for buffs", () => {
    for (const id of ["hoi_mau", "khien", "com_nam", "trong_tran"]) {
      const d = def(id);
      expect(drawsAreaMark(skillFxFor(d), skillArea(d, 300) !== null), id).toBe(false);
    }
    for (const id of ["nho_tre", "mua_ten", "sam_set"]) {
      const d = def(id);
      expect(drawsAreaMark(skillFxFor(d), skillArea(d, 300) !== null), id).toBe(true);
    }
    // the wall draws its own crack
    expect(drawsAreaMark("rockWall", true)).toBe(false);
  });
});

describe("healLeafBudget", () => {
  it("gives a small squad 4 leaves each", () => {
    expect(healLeafBudget(3, false)).toEqual({ perAlly: 4, total: HEAL_LEAF_CAP });
  });

  it("caps a crowd's heal at HEAL_LEAF_CAP leaves, at least one per ally until spent", () => {
    const b = healLeafBudget(40, false);
    expect(b.total).toBe(HEAL_LEAF_CAP);
    expect(b.perAlly).toBe(1);
    expect(healLeafBudget(12, false).perAlly * 12).toBeLessThanOrEqual(HEAL_LEAF_CAP);
  });

  it("is 30% under reduced motion, and nothing without allies", () => {
    expect(healLeafBudget(40, true).total).toBe(Math.round(HEAL_LEAF_CAP * 0.3));
    expect(healLeafBudget(0, false).perAlly).toBe(0);
  });
});

describe("skillShake", () => {
  it("shakes for the signatures and the lightning, within the motion limits", () => {
    for (const id of ["nho_tre", "doi_non", "sam_set"]) {
      const s = skillShake(def(id), false);
      expect(s).not.toBeNull();
      expect(s!.px).toBeLessThanOrEqual(SHAKE_MAX_PX);
      expect(s!.ms).toBeLessThanOrEqual(SHAKE_MAX_MS);
    }
    expect(SHAKE_MAX_PX).toBeLessThanOrEqual(6);
    expect(SHAKE_MAX_MS).toBeLessThanOrEqual(200);
    expect(skillShake(def("hoi_mau"), false)).toBeNull();
    expect(skillShake(def("mua_ten"), false)).toBeNull();
  });

  it("never shakes under reduced motion", () => {
    for (const id of ["nho_tre", "doi_non", "sam_set"]) expect(skillShake(def(id), true)).toBeNull();
  });
});

describe("chapter 4 effects", () => {
  const base = { cost: 1, cooldownMs: 1, plusPct: 0, price: 0, signature: false };

  it("stakes for a damage skill that slows, healLeaves for inspire", () => {
    const slow = { kind: "damage", amount: 1, radius: 60, offset: 40, slow: { pct: 0.4, durationMs: 3000 } } as const;
    expect(skillFxFor({ ...base, id: "x", effect: slow })).toBe("stakes");
    // even under an id that has its own effect: the slow is what the player must read
    expect(skillFxFor({ ...base, id: "mua_ten", effect: slow })).toBe("stakes");
    expect(skillFxFor({ ...base, id: "x", effect: { kind: "inspire", hpPct: 0.2, healPct: 0.15, durationMs: 8000 } })).toBe("healLeaves");
    // the stakes rise over the area core slows, and mark the ground there
    const def = { ...base, id: "x", effect: slow };
    expect(skillArea(def, 300)).toEqual({ centre: 340, radius: 60 });
    expect(drawsAreaMark("stakes", true)).toBe(true);
  });

  it("stakes span the area and thin out under reduced motion", () => {
    expect(stakeCount(60, false)).toBe(Math.floor(120 / STAKE_SPACING) + 1);
    expect(stakeCount(60, true)).toBeLessThan(stakeCount(60, false));
    expect(stakeCount(60, true)).toBeGreaterThanOrEqual(1);
    expect(stakeCount(5, false)).toBe(3);
  });

  it("the slow wash multiplies a part's own tint per channel", () => {
    expect(slowTintOver(undefined)).toBe(SLOW_TINT);
    expect(slowTintOver(0xffffff)).toBe(SLOW_TINT);
    expect(slowTintOver(0x000000)).toBe(0);
    const warmed = slowTintOver(0xff8040);
    expect(warmed >> 16).toBe(SLOW_TINT >> 16);
    expect(warmed & 0xff).toBe(Math.round((0x40 * (SLOW_TINT & 0xff)) / 255));
  });
});

describe("weaken effect (chapter 6)", () => {
  const base = { cost: 1, cooldownMs: 1, plusPct: 0, price: 0, signature: true };
  const weak: SkillDef = { ...base, id: "x", effect: { kind: "weaken", pct: 0.3, radius: 200, offset: 160, durationMs: 5000 } };

  it("a weaken gets its own effect over its own area", () => {
    expect(skillFxFor(weak)).toBe("weaken");
    expect(skillArea(weak, 300)).toEqual({ centre: 460, radius: 200 });
    expect(drawsAreaMark("weaken", true)).toBe(true);
  });

  it("the status wash is grey for weaken, water for slow, both multiplied, none otherwise", () => {
    expect(statusWash({ slowMs: 0, weakenMs: 0 })).toBeNull();
    expect(statusWash({ slowMs: 100, weakenMs: 0 })).toBe(SLOW_TINT);
    expect(statusWash({ slowMs: 0, weakenMs: 100 })).toBe(WEAKEN_TINT);
    expect(statusWash({ slowMs: 100, weakenMs: 100 })).toBe(tintOver(SLOW_TINT, WEAKEN_TINT));
  });
});

describe("rout marks (FR-71, chapter-7 design §4)", () => {
  it("a routed unit faces its own base; sweat drops show over it unless motion is reduced", () => {
    expect(facesHome({ routMs: 0 })).toBe(false);
    expect(facesHome({ routMs: 1 })).toBe(true);
    expect(showsSweat({ routMs: 1200 }, false)).toBe(true);
    // reduced motion: the facing only
    expect(showsSweat({ routMs: 1200 }, true)).toBe(false);
    expect(facesHome({ routMs: 1200 })).toBe(true);
    expect(showsSweat({ routMs: 0 }, false)).toBe(false);
  });
});
