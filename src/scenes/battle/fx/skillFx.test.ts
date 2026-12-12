import { describe, expect, it } from "vitest";
import { content } from "../../../content";
import type { SkillDef } from "../../../core/types";
import { drawsAreaMark, HEAL_LEAF_CAP, healLeafBudget, SHAKE_MAX_MS, SHAKE_MAX_PX, skillArea, skillFxFor, skillShake } from "./skillFx";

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
