/**
 * Pure skeleton of a parts-based unit: which bones a template has, where each joint sits
 * (derived from the sizes and anchors of the sliced parts, see src/art/rig/slice.ts), the
 * order parts are drawn in, and forward kinematics from a pose to per-bone transforms.
 *
 * Units are native part pixels; +y is down, rotation is clockwise in radians (Phaser's).
 * Every bone's frame is "canonical": a limb at rotation 0 hangs straight down from its joint,
 * which is how the part-sheet contract draws limbs. The rig is built facing right; enemies
 * flip the whole container.
 */
import type { RigTemplate } from "../../../art/rig/templates";
import { BONES, RIDER_LEG_SWING, type Pose } from "./poses";

export interface PartSpec {
  w: number;
  h: number;
  /** Pivot, 0..1 of the part image. */
  anchor: readonly [number, number];
  /** Degrees the part is drawn turned from the contract (limb down, joint on top). */
  rot?: number;
  /** Size tweak from `<id>_rig.json` "scale" (1 = as sliced). */
  scale?: number;
}

export interface RigSpec {
  template: RigTemplate;
  parts: Readonly<Record<string, PartSpec | undefined>>;
}

/**
 * Where a humanoid's or beast's `accessory` hangs: a cape or quiver on the back, a shield in
 * the near forearm, a drum at the chest, a skirt at the waist, a basket at the hip, a tuft on the head, a
 * saddle on a beast, or `fx` — a breath effect at the mouth shown only while attacking.
 */
export type AccessoryMount = "back" | "shield" | "chest" | "waist" | "hip" | "head" | "saddle" | "fx";

export interface RigOptions {
  mount?: AccessoryMount;
  /** Parts drawn facing left on the sheet, mirrored on load ("all" for a whole sheet). */
  mirror?: readonly string[] | "all";
  /**
   * Weapon length, butt to tip, as a share of the body height — what the full-body art shows.
   * Part sheets draw weapons to fit their cell, so a spear comes out as short as a dagger;
   * without this the weapon keeps its sheet size.
   */
  weaponLength?: number;
  /** Rider: the mount is an elephant (its trunk sways); default a horse. */
  trunk?: boolean;
  /**
   * Rider: where the rider's seat (its anchor) sits on the mount's body, 0..1 of the body
   * image in the rig's facing-right frame (after mirroring). Default RIDER_SEAT_ON_BODY.
   */
  seat?: readonly [number, number];
  /** Rider: the weapon arm's shoulder on the rider image, 0..1, facing-right frame. */
  shoulder?: readonly [number, number];
  /** Rider: where the rider holds the accessory (a flag's pole), 0..1 of the rider image. */
  hold?: readonly [number, number];
  /**
   * Rider: a multiply tint on the mount's parts (body, head, tail, legs), for a sheet painted
   * in another tone than the full-body art (the elephants came out cool blue-grey).
   */
  mountTint?: number;
}

/** Default rider attach points (see RigOptions): on the top of the back, a little behind the middle. */
export const RIDER_SEAT_ON_BODY: readonly [number, number] = [0.45, 0.1];
export const RIDER_SHOULDER: readonly [number, number] = [0.55, 0.35];
export const RIDER_HOLD: readonly [number, number] = [0.3, 0.55];

export interface Bone {
  name: string;
  /** Index of the parent bone, -1 for the root. */
  parent: number;
  /** Joint position in the parent's frame. */
  x: number;
  y: number;
  /** Part image drawn at this bone (absent: a pure joint, or a part the sheet left empty). */
  part?: string;
  /** Image origin (the pivot), 0..1 of the part image, after mirroring. */
  origin: [number, number];
  /** Extra image rotation that turns a part drawn off-contract back to canonical. */
  imageRot: number;
  /** Draw the image mirrored. */
  flip: boolean;
  /** Multiply tint of the image (RigOptions.mountTint); absent: drawn as painted. */
  tint?: number;
  /**
   * The pose rotation is a world angle relative to the root, not a joint angle: the weapon's
   * aim (minus its drawn tip angle), or a shield kept upright on a moving forearm.
   */
  aim: boolean;
  /** Image scale on the rig (chibi proportions, `scale` overrides); sy runs along a limb. */
  sx: number;
  sy: number;
}

/** A part at its size on the rig: w/h already multiplied by sx/sy. */
export interface ScaledPart extends PartSpec {
  sx: number;
  sy: number;
}

/**
 * Chibi proportion targets of a humanoid, relative to the torso's visible height (neck to
 * hips): the full-body art has a big head and short limbs; AI part sheets draw limbs at adult
 * length. Limbs are shortened along their length to meet the targets, never lengthened, and
 * keep (slightly more than) the sheet's width so they read as solid chibi limbs, not sticks;
 * the head grows up to 2x. Tuned in between the first pass (adult limbs, too long and thick)
 * and the second (head 1.7, legs 0.62: big body, tiny limbs). Per-id `scale` overrides apply last.
 */
export const CHIBI = { head: 1.5, leg: 0.8, arm: 0.9, torsoWidth: 1.08, beastLeg: 0.95, mountLeg: 0.6, rider: 1.15, riderArm: 0.4, riderWeapon: 0.6 } as const;
/** Width of a shortened limb relative to the sheet's: a touch fuller, never thinner. */
export const LIMB_WIDTH = 1.06;

const HUMAN_LEGS = ["thighFront", "shinFront", "thighBack", "shinBack"];
const HUMAN_ARMS = ["upperArmFront", "forearmFront", "upperArmBack", "forearmBack"];
const BEAST_LEGS = [
  "frontUpperNear", "frontLowerNear", "frontUpperFar", "frontLowerFar",
  "backUpperNear", "backLowerNear", "backUpperFar", "backLowerFar",
];
const HORSE_LEGS = ["horseLegFrontNear", "horseLegFrontFar", "horseLegBackNear", "horseLegBackFar"];
const MOUNT_LEGS = ["legFrontNear", "legFrontFar", "legBackNear", "legBackFar"];

const clampN = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Parts resized for the rig: the chibi targets, then per-part `scale` overrides on top. */
export function proportion(spec: RigSpec, mirrored: (name: string) => boolean = () => false): Record<string, ScaledPart> {
  const out: Record<string, ScaledPart> = {};
  for (const [name, p] of Object.entries(spec.parts)) if (p) out[name] = { ...p, sx: 1, sy: 1 };
  /** Shrinks a group of limbs along their length by f, keeping them LIMB_WIDTH wide. */
  const shrink = (names: readonly string[], f: number): void => {
    for (const n of names) {
      const p = out[n];
      if (!p || f >= 1) continue;
      // a part drawn turned (rot) has its length on the other image axis: scale it evenly
      const along = f;
      const across = p.rot ? f : LIMB_WIDTH;
      out[n] = { ...p, w: p.w * across, h: p.h * along, sx: p.sx * across, sy: p.sy * along };
    }
  };
  const t = out.torso ?? out.body ?? out.horseBody;
  if (!t) return out;
  if (spec.template === "humanoid") {
    const T = 0.77 * t.h; // neck (8%) to hips (85%)
    const legNow =
      span(out.thighFront, mirrored("thighFront"), T * 0.5) + reach(out.shinFront, mirrored("shinFront"), T * 0.5);
    shrink(HUMAN_LEGS, clampN((CHIBI.leg * T) / Math.max(1, legNow), 0.35, 1));
    const armNow =
      span(out.upperArmFront, mirrored("upperArmFront"), T * 0.5) +
      handReach(out.forearmFront, mirrored("forearmFront"), T * 0.5);
    shrink(HUMAN_ARMS, clampN((CHIBI.arm * T) / Math.max(1, armNow), 0.4, 1));
    const head = out.head;
    if (head) {
      const f = clampN((CHIBI.head * T) / head.h, 0.8, 2);
      out.head = { ...head, w: head.w * f, h: head.h * f, sx: head.sx * f, sy: head.sy * f };
    }
    // the painted chibi is seen from the front, broader than the side-on torso part
    const torso = out.torso;
    if (torso) out.torso = { ...torso, w: torso.w * CHIBI.torsoWidth, sx: torso.sx * CHIBI.torsoWidth };
  } else if (spec.template === "quadruped") {
    const legNow =
      span(out.frontUpperNear, mirrored("frontUpperNear"), t.h * 0.5) +
      reach(out.frontLowerNear, mirrored("frontLowerNear"), t.h * 0.5);
    shrink(BEAST_LEGS, clampN((CHIBI.beastLeg * t.h) / Math.max(1, legNow), 0.35, 1));
  } else if (spec.template === "rider") {
    // a mount's one-piece legs are drawn as tall as its body; the painted mount stands on
    // short, stout legs whose tops hide inside the belly
    const legNow = reach(out.legFrontNear, mirrored("legFrontNear"), t.h);
    shrink(MOUNT_LEGS, clampN((CHIBI.mountLeg * t.h) / Math.max(1, legNow), 0.35, 1));
    const even = (names: readonly string[], f: number): void => {
      for (const n of names) {
        const p = out[n];
        if (p) out[n] = { ...p, w: p.w * f, h: p.h * f, sx: p.sx * f, sy: p.sy * f };
      }
    };
    // the painted rider sits large on the mount: a touch bigger than the sheet draws it
    even(["rider"], CHIBI.rider);
    // the weapon arm and the weapon are drawn cell-sized: bring the arm (shoulder to the
    // middle of the hand) and the weapon (its long side) to their share of the rider
    // targets follow the rider at its final size (a `scale` override on it moves its arm too)
    const r0 = out.rider;
    const r = r0 && { ...r0, h: r0.h * (spec.parts.rider?.scale ?? 1) };
    if (r) {
      const armNow =
        span(out.upperArm, mirrored("upperArm"), r.h * 0.2) + handReach(out.forearm, mirrored("forearm"), r.h * 0.2);
      even(["upperArm", "forearm"], clampN((CHIBI.riderArm * r.h) / Math.max(1, armNow), 0.2, 1));
      const w = out.weapon;
      if (w) even(["weapon"], clampN((CHIBI.riderWeapon * r.h) / Math.max(1, Math.max(w.w, w.h)), 0.2, 1));
    }
  } else {
    const legNow = reach(out.horseLegFrontNear, mirrored("horseLegFrontNear"), t.h);
    shrink(HORSE_LEGS, clampN((CHIBI.beastLeg * t.h) / Math.max(1, legNow), 0.35, 1));
  }
  // per-part `scale` overrides from <id>_rig.json: the final word, on top of the targets
  for (const [name, p] of Object.entries(out)) {
    const s = spec.parts[name]?.scale ?? 1;
    if (s !== 1) out[name] = { ...p, w: p.w * s, h: p.h * s, sx: p.sx * s, sy: p.sy * s };
  }
  return out;
}

export interface Skeleton {
  template: RigTemplate;
  bones: Bone[];
  index: Readonly<Record<string, number>>;
  /** Bone indices that carry a part, in draw order (back to front). */
  draw: number[];
  /** Body height, top of the head (or back) to the ground, weapon and effects excluded. */
  height: number;
  /** Body width in the rest pose, weapon and effects excluded (beasts are sized by it). */
  width: number;
  /** Ground covered by one walk cycle with the feet planted (no sliding). */
  stride: number;
  /** Humanoid leg spans: hip to knee, knee to sole. */
  thigh: number;
  shin: number;
  /** Chariot wheel radius (0 without a wheel). */
  wheelRadius: number;
  /** Image-space angle of the weapon's tip (from grip towards the far end), radians. */
  weaponAngle: number;
  /** The accessory is an attack effect (breath at the mouth), hidden at rest. */
  fx: boolean;
  /** Which arm holds the weapon: the far one when the near arm carries a shield. */
  weaponArm: "front" | "back";
  /** Humanoid: elbow to the middle of the far hand (a bow's string hand), native px. */
  handBack: number;
  /** Rider on an elephant: the head (trunk) sways slow and wide. */
  trunk: boolean;
}

export interface BoneXform {
  x: number;
  y: number;
  rot: number;
}

const DEG = Math.PI / 180;
/** Transparent margin the slicer leaves around every part. */
const PAD = 4;
/**
 * Neck joint, as a share of the torso height from its top. Chibi heads sit almost on the
 * shoulders: the head's chin overlaps the top of the torso (drawn over it) so no neck shows.
 */
export const NECK_Y = 0.15;
/** Walk swing amplitudes (degrees): thighs and beast legs. */
export const THIGH_SWING = 28;
export const BEAST_SWING = 24;

interface Axis {
  /** Distance from the pivot to the far end, along the limb. */
  reach: number;
  /** Distance from the pivot back to the near end (the joint's own radius). */
  back: number;
}

/** How far a part reaches along its canonical (downward) axis from its pivot. */
function axisOf(p: PartSpec, flip: boolean): Axis {
  const ax = flip ? 1 - p.anchor[0] : p.anchor[0];
  const ay = p.anchor[1];
  const r = (flip ? -(p.rot ?? 0) : (p.rot ?? 0)) * DEG;
  const dx = -Math.sin(r);
  const dy = Math.cos(r);
  const along = (sx: number, sy: number): number => {
    let t = Infinity;
    if (sx > 1e-6) t = Math.min(t, ((1 - ax) * p.w) / sx);
    if (sx < -1e-6) t = Math.min(t, (ax * p.w) / -sx);
    if (sy > 1e-6) t = Math.min(t, ((1 - ay) * p.h) / sy);
    if (sy < -1e-6) t = Math.min(t, (ay * p.h) / -sy);
    return t === Infinity ? 0 : t;
  };
  // the slicer's transparent margin, at the part's size on the rig
  const pad = PAD * ((p as Partial<ScaledPart>).sy ?? 1);
  return { reach: Math.max(0, along(dx, dy) - pad), back: Math.max(0, along(-dx, -dy) - pad) };
}

/** Joint-to-joint span of an upper limb: ball joints of the same radius at both ends. */
function span(p: PartSpec | undefined, flip: boolean, fallback: number): number {
  if (!p) return fallback;
  const a = axisOf(p, flip);
  return Math.max(a.reach * 0.55, a.reach - a.back);
}

/** Pivot to the middle of the hand at the end of a forearm. */
function handReach(p: PartSpec | undefined, flip: boolean, fallback: number): number {
  if (!p) return fallback;
  const a = axisOf(p, flip);
  return Math.max(a.reach * 0.6, a.reach - a.back * 0.7);
}

/** Pivot to the far end (sole, hoof) of a lower limb. */
function reach(p: PartSpec | undefined, flip: boolean, fallback: number): number {
  return p ? axisOf(p, flip).reach : fallback;
}

/**
 * Drawn length of a weapon part, butt to tip: along its grip-to-tip axis when the grip is off
 * centre (a diagonal spear), never less than the image's long side.
 */
export function weaponLengthOf(p: PartSpec, flip = false): number {
  const a = weaponAngleOf(p, flip);
  const ax = flip ? 1 - p.anchor[0] : p.anchor[0];
  const ay = p.anchor[1];
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const toEdge = (sx: number, sy: number): number => {
    let t = Infinity;
    if (sx > 1e-6) t = Math.min(t, ((1 - ax) * p.w) / sx);
    if (sx < -1e-6) t = Math.min(t, (ax * p.w) / -sx);
    if (sy > 1e-6) t = Math.min(t, ((1 - ay) * p.h) / sy);
    if (sy < -1e-6) t = Math.min(t, (ay * p.h) / -sy);
    return t === Infinity ? 0 : t;
  };
  return Math.max(p.w, p.h, toEdge(dx, dy) + toEdge(-dx, -dy)) - 2 * PAD;
}

/**
 * Stretch of a weapon's long image side that makes its drawn length `target`. Never below
 * 1: a weapon painted longer than its share keeps its painted length (only ever longer).
 */
export function stretchFor(p: PartSpec, flip: boolean, target: number): number {
  const tall = p.h >= p.w;
  let f = 1;
  // the length grows a little less than the side for a diagonal weapon: settle it
  for (let i = 0; i < 6; i++) {
    const len = weaponLengthOf(tall ? { ...p, h: p.h * f } : { ...p, w: p.w * f }, flip);
    f *= target / Math.max(1, len);
  }
  return Math.max(1, f);
}

/** Image-space angle from a weapon's grip towards its tip; straight up when it has no axis. */
export function weaponAngleOf(p: PartSpec | undefined, flip = false): number {
  if (!p) return -Math.PI / 2;
  const ax = flip ? 1 - p.anchor[0] : p.anchor[0];
  const vx = (0.5 - ax) * p.w;
  const vy = (0.5 - p.anchor[1]) * p.h;
  if (Math.hypot(vx, vy) < Math.max(4, 0.08 * Math.max(p.w, p.h))) return -Math.PI / 2;
  return Math.atan2(vy, vx);
}

interface Builder {
  bones: Bone[];
  index: Record<string, number>;
  add(name: string, parent: string | null, x: number, y: number, origin?: [number, number], aim?: boolean): void;
}

/**
 * Builds the skeleton of one rig. Joint positions come from the parts themselves: the neck
 * at the top of the torso, shoulders on its upper edge, hips on its lower edge, an elbow or
 * knee one upper-limb span below its joint, the weapon in the forearm's hand.
 */
export function buildSkeleton(spec: RigSpec, opts: RigOptions = {}): Skeleton {
  const mirrored = (name: string): boolean =>
    opts.mirror === "all" ? true : (opts.mirror ?? []).includes(name);
  const parts = proportion(spec, mirrored);
  const has = (name: string): ScaledPart | undefined => parts[name];

  const bones: Bone[] = [];
  const index: Record<string, number> = {};
  const b: Builder = {
    bones,
    index,
    add(name, parent, x, y, origin, aim = false) {
      const p = has(name);
      const flip = mirrored(name);
      const o: [number, number] = origin ?? (p ? [flip ? 1 - p.anchor[0] : p.anchor[0], p.anchor[1]] : [0.5, 0.5]);
      index[name] = bones.length;
      bones.push({
        name,
        parent: parent === null ? -1 : (index[parent] ?? -1),
        x,
        y,
        ...(p ? { part: name } : {}),
        origin: o,
        imageRot: p ? -(flip ? -(p.rot ?? 0) : (p.rot ?? 0)) * DEG : 0,
        flip,
        aim,
        sx: p?.sx ?? 1,
        sy: p?.sy ?? 1,
      });
    },
  };
  /** Anchor x of a part in image px, after mirroring. */
  const ax = (name: string): number => {
    const p = has(name);
    if (!p) return 0;
    return (mirrored(name) ? 1 - p.anchor[0] : p.anchor[0]) * p.w;
  };

  let draw: string[];
  let thigh = 0;
  let shin = 0;
  let stride = 0;
  let wheelRadius = 0;
  let weaponAngle = -Math.PI / 2;
  let weaponArm: "front" | "back" = "front";
  let handBack = 0;
  const mount = opts.mount ?? defaultMount(spec.template);

  if (spec.template === "humanoid") {
    const t = has("torso") ?? { w: 120, h: 140, anchor: [0.5, 0.5] as const };
    const tx = has("torso") ? ax("torso") : t.w / 2;
    const pelvisY = 0.85 * t.h;
    const at = (fx: number, fy: number): [number, number] => [tx + fx * t.w - tx, fy * t.h - pelvisY];
    thigh = span(has("thighFront"), mirrored("thighFront"), t.h * 0.45);
    shin = reach(has("shinFront"), mirrored("shinFront"), t.h * 0.5);
    const armSpan = span(has("upperArmFront"), mirrored("upperArmFront"), t.h * 0.4);
    const armSpanB = span(has("upperArmBack"), mirrored("upperArmBack"), armSpan);
    const hand = handReach(has("forearmFront"), mirrored("forearmFront"), t.h * 0.4);
    const handB = handReach(has("forearmBack"), mirrored("forearmBack"), hand);
    handBack = handB;
    const thighB = span(has("thighBack"), mirrored("thighBack"), thigh);
    // a shield bearer holds the shield on the near arm and the weapon in the far hand
    weaponArm = mount === "shield" ? "back" : "front";

    b.add("root", null, 0, 0);
    b.add("hip", "root", 0, 0);
    b.add("torso", "hip", 0, 0, [tx / t.w, 0.85]);
    b.add("head", "torso", ...at(0.03, NECK_Y));
    b.add("upperArmBack", "torso", ...at(-0.1, 0.2));
    b.add("forearmBack", "upperArmBack", 0, armSpanB);
    b.add("upperArmFront", "torso", ...at(0.06, 0.2));
    b.add("forearmFront", "upperArmFront", 0, armSpan);
    if (weaponArm === "back") b.add("weapon", "forearmBack", 0, handB, undefined, true);
    else b.add("weapon", "forearmFront", 0, hand, undefined, true);
    b.add("thighBack", "hip", -0.1 * t.w, 0);
    b.add("shinBack", "thighBack", 0, thighB);
    b.add("thighFront", "hip", 0.1 * t.w, 0);
    b.add("shinFront", "thighFront", 0, thigh);
    weaponAngle = weaponAngleOf(has("weapon"), mirrored("weapon"));

    const acc = humanoidAccessory(mount, has("head"), t, pelvisY, hand * 0.55);
    const accPart = has("accessory");
    b.add(
      "accessory",
      acc.parent,
      acc.x,
      acc.y,
      accPart ? accessoryOrigin(accPart, acc.origin) : acc.origin,
      mount === "shield",
    );
    const back = mount === "back" ? ["accessory"] : [];
    const mid = mount === "waist" || mount === "hip" || mount === "chest" ? ["accessory"] : [];
    const top = mount === "head" ? ["accessory"] : [];
    const onArm = mount === "shield" ? ["accessory"] : [];
    // the hand that grips the weapon is drawn over it: the far forearm comes to the front
    // when it holds the weapon (a shield bearer), else the near forearm already is
    draw = [
      ...back,
      ...(onArm.length ? [] : ["forearmBack"]),
      "upperArmBack",
      "shinBack", "thighBack",
      "shinFront", "thighFront",
      "torso",
      ...mid,
      "head",
      ...top,
      // a shield bearer's weapon (far hand) is drawn over the shield so it still reads
      ...(onArm.length ? [] : ["weapon"]),
      "forearmFront", "upperArmFront",
      ...onArm,
      ...(onArm.length ? ["weapon", "forearmBack"] : []),
    ];
    stride = 4 * (thigh + shin) * Math.sin(THIGH_SWING * DEG);
  } else if (spec.template === "quadruped") {
    const body = has("body") ?? { w: 220, h: 150, anchor: [0.5, 0.5] as const };
    const legU = span(has("frontUpperNear"), mirrored("frontUpperNear"), body.h * 0.5);
    const legL = reach(has("frontLowerNear"), mirrored("frontLowerNear"), body.h * 0.6);
    const legUB = span(has("backUpperNear"), mirrored("backUpperNear"), legU);
    const legUF = span(has("frontUpperFar"), mirrored("frontUpperFar"), legU);
    const legUBF = span(has("backUpperFar"), mirrored("backUpperFar"), legUB);
    b.add("root", null, 0, 0);
    b.add("body", "root", 0, 0);
    // legs hang from inside the body (their tops overlap its belly), the head from its chest
    b.add("head", "body", 0.36 * body.w, -0.06 * body.h);
    b.add("tail", "body", -0.45 * body.w, -0.2 * body.h);
    b.add("frontUpperFar", "body", 0.22 * body.w, -0.02 * body.h);
    b.add("frontLowerFar", "frontUpperFar", 0, legUF);
    b.add("backUpperFar", "body", -0.34 * body.w, -0.02 * body.h);
    b.add("backLowerFar", "backUpperFar", 0, legUBF);
    b.add("frontUpperNear", "body", 0.28 * body.w, 0.04 * body.h);
    b.add("frontLowerNear", "frontUpperNear", 0, legU);
    b.add("backUpperNear", "body", -0.28 * body.w, 0.04 * body.h);
    b.add("backLowerNear", "backUpperNear", 0, legUB);
    if (mount === "fx") {
      const head = has("head");
      const hx = head ? (mirrored("head") ? 1 - head.anchor[0] : head.anchor[0]) : 0.5;
      const hy = head ? head.anchor[1] : 0.5;
      b.add("accessory", "head", head ? (0.92 - hx) * head.w : 40, head ? (0.55 - hy) * head.h : -20);
    } else {
      b.add("accessory", "body", 0, -0.3 * body.h, has("accessory") && isCentre(has("accessory")!) ? [0.5, 0.7] : undefined);
    }
    draw = [
      "frontLowerFar", "frontUpperFar", "backLowerFar", "backUpperFar",
      "tail", "body",
      ...(mount === "fx" ? [] : ["accessory"]),
      "head",
      "backLowerNear", "backUpperNear", "frontLowerNear", "frontUpperNear",
      ...(mount === "fx" ? ["accessory"] : []),
    ];
    stride = 4 * (legU + legL) * Math.sin(BEAST_SWING * DEG);
    thigh = legU;
    shin = legL;
  } else if (spec.template === "rider") {
    const body = has("body") ?? { w: 240, h: 170, anchor: [0.5, 0.5] as const };
    const rider = has("rider") ?? { w: 160, h: 180, anchor: [0.5, 0.62] as const };
    const legReach = reach(has("legFrontNear"), mirrored("legFrontNear"), body.h * 0.7);
    /** A point given 0..1 of a part image (facing right), relative to the part's pivot. */
    const onPart = (name: string, p: PartSpec, at: readonly [number, number]): [number, number] => {
      const ox = has(name) ? (mirrored(name) ? 1 - p.anchor[0] : p.anchor[0]) : 0.5;
      return [(at[0] - ox) * p.w, (at[1] - p.anchor[1]) * p.h];
    };
    b.add("root", null, 0, 0);
    b.add("body", "root", 0, 0);
    // the head hangs on the chest, the tail on the rump; leg tops hide inside the belly, the
    // far pair a little higher and further in (it stands on the far side)
    b.add("head", "body", 0.38 * body.w, -0.03 * body.h);
    b.add("tail", "body", -0.44 * body.w, -0.12 * body.h);
    b.add("legFrontFar", "body", 0.2 * body.w, 0.14 * body.h);
    b.add("legBackFar", "body", -0.3 * body.w, 0.14 * body.h);
    b.add("legFrontNear", "body", 0.27 * body.w, 0.2 * body.h);
    b.add("legBackNear", "body", -0.23 * body.w, 0.2 * body.h);
    // the rider sits on the back (one piece), the weapon arm hangs from its shoulder
    b.add("rider", "body", ...onPart("body", body, opts.seat ?? RIDER_SEAT_ON_BODY));
    b.add("upperArm", "rider", ...onPart("rider", rider, opts.shoulder ?? RIDER_SHOULDER));
    b.add("forearm", "upperArm", 0, span(has("upperArm"), mirrored("upperArm"), rider.h * 0.2));
    b.add("weapon", "forearm", 0, handReach(has("forearm"), mirrored("forearm"), rider.h * 0.2), undefined, true);
    b.add("accessory", "rider", ...onPart("rider", rider, opts.hold ?? RIDER_HOLD));
    weaponAngle = weaponAngleOf(has("weapon"), mirrored("weapon"));
    draw = [
      "legFrontFar", "legBackFar",
      "tail", "body",
      "legBackNear", "legFrontNear",
      "head",
      "accessory",
      "rider",
      // the hand grips the weapon: the forearm is drawn over it, the upper arm over the elbow
      "weapon", "forearm", "upperArm",
    ];
    if (opts.mountTint !== undefined) {
      for (const n of ["body", "head", "tail", ...MOUNT_LEGS]) bones[index[n]!]!.tint = opts.mountTint;
    }
    stride = 4 * legReach * Math.sin(RIDER_LEG_SWING * DEG);
    thigh = legReach;
  } else {
    const cart = has("chariotBody") ?? { w: 220, h: 110, anchor: [0.5, 0.5] as const };
    const wheel = has("wheel");
    const horse = has("horseBody") ?? { w: 200, h: 140, anchor: [0.5, 0.5] as const };
    const torso = has("driverTorso") ?? { w: 110, h: 140, anchor: [0.5, 0.5] as const };
    const tx = has("driverTorso") ? ax("driverTorso") : torso.w / 2;
    const pelvisY = 0.85 * torso.h;
    wheelRadius = wheel ? Math.min(wheel.w, wheel.h) / 2 - PAD : cart.h * 0.4;
    const wheelY = 0.25 * cart.h;
    const wheelBottom = wheelY + wheelRadius;
    const legReach = reach(has("horseLegFrontNear"), mirrored("horseLegFrontNear"), horse.h * 0.9);
    const hoof = 0.05 * horse.h + legReach;
    // the root sits on the ground under the cart; the cart and the horse hang from it
    b.add("root", null, 0, 0);
    b.add("chariotBody", "root", 0, -wheelBottom);
    b.add("wheel", "chariotBody", -0.1 * cart.w, wheelY, wheel ? [0.5, 0.5] : undefined);
    b.add("driverTorso", "chariotBody", -0.08 * cart.w, -0.15 * cart.h, [tx / torso.w, 0.85]);
    b.add("driverHead", "driverTorso", 0.03 * torso.w, 0.08 * torso.h - pelvisY);
    b.add("driverArm", "driverTorso", 0.06 * torso.w, 0.22 * torso.h - pelvisY);
    b.add("weapon", "driverArm", 0, handReach(has("driverArm"), mirrored("driverArm"), torso.h * 0.6), undefined, true);
    // the horse stands at the tip of the cart's pole
    b.add("horseBody", "root", cart.w * 0.5 + horse.w * 0.35, -hoof);
    b.add("horseHead", "horseBody", 0.38 * horse.w, -0.25 * horse.h);
    b.add("horseLegFrontFar", "horseBody", 0.22 * horse.w, 0);
    b.add("horseLegBackFar", "horseBody", -0.34 * horse.w, 0);
    b.add("horseLegFrontNear", "horseBody", 0.28 * horse.w, 0.05 * horse.h);
    b.add("horseLegBackNear", "horseBody", -0.28 * horse.w, 0.05 * horse.h);
    weaponAngle = weaponAngleOf(has("weapon"), mirrored("weapon"));
    draw = [
      "horseLegFrontFar", "horseLegBackFar",
      "horseBody", "horseHead",
      "horseLegBackNear", "horseLegFrontNear",
      "driverTorso", "driverHead",
      "chariotBody", "wheel",
      "weapon", "driverArm",
    ];
    stride = 4 * legReach * Math.sin(BEAST_SWING * DEG);
    thigh = legReach;
  }

  const skel: Skeleton = {
    template: spec.template,
    bones,
    index,
    draw: draw.map((n) => index[n]!).filter((i) => bones[i]?.part !== undefined),
    height: 0,
    width: 0,
    stride,
    thigh,
    shin,
    wheelRadius,
    weaponAngle,
    weaponArm,
    handBack,
    fx: mount === "fx" && FX_ACCESSORY[spec.template],
    trunk: spec.template === "rider" && opts.trunk === true,
  };
  // stand it on the ground: the lowest body part touches y = 0
  const box = restBounds(skel, parts);
  if (spec.template !== "chariot") bones[index[spec.template === "humanoid" ? "hip" : "body"]!]!.y = -box.bottom;
  skel.height = box.bottom - box.top;
  skel.width = box.width;
  const weapon = parts.weapon;
  if (opts.weaponLength && weapon && skel.height > 0) {
    const f = stretchFor(weapon, mirrored("weapon"), opts.weaponLength * skel.height);
    const bone = bones[index.weapon!]!;
    // longer, not bigger: only the image's long side stretches (the shaft keeps its
    // thickness), about the grip (its origin), so the hand keeps holding the same spot
    if (weapon.h >= weapon.w) bone.sy *= f;
    else bone.sx *= f;
    const long = weapon.h >= weapon.w ? { ...weapon, h: weapon.h * f } : { ...weapon, w: weapon.w * f };
    // a diagonal weapon's tip direction changes as it stretches: aim with the new one
    skel.weaponAngle = weaponAngleOf(long, mirrored("weapon"));
  }
  return skel;
}

/** Templates whose accessory may be an attack effect (`mount: "fx"`, a breath at the mouth). */
const FX_ACCESSORY: Readonly<Record<RigTemplate, boolean>> = { humanoid: true, quadruped: true, chariot: false, rider: false };

function defaultMount(t: RigTemplate): AccessoryMount {
  return t === "quadruped" ? "saddle" : "back";
}

/** The slicer leaves a non-limb part's anchor at its centre unless an override moved it. */
function isCentre(p: PartSpec): boolean {
  return p.anchor[0] === 0.5 && p.anchor[1] === 0.5;
}

function accessoryOrigin(p: PartSpec, mountOrigin: [number, number]): [number, number] {
  return isCentre(p) ? mountOrigin : [p.anchor[0], p.anchor[1]];
}

function humanoidAccessory(
  mount: AccessoryMount,
  head: PartSpec | undefined,
  t: PartSpec,
  pelvisY: number,
  forearmMid: number,
): { parent: string; x: number; y: number; origin: [number, number] } {
  switch (mount) {
    case "shield":
      // strapped to the near forearm (the weapon is in the far hand)
      return { parent: "forearmFront", x: 0, y: forearmMid, origin: [0.5, 0.5] };
    case "chest":
      // a drum hung in front of the chest, where the stick can reach it
      return { parent: "torso", x: 0.3 * t.w, y: 0.5 * t.h - pelvisY, origin: [0.35, 0.5] };
    case "waist":
      return { parent: "hip", x: 0, y: -0.12 * t.h, origin: [0.5, 0.1] };
    case "hip":
      return { parent: "torso", x: 0.22 * t.w, y: 0.72 * t.h - pelvisY, origin: [0.5, 0.35] };
    case "head": {
      const hy = head ? head.anchor[1] * head.h : 60;
      const hx = head ? (0.5 - head.anchor[0]) * head.w : 0;
      return { parent: "head", x: hx, y: -hy + (head ? head.h * 0.12 : 10), origin: [0.5, 0.75] };
    }
    default:
      return { parent: "torso", x: -0.12 * t.w, y: 0.1 * t.h - pelvisY, origin: [0.62, 0.1] };
  }
}

const tmpPose = new Map<RigTemplate, Pose>();

/** Bounding box of the body parts in the rest pose (weapon and effect parts excluded). */
function restBounds(skel: Skeleton, parts: RigSpec["parts"]): { top: number; bottom: number; width: number } {
  let pose = tmpPose.get(skel.template);
  if (!pose) {
    pose = Object.fromEntries(BONES[skel.template].map((n) => [n, { x: 0, y: 0, rot: 0, scale: 1 }]));
    tmpPose.set(skel.template, pose);
  }
  const xf: BoneXform[] = skel.bones.map(() => ({ x: 0, y: 0, rot: 0 }));
  solve(skel, pose, xf);
  let top = Infinity;
  let bottom = -Infinity;
  let left = Infinity;
  let right = -Infinity;
  for (const i of skel.draw) {
    const bone = skel.bones[i]!;
    if (bone.name === "weapon" || (bone.name === "accessory" && skel.fx)) continue;
    const p = parts[bone.part!]!;
    const r = xf[i]!.rot + bone.imageRot;
    const c = Math.cos(r);
    const s = Math.sin(r);
    // the drawn content, inside the slicer's transparent margin
    const mx = (PAD * bone.sx) / p.w;
    const my = (PAD * bone.sy) / p.h;
    for (const [u, v] of [
      [mx, my],
      [1 - mx, my],
      [mx, 1 - my],
      [1 - mx, 1 - my],
    ] as const) {
      const lx = (u - bone.origin[0]) * p.w;
      const ly = (v - bone.origin[1]) * p.h;
      const x = xf[i]!.x + c * lx - s * ly;
      const y = xf[i]!.y + s * lx + c * ly;
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  if (!Number.isFinite(top)) return { top: 0, bottom: 0, width: 0 };
  return { top, bottom, width: right - left };
}

/**
 * Screen px per native part px for a rig that replaces full-body art of `artW` x `artH`
 * sized by `fit` (layout.unitFit): the rig gets the art's on-screen height (soldiers), or its
 * width for mounts — but never taller than the art, since a beast assembled from parts
 * stands higher than the painted one and would tower over the line.
 */
export function rigScale(skel: Skeleton, fit: { by: "height" | "width"; px: number }, artW: number, artH: number): number {
  const artScale = (fit.by === "height" ? artH : artW) > 0 ? fit.px / (fit.by === "height" ? artH : artW) : 1;
  const artHeight = artH * artScale;
  const byHeight = skel.height > 0 ? artHeight / skel.height : 1;
  if (fit.by === "height") return byHeight;
  const byWidth = skel.width > 0 ? fit.px / skel.width : byHeight;
  return Math.min(byWidth, byHeight);
}

/**
 * Forward kinematics: world (rig-local) position and rotation of every bone for `pose`.
 * `out` must hold one transform per bone; nothing is allocated.
 */
export function solve(skel: Skeleton, pose: Pose, out: BoneXform[]): void {
  const bones = skel.bones;
  const root = bones[0];
  for (let i = 0; i < bones.length; i++) {
    const bone = bones[i]!;
    const bp = pose[bone.name];
    const lx = bone.x + (bp ? bp.x : 0);
    const ly = bone.y + (bp ? bp.y : 0);
    const lr = bp ? bp.rot : 0;
    const o = out[i]!;
    if (bone.parent < 0) {
      o.x = lx;
      o.y = ly;
      o.rot = lr;
      continue;
    }
    const p = out[bone.parent]!;
    const c = Math.cos(p.rot);
    const s = Math.sin(p.rot);
    o.x = p.x + c * lx - s * ly;
    o.y = p.y + s * lx + c * ly;
    // a weapon aims in the root's frame (its rotation does not depend on the arm chain); a
    // shield stays upright the same way
    o.rot = bone.aim && root ? out[0]!.rot + lr - (bone.name === "weapon" ? skel.weaponAngle : 0) : p.rot + lr;
  }
}
