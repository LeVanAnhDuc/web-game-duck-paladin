import { describe, expect, it } from "vitest";
import { RIG_MANIFEST } from "../../../art/manifest";
import { TEMPLATE_PARTS, type RigTemplate } from "../../../art/rig/templates";
import { skeletonFor } from "./config";
import { DEFAULT_PARAMS, createPose, pose } from "./poses";
import { buildSkeleton, rigScale, solve, weaponAngleOf, type BoneXform, type PartSpec, type RigSpec, type Skeleton } from "./skeleton";

/** A synthetic sheet: limbs 40x100 with the joint 15 px under the top, the rest centred. */
function synthetic(template: RigTemplate, over: Record<string, PartSpec> = {}): RigSpec {
  const parts: Record<string, PartSpec> = {};
  for (const name of TEMPLATE_PARTS[template]) {
    const limb = /Arm|arm|thigh|shin|Upper|Lower|Leg|tail/.test(name);
    parts[name] = limb ? { w: 40, h: 100, anchor: [0.5, 0.15] } : { w: 120, h: 120, anchor: [0.5, 0.5] };
  }
  parts.head = { w: 100, h: 90, anchor: [0.5, 0.95] };
  return { template, parts: { ...parts, ...over } };
}

const xforms = (s: Skeleton): BoneXform[] => s.bones.map(() => ({ x: 0, y: 0, rot: 0 }));
const at = (s: Skeleton, xf: BoneXform[], name: string): BoneXform => xf[s.index[name]!]!;

/** World position of a point `d` px along a bone's canonical (downward) axis. */
function along(xf: BoneXform, d: number): { x: number; y: number } {
  return { x: xf.x - Math.sin(xf.rot) * d, y: xf.y + Math.cos(xf.rot) * d };
}

describe("buildSkeleton (humanoid)", () => {
  const s = buildSkeleton(synthetic("humanoid"));
  const xf = xforms(s);
  solve(s, createPose("humanoid"), xf);

  it("hangs each lower limb from the end of its upper limb", () => {
    // limb 100 px, joint 15 px in at both ends (+4 px slicer pad): span = 96 - 11 - 11
    const span = 100 - 4 - 15 - (15 - 4);
    expect(at(s, xf, "forearmFront").y - at(s, xf, "upperArmFront").y).toBeCloseTo(span, 6);
    expect(at(s, xf, "shinFront").y - at(s, xf, "thighFront").y).toBeCloseTo(span, 6);
    expect(s.thigh).toBeCloseTo(span, 6);
  });

  it("stands on the ground: the soles touch y = 0", () => {
    const sole = along(at(s, xf, "shinFront"), s.shin);
    expect(sole.y).toBeCloseTo(0, 6);
    expect(s.height).toBeGreaterThan(200);
  });

  it("puts the head above the torso and the shoulders in its upper part", () => {
    const torso = at(s, xf, "torso");
    expect(at(s, xf, "head").y).toBeLessThan(torso.y - 80);
    expect(at(s, xf, "upperArmFront").y).toBeLessThan(torso.y - 60);
    expect(at(s, xf, "upperArmFront").x).toBeGreaterThan(at(s, xf, "upperArmBack").x);
  });

  it("draws back limbs first, then the torso, head, weapon and the front arm last", () => {
    const order = s.draw.map((i) => s.bones[i]!.name);
    const pos = (n: string): number => order.indexOf(n);
    expect(pos("upperArmBack")).toBeLessThan(pos("torso"));
    expect(pos("thighBack")).toBeLessThan(pos("torso"));
    expect(pos("head")).toBeGreaterThan(pos("torso"));
    expect(pos("weapon")).toBeGreaterThan(pos("head"));
    expect(order[order.length - 1]).toBe("upperArmFront");
    expect(order).toHaveLength(12);
  });

  it("keeps the planted foot on the ground through the walk cycle", () => {
    const p = createPose("humanoid");
    for (let i = 0; i < 32; i++) {
      pose("humanoid", "walk", i / 32, { ...DEFAULT_PARAMS, thigh: s.thigh, shin: s.shin }, p);
      solve(s, p, xf);
      const front = along(at(s, xf, "shinFront"), s.shin).y;
      const back = along(at(s, xf, "shinBack"), s.shin).y;
      expect(Math.max(front, back), `t=${i / 32}`).toBeCloseTo(0, 6);
    }
    expect(s.stride).toBeGreaterThan(0);
  });

  it("aims the weapon in the root's frame, whatever the arm does", () => {
    const p = createPose("humanoid");
    p.upperArmFront!.rot = 1.2;
    p.weapon!.rot = 0.3;
    solve(s, p, xf);
    expect(at(s, xf, "weapon").rot).toBeCloseTo(0.3 - s.weaponAngle, 6);
  });

  it("follows the accessory mount", () => {
    const shield = buildSkeleton(synthetic("humanoid"), { mount: "shield" });
    expect(shield.bones[shield.index.accessory!]!.parent).toBe(shield.index.torso);
    const order = shield.draw.map((i) => shield.bones[i]!.name);
    expect(order.indexOf("accessory")).toBeGreaterThan(order.indexOf("torso"));
    const cape = buildSkeleton(synthetic("humanoid"), { mount: "back" });
    expect(cape.draw.map((i) => cape.bones[i]!.name)[0]).toBe("accessory");
  });

  it("leaves a part the sheet left empty out of the drawing but keeps its joint", () => {
    const spec = synthetic("humanoid");
    const { weapon: _w, ...rest } = spec.parts;
    const s2 = buildSkeleton({ template: "humanoid", parts: rest });
    expect(s2.index.weapon).toBeDefined();
    expect(s2.draw.map((i) => s2.bones[i]!.name)).not.toContain("weapon");
  });

  it("turns a part drawn sideways back to the contract and measures it along its length", () => {
    // a forearm drawn pointing forward: 100 wide, 40 tall, elbow at the left
    const spec = synthetic("humanoid", { forearmFront: { w: 100, h: 40, anchor: [0.15, 0.5], rot: -90 } });
    const s2 = buildSkeleton(spec);
    const bone = s2.bones[s2.index.forearmFront!]!;
    expect(bone.imageRot).toBeCloseTo(Math.PI / 2, 6);
    const hand = s2.bones[s2.index.weapon!]!;
    expect(hand.y).toBeGreaterThan(50);
  });

  it("mirrors parts drawn facing left", () => {
    const s2 = buildSkeleton(synthetic("humanoid", { head: { w: 100, h: 90, anchor: [0.8, 0.9] } }), { mirror: ["head"] });
    const head = s2.bones[s2.index.head!]!;
    expect(head.flip).toBe(true);
    expect(head.origin[0]).toBeCloseTo(0.2, 6);
  });
});

describe("buildSkeleton (beasts)", () => {
  it("stands a quadruped on its hooves", () => {
    const s = buildSkeleton(synthetic("quadruped"));
    const xf = xforms(s);
    solve(s, createPose("quadruped"), xf);
    const hoof = along(at(s, xf, "frontLowerNear"), s.shin).y;
    expect(hoof).toBeCloseTo(0, 6);
    expect(at(s, xf, "head").x).toBeGreaterThan(at(s, xf, "tail").x);
  });

  it("hangs a breath effect at the mouth and keeps it out of the body height", () => {
    const plain = buildSkeleton(synthetic("quadruped"));
    const fx = buildSkeleton(synthetic("quadruped"), { mount: "fx" });
    expect(fx.fx).toBe(true);
    expect(fx.bones[fx.index.accessory!]!.parent).toBe(fx.index.head);
    expect(fx.height).toBeLessThanOrEqual(plain.height + 1e-6);
  });

  it("puts the chariot's wheel and the horse's hooves on the same ground", () => {
    const s = buildSkeleton(synthetic("chariot"));
    const xf = xforms(s);
    solve(s, createPose("chariot"), xf);
    expect(at(s, xf, "wheel").y + s.wheelRadius).toBeCloseTo(0, 6);
    expect(along(at(s, xf, "horseLegFrontNear"), s.thigh).y).toBeCloseTo(0, 6);
    expect(at(s, xf, "horseBody").x).toBeGreaterThan(at(s, xf, "chariotBody").x);
  });

  it("builds every imported rig", () => {
    for (const id of Object.keys(RIG_MANIFEST)) {
      const s = skeletonFor(id)!;
      expect(s.height, id).toBeGreaterThan(50);
      expect(s.draw.length, id).toBeGreaterThan(8);
    }
  });
});

describe("rigScale", () => {
  const s = { ...buildSkeleton(synthetic("quadruped")), width: 400, height: 300 };
  it("gives a soldier the on-screen height of its full-body art", () => {
    // art 200x250 fitted to 120 px tall: the rig is 120 px tall too
    expect(rigScale(s, { by: "height", px: 120 }, 200, 250) * 300).toBeCloseTo(120, 6);
  });
  it("gives a mount the art's width, capped at the art's height", () => {
    // wide art (340x170) fitted to 170 px wide is 85 px tall: the 4:3 rig is capped by that
    expect(rigScale(s, { by: "width", px: 170 }, 340, 170) * 300).toBeCloseTo(85, 6);
    // tall art: the width decides
    expect(rigScale(s, { by: "width", px: 170 }, 170, 200) * 400).toBeCloseTo(170, 6);
  });
});

describe("weaponAngleOf", () => {
  it("points from the grip to the far end", () => {
    expect(weaponAngleOf({ w: 250, h: 30, anchor: [0.3, 0.5] })).toBeCloseTo(0, 6);
    expect(weaponAngleOf({ w: 40, h: 200, anchor: [0.5, 0.2] })).toBeCloseTo(Math.PI / 2, 6);
    expect(weaponAngleOf({ w: 40, h: 200, anchor: [0.5, 0.7] })).toBeCloseTo(-Math.PI / 2, 6);
    // a gourd held at its centre has no axis: upright
    expect(weaponAngleOf({ w: 80, h: 90, anchor: [0.5, 0.5] })).toBeCloseTo(-Math.PI / 2, 6);
  });
});
