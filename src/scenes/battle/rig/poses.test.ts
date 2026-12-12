import { describe, expect, it } from "vitest";
import type { RigTemplate } from "../../../art/rig/templates";
import {
  ATTACK_HIT,
  BONES,
  DEFAULT_PARAMS,
  RIDER_LEG_LIFT,
  RIDER_LEG_SWING,
  riderArmBehind,
  addPose,
  attackKeyTimes,
  attackStyleFor,
  attackT,
  attackWeight,
  blendPose,
  createPose,
  pose,
  type AttackStyle,
  type Clip,
  type Pose,
} from "./poses";

const TEMPLATES: RigTemplate[] = ["humanoid", "quadruped", "chariot", "rider"];
const STYLES: AttackStyle[] = ["thrust", "slash", "bow", "staff", "drum", "heal", "bite", "ram"];
/** The styles each template animates (attackStyleFor never pairs the others). */
const STYLES_OF: Record<RigTemplate, AttackStyle[]> = {
  humanoid: ["thrust", "slash", "bow", "staff", "drum", "heal"],
  quadruped: ["bite", "ram"],
  chariot: ["thrust"],
  rider: ["slash", "thrust"],
};
const CLIPS: Clip[] =["idle", "walk", "attack", "hit", "die"];
const DEG = Math.PI / 180;

const at = (template: RigTemplate, clip: Clip, t: number, style: AttackStyle = "slash", extra = {}): Pose =>
  pose(template, clip, t, { ...DEFAULT_PARAMS, style, ...extra }, createPose(template));

describe("pose", () => {
  // thousands of assertions: slow under a loaded full-suite run, not a hang
  it("writes every bone of the template, with finite values and joint angles in bounds", { timeout: 30_000 }, () => {
    for (const template of TEMPLATES)
      for (const clip of CLIPS)
        for (const style of STYLES)
          for (let i = 0; i <= 40; i++) {
            const p = at(template, clip, i / 40, style);
            expect(Object.keys(p).sort()).toEqual([...BONES[template]].sort());
            for (const [name, b] of Object.entries(p)) {
              const where = `${template} ${clip} ${style} t=${i / 40} ${name}`;
              expect(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.rot), where).toBe(true);
              // an arm may swing over the top (slash): one full turn at most
              expect(Math.abs(b.rot), where).toBeLessThanOrEqual(2 * Math.PI);
              expect(b.scale, where).toBeGreaterThanOrEqual(0);
              expect(b.scale, where).toBeLessThanOrEqual(1);
              if (name.startsWith("thigh")) expect(Math.abs(b.rot), where).toBeLessThanOrEqual(30 * DEG);
              if (name.startsWith("shin")) expect(b.rot, where).toBeGreaterThanOrEqual(-1e-9);
              if (name.startsWith("shin")) expect(b.rot, where).toBeLessThanOrEqual(36 * DEG);
            }
          }
  });

  it("loops the walk and the idle: the end of the cycle meets its start", () => {
    for (const template of TEMPLATES)
      for (const clip of ["walk", "idle"] as const) {
        const a = at(template, clip, 0);
        const b = at(template, clip, 1 - 1e-7);
        for (const n of BONES[template]) {
          expect(b[n]!.rot, `${template} ${clip} ${n}`).toBeCloseTo(a[n]!.rot, 4);
          expect(b[n]!.y, `${template} ${clip} ${n}`).toBeCloseTo(a[n]!.y, 4);
        }
      }
  });

  it("swings the legs in opposite phase", () => {
    for (let i = 0; i < 16; i++) {
      const t = i / 16;
      const h = at("humanoid", "walk", t);
      expect(h.thighFront!.rot).toBeCloseTo(-h.thighBack!.rot, 6);
      const q = at("quadruped", "walk", t);
      // diagonal gait: near-front with far-back, against far-front and near-back
      expect(q.frontUpperNear!.rot).toBeCloseTo(q.backUpperFar!.rot, 6);
      expect(q.frontUpperNear!.rot).toBeCloseTo(-q.frontUpperFar!.rot, 6);
      expect(q.backUpperNear!.rot).toBeCloseTo(q.frontUpperFar!.rot, 6);
      const c = at("chariot", "walk", t);
      expect(c.horseLegFrontNear!.rot).toBeCloseTo(-c.horseLegFrontFar!.rot, 6);
    }
    // and the arms against the legs on the same side
    const h = at("humanoid", "walk", 0.25);
    expect(h.thighFront!.rot).toBeLessThan(0);
    expect(h.upperArmFront!.rot).toBeGreaterThan(at("humanoid", "idle", 0).upperArmFront!.rot);
    // the legs reach the full ±28° once per cycle
    expect(h.thighFront!.rot).toBeCloseTo(-28 * DEG, 6);
  });

  it("bends the shin lagging the thigh, most in the swing, straight in mid-stance", () => {
    const shin = (t: number): number => at("humanoid", "walk", t).shinFront!.rot;
    let peak = 0;
    let best = -1;
    for (let i = 0; i < 100; i++) {
      if (shin(i / 100) > best) {
        best = shin(i / 100);
        peak = i / 100;
      }
    }
    expect(best).toBeGreaterThan(30 * DEG);
    // the thigh passes vertical moving forward at t = 0; the knee bends most a little after
    expect(peak).toBeGreaterThan(0.02);
    expect(peak).toBeLessThan(0.15);
    expect(shin(0.5)).toBeLessThan(2 * DEG);
  });

  it("has exactly one blow per attack, at ATTACK_HIT, where the lunge peaks", () => {
    for (const template of TEMPLATES)
      for (const style of STYLES_OF[template]) {
        const hit = ATTACK_HIT[style];
        const keys = attackKeyTimes(template, style);
        expect(keys.filter((k) => Math.abs(k - hit) < 1e-9), `${template} ${style}`).toHaveLength(1);
        expect(keys[0]).toBe(0);
        expect(keys[keys.length - 1]).toBe(1);
        if (style === "bow" || style === "heal") continue; // these do not step in
        let best = -Infinity;
        let bestT = 0;
        for (let i = 0; i <= 200; i++) {
          const x = at(template, "attack", i / 200, style).root!.x;
          if (x > best + 1e-9) {
            best = x;
            bestT = i / 200;
          }
        }
        expect(bestT, `${template} ${style}`).toBeCloseTo(hit, 2);
        expect(best).toBeGreaterThan(0);
      }
  });

  it("starts and ends an attack at the rest pose", () => {
    for (const template of TEMPLATES)
      for (const style of STYLES) {
        const a = at(template, "attack", 0, style);
        const b = at(template, "attack", 1, style);
        for (const n of BONES[template]) {
          const d = Math.abs(((b[n]!.rot - a[n]!.rot + Math.PI) % (2 * Math.PI)) - Math.PI);
          expect(d, `${template} ${style} ${n}`).toBeLessThan(1e-6);
        }
      }
  });

  it("shows the breath effect only around the blow", () => {
    const fx = { fx: true };
    expect(at("quadruped", "idle", 0.3, "bite", fx).accessory!.scale).toBe(0);
    expect(at("quadruped", "walk", 0.3, "bite", fx).accessory!.scale).toBe(0);
    expect(at("quadruped", "attack", 0.1, "bite", fx).accessory!.scale).toBe(0);
    expect(at("quadruped", "attack", 0.6, "bite", fx).accessory!.scale).toBeGreaterThan(0.9);
    // a saddle is always shown
    expect(at("quadruped", "attack", 0.1, "bite").accessory!.scale).toBe(1);
  });

  it("makes hit an additive recoil that starts and ends at zero, pushing backwards", () => {
    for (const template of TEMPLATES) {
      for (const t of [0, 1]) {
        const p = at(template, "hit", t);
        for (const n of BONES[template]) expect(Math.abs(p[n]!.x) + Math.abs(p[n]!.rot)).toBeLessThan(1e-9);
      }
      expect(at(template, "hit", 0.25).root!.x).toBeCloseTo(-4, 6);
    }
  });

  it("topples backwards when dying", () => {
    expect(at("humanoid", "die", 0).root!.rot).toBeCloseTo(0, 9);
    expect(at("humanoid", "die", 1).root!.rot).toBeCloseTo(-85 * DEG, 6);
  });

  it("turns the chariot wheel by the given angle", () => {
    expect(at("chariot", "walk", 0.3, "thrust", { wheelAngle: 2 }).wheel!.rot).toBe(2);
  });
});

describe("pose (rider)", () => {
  const legs = ["legFrontNear", "legFrontFar", "legBackNear", "legBackFar"] as const;

  it("walks the mount on a diagonal gait with the legs inside their swing", () => {
    for (let i = 0; i < 32; i++) {
      const r = at("rider", "walk", i / 32);
      expect(r.legFrontNear!.rot).toBeCloseTo(r.legBackFar!.rot, 9);
      expect(r.legFrontNear!.rot).toBeCloseTo(-r.legFrontFar!.rot, 9);
      expect(r.legBackNear!.rot).toBeCloseTo(r.legFrontFar!.rot, 9);
      for (const n of legs) expect(Math.abs(r[n]!.rot), n).toBeLessThanOrEqual(RIDER_LEG_SWING * DEG + 1e-9);
    }
  });

  it("lifts only the leg swinging forward and keeps the stance legs on the ground", () => {
    const thigh = 100;
    for (let i = 0; i < 64; i++) {
      const t = i / 64;
      const r = at("rider", "walk", t, "slash", { thigh });
      const next = at("rider", "walk", t + 1e-4, "slash", { thigh });
      for (const n of legs) {
        const forward = next[n]!.rot < r[n]!.rot - 1e-12;
        expect(r[n]!.y, n).toBeLessThanOrEqual(1e-12);
        expect(r[n]!.y, n).toBeGreaterThanOrEqual(-RIDER_LEG_LIFT * thigh - 1e-9);
        if (forward) continue;
        expect(r[n]!.y, `${n} t=${t}`).toBeCloseTo(0, 9);
        // a planted foot is on the ground: body drop + the swung leg's vertical reach = rest
        expect(r.body!.y + thigh * Math.cos(r[n]!.rot), `${n} t=${t}`).toBeCloseTo(thigh, 6);
      }
    }
  });

  it("swings the sword over the top and drives the lance forward at the blow", () => {
    expect(at("rider", "attack", ATTACK_HIT.slash, "slash").weapon!.rot).toBeGreaterThan(0); // down in front
    expect(at("rider", "attack", 0.35, "slash").weapon!.rot).toBeLessThan(-90 * DEG); // raised behind
    const lance = at("rider", "attack", ATTACK_HIT.thrust, "thrust");
    expect(lance.weapon!.rot).toBeCloseTo(0, 9); // level, at the foe
    expect(lance.rider!.rot).toBeGreaterThan(0); // leaning into it
  });

  it("leans the rider back on the wind-up and into the blow, but not under reduced motion", () => {
    for (const style of ["slash", "thrust"] as const) {
      const wind = at("rider", "attack", 0.32, style);
      const blow = at("rider", "attack", ATTACK_HIT[style], style);
      expect(wind.rider!.rot, style).toBeLessThan(0);
      expect(blow.rider!.rot, style).toBeGreaterThan(8 * DEG);
      expect(blow.rider!.x, style).toBeGreaterThan(0);
      const calm = at("rider", "attack", ATTACK_HIT[style], style, { calm: true });
      expect(calm.rider!.rot).toBe(0);
      expect(calm.rider!.x).toBe(0);
      expect(calm.weapon!.rot).toBeCloseTo(blow.weapon!.rot, 9); // the blow itself still lands
    }
  });

  it("puts the sword arm behind the rider while it is swung back, in front for the blow and at rest", () => {
    const behind = (t: number, style: AttackStyle = "slash"): boolean => riderArmBehind(at("rider", "attack", t, style).upperArm!.rot);
    expect(behind(0)).toBe(false);
    expect(behind(0.35)).toBe(true); // raised behind the head: the face stays clear
    expect(behind(ATTACK_HIT.slash)).toBe(false);
    expect(behind(1)).toBe(false);
    for (let i = 0; i <= 20; i++) expect(behind(i / 20, "thrust"), `thrust ${i / 20}`).toBe(false);
    expect(riderArmBehind(-200 * DEG)).toBe(true); // any turn of the same angle
  });

  it("sways an elephant's trunk wider than a horse tosses its head, and calms under reduced motion", () => {
    const peak = (clip: Clip, bone: string, extra: object): number =>
      Math.max(...Array.from({ length: 40 }, (_, i) => Math.abs(at("rider", clip, i / 40, "slash", extra)[bone]!.rot)));
    expect(peak("idle", "head", { trunk: true })).toBeGreaterThan(peak("idle", "head", { trunk: false }));
    expect(peak("walk", "accessory", {})).toBeGreaterThan(0);
    expect(peak("walk", "accessory", { calm: true })).toBeLessThan(peak("walk", "accessory", {}) * 0.5);
    // the weapon arm's walk swing is a flourish too
    expect(peak("walk", "upperArm", { calm: true }) - Math.abs(-15 * DEG)).toBeLessThan(peak("walk", "upperArm", {}) - Math.abs(-15 * DEG));
    // the legs still walk under reduced motion (the feet must not slide)
    expect(at("rider", "walk", 0.25, "slash", { calm: true }).legFrontNear!.rot).toBeCloseTo(-RIDER_LEG_SWING * DEG, 9);
  });
});

describe("pose helpers", () => {
  it("blends the short way round and leaves skipped bones on the base", () => {
    const a = createPose("humanoid");
    const b = createPose("humanoid");
    a.upperArmFront!.rot = -10 * DEG;
    b.upperArmFront!.rot = 350 * DEG;
    b.thighFront!.rot = 0.5;
    const out = blendPose(a, b, 0.5, createPose("humanoid"), new Set(["thighFront"]));
    expect(out.upperArmFront!.rot).toBeCloseTo(-10 * DEG, 6);
    expect(out.thighFront!.rot).toBe(0);
  });

  it("adds offsets", () => {
    const a = createPose("quadruped");
    const d = createPose("quadruped");
    a.root!.x = 3;
    d.root!.x = -1;
    expect(addPose(a, d).root!.x).toBe(2);
  });
});

describe("attackT", () => {
  it("recovers from the blow right after a strike, then stops", () => {
    expect(attackT(0, 1000, 1000, "slash", true)).toBe(0.5);
    expect(attackT(150, 850, 1000, "slash", true)).toBeCloseTo(0.75, 6);
    expect(attackT(300, 700, 1000, "slash", true)).toBeNull();
  });

  it("winds up so the blow lands as the core timer reaches 0", () => {
    expect(attackT(null, 300, 1000, "slash", true)).toBeCloseTo(0, 6);
    expect(attackT(null, 150, 1000, "slash", true)).toBeCloseTo(0.25, 6);
    expect(attackT(null, 1, 1000, "slash", true)).toBeCloseTo(0.5, 2);
    // walking units and idle units (timer parked at 0) do not wind up
    expect(attackT(null, 150, 1000, "slash", false)).toBeNull();
    expect(attackT(null, 0, 1000, "slash", true)).toBeNull();
  });

  it("fits a short interval", () => {
    expect(attackT(null, 200, 400, "thrust", true)).toBeCloseTo(0, 6);
  });

  it("weights the attack in and out", () => {
    expect(attackWeight(0)).toBe(0);
    expect(attackWeight(0.5)).toBe(1);
    expect(attackWeight(1)).toBe(0);
  });
});

describe("attackStyleFor", () => {
  it("reads the weapon from the id, else from class and ability", () => {
    expect(attackStyleFor("giong", "infantry", undefined, "humanoid")).toBe("slash");
    expect(attackStyleFor("trongdong", "support", "aura", "humanoid")).toBe("drum");
    expect(attackStyleFor("thaylang", "support", "heal", "humanoid")).toBe("heal");
    expect(attackStyleFor("giaobinh", "spear", undefined, "humanoid")).toBe("thrust");
    expect(attackStyleFor("cungthu", "archer", undefined, "humanoid")).toBe("bow");
    // danbinh holds a spear in his art: thrust by id; other infantry slash by class
    expect(attackStyleFor("danbinh", "infantry", undefined, "humanoid")).toBe("thrust");
    expect(attackStyleFor("an_giao_like", "infantry", undefined, "humanoid")).toBe("slash");
    expect(attackStyleFor("ngua_sat", "cavalry", "charge", "quadruped")).toBe("bite");
    expect(attackStyleFor("voi_chin_nga", "cavalry", "charge", "quadruped")).toBe("ram");
    expect(attackStyleFor("an_chienxa", "cavalry", "charge", "chariot")).toBe("thrust");
    // riders: swords on the elephants, a lance on the Han horse
    expect(attackStyleFor("haibatrung", "infantry", undefined, "rider")).toBe("slash");
    expect(attackStyleFor("batrieu", "infantry", undefined, "rider")).toBe("slash");
    expect(attackStyleFor("han_ky", "cavalry", "charge", "rider")).toBe("thrust");
    expect(attackStyleFor("voi_me_linh", "cavalry", "charge", "quadruped")).toBe("ram");
  });
});
