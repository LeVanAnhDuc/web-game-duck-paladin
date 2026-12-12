import { describe, expect, it } from "vitest";
import { RIG_MANIFEST } from "../../../art/manifest";
import { TEMPLATE_PARTS, type RigTemplate } from "../../../art/rig/templates";
import { skeletonFor } from "./config";
import { BONES, DEFAULT_PARAMS, createPose, pose } from "./poses";
import { CHIBI, LIMB_WIDTH, NECK_Y, buildSkeleton, weaponLengthOf, proportion, rigScale, solve, stretchFor, weaponAngleOf, type BoneXform, type PartSpec, type RigSpec, type Skeleton } from "./skeleton";

/**
 * A synthetic sheet: limbs 40x100 with the joint 15 px under the top, the rest centred. The
 * humanoid torso is tall enough that the chibi targets leave the limbs at full length.
 */
function synthetic(template: RigTemplate, over: Record<string, PartSpec> = {}): RigSpec {
  const parts: Record<string, PartSpec> = {};
  for (const name of TEMPLATE_PARTS[template]) {
    const limb = /Arm|arm|thigh|shin|Upper|Lower|Leg|^leg|tail/.test(name);
    parts[name] = limb ? { w: 40, h: 100, anchor: [0.5, 0.15] } : { w: 120, h: 120, anchor: [0.5, 0.5] };
  }
  parts.head = { w: 100, h: 90, anchor: [0.5, 0.95] };
  if (template === "humanoid") parts.torso = { w: 120, h: 400, anchor: [0.5, 0.5] };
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
    expect(at(s, xf, "head").y).toBeLessThan(torso.y - 250);
    expect(at(s, xf, "upperArmFront").y).toBeLessThan(torso.y - 200);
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
    // a shield rides the near forearm, drawn over it; the weapon moves to the far hand
    const shield = buildSkeleton(synthetic("humanoid"), { mount: "shield" });
    expect(shield.bones[shield.index.accessory!]!.parent).toBe(shield.index.forearmFront);
    expect(shield.bones[shield.index.weapon!]!.parent).toBe(shield.index.forearmBack);
    expect(shield.weaponArm).toBe("back");
    const order = shield.draw.map((i) => shield.bones[i]!.name);
    // the far hand grips the weapon over the shield: forearm drawn over the weapon
    expect(order.slice(-3)).toEqual(["accessory", "weapon", "forearmBack"]);
    expect(order.indexOf("upperArmBack")).toBeLessThan(order.indexOf("torso"));
    const drum = buildSkeleton(synthetic("humanoid"), { mount: "chest" });
    expect(drum.bones[drum.index.accessory!]!.parent).toBe(drum.index.torso);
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
    expect(Object.values(RIG_MANIFEST).some((r) => r.template === "rider")).toBe(true);
    for (const id of Object.keys(RIG_MANIFEST)) {
      const s = skeletonFor(id)!;
      expect(s.height, id).toBeGreaterThan(50);
      expect(s.draw.length, id).toBeGreaterThan(8);
    }
  });
});

describe("buildSkeleton (rider)", () => {
  // a mount body 240x170, a seated rider 160x200 seated at its hips, cell-sized arm parts
  const spec = synthetic("rider", {
    body: { w: 240, h: 170, anchor: [0.5, 0.5] },
    head: { w: 120, h: 120, anchor: [0.12, 0.62] },
    rider: { w: 160, h: 200, anchor: [0.5, 0.62] },
    weapon: { w: 30, h: 200, anchor: [0.5, 0.7] },
    accessory: { w: 120, h: 160, anchor: [0.6, 0.95] },
  });
  const s = buildSkeleton(spec, { trunk: true });
  const xf = xforms(s);
  solve(s, createPose("rider"), xf);
  const order = s.draw.map((i) => s.bones[i]!.name);

  it("has one bone per sheet part plus the root, parents first", () => {
    expect(s.bones.map((b) => b.name).sort()).toEqual(["root", ...TEMPLATE_PARTS.rider].sort());
    expect(s.bones.map((b) => b.name)).toEqual([...BONES.rider]);
    s.bones.forEach((b, i) => expect(b.parent, b.name).toBeLessThan(i));
    expect(s.trunk).toBe(true);
    expect(buildSkeleton(spec).trunk).toBe(false);
  });

  it("stands the mount on its near feet and seats the rider on its back", () => {
    const sole = along(at(s, xf, "legFrontNear"), s.thigh).y;
    expect(sole).toBeCloseTo(0, 6);
    const body = at(s, xf, "body");
    expect(at(s, xf, "rider").y).toBeLessThan(body.y);
    expect(at(s, xf, "head").x).toBeGreaterThan(body.x);
    expect(at(s, xf, "tail").x).toBeLessThan(body.x);
    // the rider and its flag count in the height (the painted hero is measured with them)
    expect(s.height).toBeGreaterThan(-body.y + 170 / 2);
  });

  it("hangs the weapon arm from the rider and puts the weapon in its hand", () => {
    expect(s.bones[s.index.upperArm!]!.parent).toBe(s.index.rider);
    expect(s.bones[s.index.forearm!]!.parent).toBe(s.index.upperArm);
    expect(s.bones[s.index.weapon!]!.parent).toBe(s.index.forearm);
    expect(s.bones[s.index.weapon!]!.aim).toBe(true);
    expect(s.bones[s.index.accessory!]!.parent).toBe(s.index.rider);
  });

  it("brings the cell-sized arm and weapon down to the rider's size", () => {
    const p = proportion(spec);
    expect(p.rider!.sx).toBeCloseTo(CHIBI.rider, 9);
    expect(p.upperArm!.sx).toBeLessThan(1);
    expect(p.upperArm!.sx).toBe(p.upperArm!.sy);
    expect(Math.max(p.weapon!.w, p.weapon!.h)).toBeCloseTo(CHIBI.riderWeapon * p.rider!.h, 6);
  });

  it("draws the far legs first, the rider over the mount and the weapon arm over the rider", () => {
    const pos = (n: string): number => order.indexOf(n);
    expect(pos("legFrontFar")).toBeLessThan(pos("body"));
    expect(pos("legBackFar")).toBeLessThan(pos("body"));
    expect(pos("legFrontNear")).toBeGreaterThan(pos("body"));
    expect(pos("rider")).toBeGreaterThan(pos("head"));
    expect(pos("accessory")).toBeLessThan(pos("rider"));
    expect(order.slice(-3)).toEqual(["weapon", "forearm", "upperArm"]);
    expect(order).toHaveLength(12);
  });

  it("keeps the planted feet on the ground through the walk cycle", () => {
    const p = createPose("rider");
    for (let i = 0; i < 32; i++) {
      pose("rider", "walk", i / 32, { ...DEFAULT_PARAMS, thigh: s.thigh }, p);
      solve(s, p, xf);
      const near = ["legFrontNear", "legBackNear"].map((n) => along(at(s, xf, n), s.thigh).y);
      expect(Math.max(...near), `t=${i / 32}`).toBeCloseTo(0, 6);
    }
    expect(s.stride).toBeGreaterThan(0);
  });

  it("tints only the mount's parts, and never makes a rider's accessory an effect", () => {
    const t = buildSkeleton(spec, { mountTint: 0xf0e0c4, mount: "fx" });
    const tinted = t.bones.filter((b) => b.tint !== undefined).map((b) => b.name).sort();
    expect(tinted).toEqual(["body", "head", "legBackFar", "legBackNear", "legFrontFar", "legFrontNear", "tail"]);
    expect(t.fx).toBe(false);
    expect(s.bones.every((b) => b.tint === undefined)).toBe(true);
  });

  it("sizes the arm and weapon to the rider's final size when the rider is scaled up", () => {
    // a cell-sized weapon (sized down, never up)
    const cell: RigSpec = { ...spec, parts: { ...spec.parts, weapon: { w: 40, h: 500, anchor: [0.5, 0.7] } } };
    const big = proportion({ ...cell, parts: { ...cell.parts, rider: { ...spec.parts.rider!, scale: 1.5 } } });
    const plain = proportion(cell);
    expect(big.rider!.h).toBeCloseTo(plain.rider!.h * 1.5, 6);
    expect(big.upperArm!.sx).toBeCloseTo(plain.upperArm!.sx * 1.5, 6);
    expect(big.weapon!.sx).toBeCloseTo(plain.weapon!.sx * 1.5, 6);
  });

  it("mirrors a mount drawn facing left and moves the attach points with it", () => {
    const m = buildSkeleton(spec, { mirror: "all", shoulder: [0.2, 0.3] });
    expect(m.bones.every((b) => !b.part || b.flip)).toBe(true);
    const arm = m.bones[m.index.upperArm!]!;
    // 0.2 of the rider image, measured from its (mirrored) seat at 0.5: left of the seat
    expect(arm.x).toBeCloseTo((0.2 - 0.5) * 160 * CHIBI.rider, 6);
  });
});

describe("proportion (chibi targets)", () => {
  // an adult-length sheet: torso 120 tall (77% visible = 92 px), legs and arms 100 px per segment
  const spec: RigSpec = {
    template: "humanoid",
    parts: {
      ...synthetic("humanoid").parts,
      torso: { w: 120, h: 120, anchor: [0.5, 0.5] },
      head: { w: 100, h: 90, anchor: [0.5, 0.95] },
    },
  };
  const T = 0.77 * 120;

  it("shortens the legs to the chibi leg length, keeping them stubby rather than thin", () => {
    const s = buildSkeleton(spec);
    expect(s.thigh + s.shin).toBeCloseTo(CHIBI.leg * T, 0);
    const thigh = s.bones[s.index.thighFront!]!;
    expect(thigh.sy).toBeLessThan(1);
    expect(thigh.sx).toBeGreaterThan(thigh.sy);
    // solid limbs: the sheet's width or a little more, never thinned
    expect(thigh.sx).toBe(LIMB_WIDTH);
    expect(LIMB_WIDTH).toBeGreaterThanOrEqual(1);
    expect(LIMB_WIDTH).toBeLessThanOrEqual(1.1);
  });

  it("enlarges the head towards the chibi head size, within limits", () => {
    const head = buildSkeleton(spec).bones[buildSkeleton(spec).index.head!]!;
    expect(head.sx).toBeCloseTo(Math.min(2, (CHIBI.head * T) / 90), 6);
    expect(head.sx).toBe(head.sy);
  });

  it("applies a per-part scale override from the rig file on top of the targets", () => {
    const p = proportion({ ...spec, parts: { ...spec.parts, weapon: { w: 200, h: 20, anchor: [0.3, 0.5], scale: 1.5 } } });
    expect(p.weapon!.w).toBe(300);
    expect(p.weapon!.sx).toBe(1.5);
    const plain = proportion(spec).head!;
    const smaller = proportion({ ...spec, parts: { ...spec.parts, head: { ...spec.parts.head!, scale: 0.8 } } }).head!;
    expect(smaller.sx).toBeCloseTo(plain.sx * 0.8, 9);
  });

  it("never lengthens limbs that are already short", () => {
    const short = proportion({ ...spec, parts: { ...spec.parts, torso: { w: 120, h: 600, anchor: [0.5, 0.5] } } });
    expect(short.thighFront!.sy).toBe(1);
  });

  it("shortens beast legs to about the body's height", () => {
    const s = buildSkeleton(synthetic("quadruped"));
    expect(s.thigh + s.shin).toBeCloseTo(CHIBI.beastLeg * 120, 0);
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

describe("weapon length and neck", () => {
  it("lengthens a weapon about its grip to its painted share of the body height, not thicker", () => {
    const spec = synthetic("humanoid", { weapon: { w: 20, h: 108, anchor: [0.5, 0.8] } });
    const plain = buildSkeleton(spec);
    const long = buildSkeleton(spec, { weaponLength: 1.2 });
    const bone = long.bones[long.index.weapon!]!;
    const w = spec.parts.weapon!;
    expect(weaponLengthOf({ ...w, h: w.h * bone.sy })).toBeCloseTo(1.2 * long.height, 3);
    expect(bone.sx).toBe(1);
    // a sideways weapon stretches along x instead
    const side = synthetic("humanoid", { weapon: { w: 108, h: 20, anchor: [0.2, 0.5] } });
    const sb = buildSkeleton(side, { weaponLength: 1.2 });
    expect(sb.bones[sb.index.weapon!]!.sy).toBe(1);
    expect(sb.bones[sb.index.weapon!]!.sx).toBeGreaterThan(1);
    // the body and the grip do not move
    expect(long.height).toBeCloseTo(plain.height, 9);
    expect(bone.origin).toEqual(plain.bones[plain.index.weapon!]!.origin);
  });

  it("only ever lengthens: a weapon painted longer than its share is not shrunk", () => {
    const w: PartSpec = { w: 20, h: 108, anchor: [0.5, 0.8] };
    expect(stretchFor(w, false, 50)).toBe(1);
    expect(stretchFor(w, false, 400)).toBeGreaterThan(1);
    const spec = synthetic("humanoid", { weapon: w });
    const short = buildSkeleton(spec, { weaponLength: 0.05 });
    const bone = short.bones[short.index.weapon!]!;
    expect(bone.sx).toBe(1);
    expect(bone.sy).toBe(1);
  });

  it("measures a diagonal weapon along its axis", () => {
    // grip at the bottom-left corner, tip at the top-right: about the diagonal
    expect(weaponLengthOf({ w: 108, h: 108, anchor: [0, 1] })).toBeCloseTo(Math.hypot(108, 108) - 8, 0);
    expect(weaponLengthOf({ w: 30, h: 208, anchor: [0.5, 0.5] })).toBe(200);
  });

  it("seats the head low on the torso (no neck gap)", () => {
    expect(NECK_Y).toBeGreaterThan(0.1);
    const s = buildSkeleton(synthetic("humanoid"));
    const torso = s.bones[s.index.torso!]!;
    const head = s.bones[s.index.head!]!;
    expect(torso.x).toBe(0);
    // torso origin at the pelvis (85%): the neck is NECK_Y of the height below the top
    expect(head.y).toBeCloseTo((NECK_Y - 0.85) * 400, 6);
  });
});
