import { describe, expect, it } from "vitest";
import { ENHANCE } from "./balance";
import { enhance, enhanceCost, materialValue, previewEnhance, requiredValue } from "./forge";
import { newProfile, type GearInstance, type Profile } from "./profile";
import { createRng, type Rng } from "./rng";
import { testContent as c } from "./testFixtures";

const gear = (uid: string, plus: number, defId = "fireRain", kind: "skill" | "item" = "skill"): GearInstance => ({
  uid,
  kind,
  defId,
  plus,
});

const withGear = (list: GearInstance[], gold = 10000): Profile => ({ ...newProfile(c), gold, gear: list });

/** always rolls 0.99: fails every enhancement with rate < 0.99 */
const failRng: Rng = {
  next: () => 0.99,
  int: (min) => min,
  pick: <T>(items: readonly T[]): T => items[0] as T,
  state: () => 0,
};

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(`expected ok, got ${String((r as { reason?: string }).reason)}`);
  return r as Extract<T, { ok: true }>;
}

describe("values and costs", () => {
  it("materialValue = base price x (1 + plus x 0.5), by kind", () => {
    expect(materialValue(c, gear("a", 0))).toBe(200);
    expect(materialValue(c, gear("a", 2))).toBe(400);
    expect(materialValue(c, gear("a", 0, "bronzeHelm", "item"))).toBe(150);
  });

  it("requiredValue and enhanceCost scale with target.plus + 1", () => {
    expect(requiredValue(c, gear("t", 0))).toBe(200);
    expect(requiredValue(c, gear("t", 3))).toBe(800);
    expect(enhanceCost(c, gear("t", 0))).toBe(40);
    expect(enhanceCost(c, gear("t", 4))).toBe(200);
    expect(enhanceCost(c, gear("t", 0, "bronzeHelm", "item"))).toBe(30);
  });
});

describe("previewEnhance", () => {
  it("full bar from +0 gives rate 1", () => {
    const p = withGear([gear("t", 0), gear("m", 0)]);
    expect(previewEnhance(p, c, "t", ["m"])).toEqual({ ok: true, rate: 1, fill: 1, gold: 40 });
  });

  it("full bar from +9 gives rate 0.04", () => {
    const p = withGear([gear("t", 9), gear("m1", 10), gear("m2", 10)]);
    const r = ok(previewEnhance(p, c, "t", ["m1", "m2"]));
    expect(r.fill).toBe(1);
    expect(r.rate).toBe(ENHANCE.maxRate[9]);
    expect(r.rate).toBe(0.04);
  });

  it("half bar halves the rate", () => {
    const p = withGear([gear("t", 1), gear("m", 0)]);
    const r = ok(previewEnhance(p, c, "t", ["m"]));
    expect(r.fill).toBe(0.5);
    expect(r.rate).toBeCloseTo(0.45, 10);
  });

  it("does not fail on insufficient gold, so the UI can show the cost", () => {
    const p = withGear([gear("t", 0), gear("m", 0)], 0);
    expect(previewEnhance(p, c, "t", ["m"])).toEqual({ ok: true, rate: 1, fill: 1, gold: 40 });
  });
});

describe("enhance", () => {
  it("rate 1 always succeeds: plus +1, materials removed, gold charged", () => {
    const p = withGear([gear("t", 0), gear("m", 0)]);
    const r = ok(enhance(p, c, "t", ["m"], createRng(7)));
    expect(r.success).toBe(true);
    expect(r.profile.gear).toEqual([gear("t", 1)]);
    expect(r.profile.gold).toBe(10000 - 40);
    expect(p.gear).toHaveLength(2);
    expect(p.gold).toBe(10000);
  });

  it("failure keeps plus, still removes materials and charges gold", () => {
    const p = withGear([gear("t", 1), gear("m", 0)]);
    const r = ok(enhance(p, c, "t", ["m"], failRng));
    expect(r.success).toBe(false);
    expect(r.profile.gear).toEqual([gear("t", 1)]);
    expect(r.profile.gold).toBe(10000 - enhanceCost(c, gear("t", 1)));
  });

  it("succeeds when roll is below the rate and fails when at or above it", () => {
    const p = withGear([gear("t", 1), gear("m", 0)]);
    const at = (v: number): Rng => ({ ...failRng, next: () => v });
    expect(ok(enhance(p, c, "t", ["m"], at(0.44))).success).toBe(true);
    expect(ok(enhance(p, c, "t", ["m"], at(0.45))).success).toBe(false);
  });

  it("rejects insufficient gold without changing the profile", () => {
    const p = withGear([gear("t", 0), gear("m", 0)], 39);
    expect(enhance(p, c, "t", ["m"], createRng(1))).toEqual({ ok: false, reason: "insufficientGold" });
  });

  it("rejects +10 targets with maxLevel", () => {
    const p = withGear([gear("t", 10), gear("m", 0)]);
    expect(enhance(p, c, "t", ["m"], createRng(1))).toEqual({ ok: false, reason: "maxLevel" });
    expect(previewEnhance(p, c, "t", ["m"])).toEqual({ ok: false, reason: "maxLevel" });
  });

  it("rejects bad target or material sets as invalid and leaves the profile unchanged", () => {
    const list = [
      gear("t", 0),
      gear("m1", 0),
      gear("m2", 0),
      gear("m3", 0),
      gear("m4", 0),
      gear("m5", 0),
      gear("m6", 0),
      gear("worn", 0),
    ];
    const p = withGear(list);
    p.loadouts.giong = { items: [null, null], skills: ["worn", null, null] };
    const snapshot = structuredClone(p);
    const cases: string[][] = [
      [],
      ["m1", "m2", "m3", "m4", "m5", "m6"],
      ["m1", "m1"],
      ["t"],
      ["m1", "t"],
      ["worn"],
      ["m1", "worn"],
      ["ghost"],
    ];
    for (const mats of cases) {
      expect(enhance(p, c, "t", mats, createRng(1))).toEqual({ ok: false, reason: "invalid" });
      expect(previewEnhance(p, c, "t", mats)).toEqual({ ok: false, reason: "invalid" });
    }
    expect(enhance(p, c, "nope", ["m1"], createRng(1))).toEqual({ ok: false, reason: "invalid" });
    expect(p).toEqual(snapshot);
  });

  it("rejects signature skills and unknown defs as targets", () => {
    const p = withGear([gear("sig", 0, "ironWhip"), gear("bad", 0, "ghostDef"), gear("m", 0)]);
    for (const uid of ["sig", "bad"]) {
      expect(enhance(p, c, uid, ["m"], createRng(1))).toEqual({ ok: false, reason: "invalid" });
      expect(previewEnhance(p, c, uid, ["m"])).toEqual({ ok: false, reason: "invalid" });
    }
  });

  it("accepts exactly 5 materials", () => {
    const p = withGear([gear("t", 0), ...["a", "b", "c", "d", "e"].map((u) => gear(u, 0))]);
    expect(ok(enhance(p, c, "t", ["a", "b", "c", "d", "e"], createRng(1))).profile.gear).toHaveLength(1);
  });
});
