/**
 * Pure animation clips for the skeletal rig: `pose(template, clip, t01, params, out)` writes
 * per-bone offsets into a pose object the caller owns (no allocation per frame).
 *
 * Conventions (rig built facing right, +y down, clockwise positive):
 * - a limb hanging from its joint swings FORWARD with a NEGATIVE angle;
 * - a torso or head (standing up from its joint) leans FORWARD with a POSITIVE angle;
 * - `weapon.rot` is a world aim angle relative to the root: 0 = forward, -90° = straight up.
 * Offsets `x`/`y` are native part px; `params.unit` converts screen px to them.
 */
import type { RigTemplate } from "../../../art/rig/templates";
import type { UnitClass } from "../../../core/types";

export interface BonePose {
  x: number;
  y: number;
  rot: number;
  /** Image scale; 0 hides the part (an effect part at rest). */
  scale: number;
}

export type Pose = Record<string, BonePose>;
export type Clip = "idle" | "walk" | "attack" | "hit" | "die";
export type AttackStyle = "thrust" | "slash" | "bow" | "staff" | "drum" | "heal" | "bite" | "ram";

/** Every bone of a template, parents before children. */
export const BONES: Record<RigTemplate, readonly string[]> = {
  humanoid: [
    "root", "hip", "torso", "head", "upperArmBack", "forearmBack", "upperArmFront", "forearmFront",
    "weapon", "thighBack", "shinBack", "thighFront", "shinFront", "accessory",
  ],
  quadruped: [
    "root", "body", "head", "tail", "frontUpperFar", "frontLowerFar", "backUpperFar", "backLowerFar",
    "frontUpperNear", "frontLowerNear", "backUpperNear", "backLowerNear", "accessory",
  ],
  chariot: [
    "root", "chariotBody", "wheel", "driverTorso", "driverHead", "driverArm", "weapon", "horseBody",
    "horseHead", "horseLegFrontFar", "horseLegBackFar", "horseLegFrontNear", "horseLegBackNear",
  ],
  rider: [
    "root", "body", "head", "tail", "legFrontFar", "legBackFar", "legFrontNear", "legBackNear",
    "rider", "upperArm", "forearm", "weapon", "accessory",
  ],
};

/** Bones an attack does not drive: the legs keep walking or standing under it. */
export const LEG_BONES: Record<RigTemplate, ReadonlySet<string>> = {
  humanoid: new Set(["hip", "thighBack", "shinBack", "thighFront", "shinFront"]),
  quadruped: new Set([
    "frontUpperFar", "frontLowerFar", "backUpperFar", "backLowerFar",
    "frontUpperNear", "frontLowerNear", "backUpperNear", "backLowerNear",
  ]),
  chariot: new Set([
    "wheel", "horseBody", "horseHead", "horseLegFrontFar", "horseLegBackFar", "horseLegFrontNear", "horseLegBackNear",
  ]),
  // the mount keeps walking under a rider who strikes
  rider: new Set(["body", "legFrontFar", "legBackFar", "legFrontNear", "legBackNear"]),
};

/** Where in the attack clip (0..1) the blow lands — the frame core deals its damage. */
export const ATTACK_HIT: Record<AttackStyle, number> = {
  thrust: 0.5,
  slash: 0.5,
  bow: 0.55,
  staff: 0.5,
  drum: 0.5,
  heal: 0.5,
  bite: 0.5,
  ram: 0.5,
};
/** An attack's moving part lasts its unit's interval, at most this long. */
export const ATTACK_MAX_MS = 600;
export const HIT_MS = 240;
export const DIE_MS = 460;

export interface PoseParams {
  style: AttackStyle;
  /** Native part px per screen px (1 / rig scale). */
  unit: number;
  /** Humanoid leg spans (hip-knee, knee-sole), native px; beasts: upper leg span. */
  thigh: number;
  shin: number;
  /** Chariot wheel turn, radians (rolled distance / radius). */
  wheelAngle: number;
  /** The accessory is an attack effect (hidden at rest). */
  fx: boolean;
  /** Arm that holds the weapon (humanoid): the far one when the near arm bears a shield. */
  weaponArm: "front" | "back";
  /** Rider: the mount is an elephant, whose trunk sways slow and wide (a horse nods). */
  trunk: boolean;
  /** Reduced motion: decorative loops (flag, trunk, tail, rider bob) are kept small. */
  calm: boolean;
}

export const DEFAULT_PARAMS: PoseParams = {
  style: "slash",
  unit: 1,
  thigh: 80,
  shin: 90,
  wheelAngle: 0,
  fx: false,
  weaponArm: "front",
  trunk: false,
  calm: false,
};

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

export function createPose(template: RigTemplate): Pose {
  const p: Pose = {};
  for (const n of BONES[template]) p[n] = { x: 0, y: 0, rot: 0, scale: 1 };
  return p;
}

export function resetPose(p: Pose): Pose {
  for (const k in p) {
    const b = p[k]!;
    b.x = 0;
    b.y = 0;
    b.rot = 0;
    b.scale = 1;
  }
  return p;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Shortest-way angle interpolation (blending two clips that wrote 350° and -10°). */
function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

/** out = a blended towards b by w, on every bone except those in `skip`. */
export function blendPose(a: Pose, b: Pose, w: number, out: Pose, skip?: ReadonlySet<string>): Pose {
  for (const k in out) {
    const o = out[k]!;
    const pa = a[k]!;
    const pb = skip?.has(k) ? pa : b[k]!;
    o.x = lerp(pa.x, pb.x, w);
    o.y = lerp(pa.y, pb.y, w);
    o.rot = lerpAngle(pa.rot, pb.rot, w);
    o.scale = lerp(pa.scale, pb.scale, w);
  }
  return out;
}

/** out += add (offsets and rotations; scale untouched). For the additive `hit` clip. */
export function addPose(out: Pose, add: Pose): Pose {
  for (const k in out) {
    const o = out[k]!;
    const d = add[k]!;
    o.x += d.x;
    o.y += d.y;
    o.rot += d.rot;
  }
  return out;
}

// ---- humanoid upper body keyframes --------------------------------------------------------

/**
 * [t, torso, head, upperArm W, forearm W, upperArm O, forearm O, aim, lunge(screen px)] where
 * W is the weapon arm and O the other one (see `PoseParams.weaponArm`).
 */
type Upper = readonly [number, number, number, number, number, number, number, number, number];
type HumanStyle = "thrust" | "slash" | "bow" | "staff" | "drum" | "heal";

/**
 * How each weapon is carried at rest: a spear level at chest height pointing forward, a
 * sword or axe held up, a bow upright at arm's length with the other hand at the string, a
 * staff upright at the side, a drumstick over the drum, a gourd held before the chest.
 */
const REST: Record<HumanStyle, Upper> = {
  thrust: [0, 0, 0, -25, -65, 8, -18, 0, 0],
  slash: [0, 0, 0, -15, -95, 8, -18, -75, 0],
  bow: [0, 0, 0, -80, -5, -55, 75, -90, 0],
  staff: [0, 0, 0, -12, -40, 8, -18, -90, 0],
  drum: [0, 0, 0, -20, -75, 8, -18, -50, 0],
  heal: [0, 0, 0, -15, -55, 8, -18, -80, 0],
};
const at = (k: Upper, t: number, uaW = k[3]): Upper => [t, k[1], k[2], uaW, k[4], k[5], k[6], k[7], k[8]];

const HUMANOID_ATTACK: Record<HumanStyle, readonly Upper[]> = {
  // pull back, then drive the point straight forward
  thrust: [
    REST.thrust,
    [0.3, -6, -2, 15, -100, 10, -20, -4, -4],
    [0.5, 10, 4, -80, -8, -20, -30, 0, 10],
    [0.66, 8, 3, -74, -12, -16, -28, 0, 8],
    at(REST.thrust, 1),
  ],
  // raise it up behind the head, arc it down in front (the arm goes over the top)
  slash: [
    REST.slash,
    [0.35, -8, -4, 150, -30, 22, -20, -130, -3],
    [0.5, 12, 6, 300, -18, -12, -30, 40, 8],
    [0.62, 10, 4, 306, -14, -10, -28, 46, 7],
    at(REST.slash, 1, 345),
  ],
  // the string hand draws to the chest, holds, releases
  bow: [
    REST.bow,
    [0.3, -2, 0, -84, -4, -80, 145, -90, 0],
    [0.5, -3, 0, -88, -2, -86, 158, -90, -1],
    [0.55, 2, 0, -86, -2, -40, 118, -90, 0],
    [0.7, 1, 0, -82, -4, -45, 95, -90, 0],
    at(REST.bow, 1),
  ],
  // raise the staff overhead, then point it at the foe
  staff: [
    REST.staff,
    [0.35, -6, -6, -160, -12, 10, -20, -100, -2],
    [0.5, 8, 4, -110, -8, -16, -26, -15, 6],
    [0.66, 6, 3, -106, -8, -14, -24, -15, 5],
    at(REST.staff, 1),
  ],
  // lift the stick high, beat it down onto the drum at the chest
  drum: [
    REST.drum,
    [0.35, -4, -4, -150, -40, 10, -20, -120, 0],
    [0.5, 6, 4, -35, -85, -8, -24, 110, 2],
    [0.62, 4, 2, -38, -80, -6, -22, 100, 1],
    at(REST.drum, 1),
  ],
  // raise the gourd high
  heal: [
    REST.heal,
    [0.35, -5, -10, -165, -10, 10, -20, -90, 0],
    [0.5, -7, -12, -172, -4, 14, -24, -90, 0],
    [0.7, -6, -10, -168, -6, 12, -22, -90, 0],
    at(REST.heal, 1),
  ],
};

/** The near arm of a shield bearer: forearm level before the chest, shield in front. */
const GUARD = { upper: -45, fore: -65, push: -15 } as const;

/** [t, lunge(screen px), body rot, head rot] */
type Beast = readonly [number, number, number, number];
const BEAST_ATTACK: Record<"bite" | "ram", readonly Beast[]> = {
  bite: [
    [0, 0, 0, 0],
    [0.35, -6, -4, -18],
    [0.5, 14, 3, 22],
    [0.7, 10, 2, 14],
    [1, 0, 0, 0],
  ],
  ram: [
    [0, 0, 0, 0],
    [0.35, -12, -6, -10],
    [0.5, 22, 4, 18],
    [0.7, 16, 2, 10],
    [1, 0, 0, 0],
  ],
};

/** [t, lunge(screen px), driver torso, driver arm, aim] */
type Driver = readonly [number, number, number, number, number];
const CHARIOT_ATTACK: readonly Driver[] = [
  [0, 0, 0, -40, -70],
  [0.3, -4, -6, 20, -100],
  [0.5, 10, 8, -95, 0],
  [0.66, 8, 6, -90, -4],
  [1, 0, 0, -40, -70],
];

/**
 * [t, lunge(screen px), rider lean, upperArm, forearm, aim, mount head] — a seated rider
 * strikes from the waist up: the sword goes up behind the head and arcs down in front (the
 * arm over the top, as a humanoid's slash), the lance is drawn back and driven forward.
 */
type Rider = readonly [number, number, number, number, number, number, number];
const RIDER_REST: Record<"slash" | "thrust", Rider> = {
  slash: [0, 0, 0, -15, -95, -75, 0],
  thrust: [0, 0, 0, -25, -65, -20, 0],
};
const RIDER_ATTACK: Record<"slash" | "thrust", readonly Rider[]> = {
  slash: [
    RIDER_REST.slash,
    // the arm swings back and up behind the rider (drawn behind it, see riderArmBehind), the
    // body leans back with it, then the blade comes over the top as the rider leans into it
    [0.35, -3, -9, 160, -35, -150, -4],
    [0.5, 8, 12, 300, -18, 40, 6],
    [0.62, 7, 9, 306, -14, 46, 5],
    [1, 0, 0, 345, -95, -75, 0],
  ],
  thrust: [
    RIDER_REST.thrust,
    [0.3, -4, -8, 15, -100, -10, -3],
    [0.5, 10, 12, -80, -8, 0, 5],
    [0.66, 8, 9, -74, -12, 0, 4],
    [1, 0, 0, -25, -65, -20, 0],
  ],
};
const riderStyle = (s: AttackStyle): "slash" | "thrust" => (s === "thrust" ? "thrust" : "slash");

/** The keyframes of an attack style (for tests: exactly one sits on ATTACK_HIT). */
export function attackKeyTimes(template: RigTemplate, style: AttackStyle): number[] {
  if (template === "rider") return RIDER_ATTACK[riderStyle(style)].map((k) => k[0]);
  if (template === "chariot") return CHARIOT_ATTACK.map((k) => k[0]);
  if (template === "quadruped") return BEAST_ATTACK[style === "ram" ? "ram" : "bite"].map((k) => k[0]);
  return HUMANOID_ATTACK[humanStyle(style)].map((k) => k[0]);
}

function humanStyle(s: AttackStyle): HumanStyle {
  return s === "bite" || s === "ram" ? "slash" : s;
}

/** Interpolates keyframes (smoothstep per segment) into `out`; returns it. */
function sample<K extends readonly number[]>(keys: readonly K[], t: number, out: number[]): number[] {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1]![0]!) i++;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  const u = smooth(clamp01((t - a[0]!) / Math.max(1e-6, b[0]! - a[0]!)));
  for (let c = 1; c < a.length; c++) out[c] = lerp(a[c]!, b[c]!, u);
  return out;
}
const scratch: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];

// ---- clips --------------------------------------------------------------------------------

/**
 * Writes `clip` at `t01` into `out` (reset first). idle and walk loop over t01; attack runs
 * wind-up → blow (at ATTACK_HIT) → recover; hit is ADDITIVE (offsets to add on top of
 * another pose); die falls over.
 */
export function pose(template: RigTemplate, clip: Clip, t01: number, params: PoseParams, out: Pose): Pose {
  resetPose(out);
  const t = clip === "idle" || clip === "walk" ? t01 - Math.floor(t01) : clamp01(t01);
  if (template === "humanoid") humanoid(clip, t, params, out);
  else if (template === "quadruped") quadruped(clip, t, params, out);
  else if (template === "rider") rider(clip, t, params, out);
  else chariot(clip, t, params, out);
  return out;
}

/** Writes an upper-body keyframe, routing the weapon/other arm channels to the right arms. */
function setUpper(out: Pose, k: readonly number[], p: PoseParams): void {
  const back = p.weaponArm === "back";
  out.torso!.rot = k[1]! * DEG;
  out.head!.rot = k[2]! * DEG;
  out[back ? "upperArmBack" : "upperArmFront"]!.rot = k[3]! * DEG;
  out[back ? "forearmBack" : "forearmFront"]!.rot = k[4]! * DEG;
  if (back) {
    // the shield arm stays on guard and pushes the shield forward with the blow
    const push = clamp01(k[8]! / 10);
    out.upperArmFront!.rot = (GUARD.upper + GUARD.push * push) * DEG;
    out.forearmFront!.rot = GUARD.fore * DEG;
  } else {
    out.upperArmBack!.rot = k[5]! * DEG;
    out.forearmBack!.rot = k[6]! * DEG;
  }
  out.weapon!.rot = k[7]! * DEG;
  out.root!.x = k[8]! * p.unit;
}

const HUMAN_LEGS = [
  ["thighFront", "shinFront", 0],
  ["thighBack", "shinBack", Math.PI],
] as const;

/** Vertical reach of a two-segment leg (thigh angle a, knee bend b, radians). */
const legDrop = (lt: number, ls: number, a: number, b: number): number => lt * Math.cos(a) + ls * Math.cos(a + b);

function humanoid(clip: Clip, t: number, p: PoseParams, out: Pose): void {
  const u = p.unit;
  const style = humanStyle(p.style);
  const restK = REST[style];
  // a free hand swings with the stride; a hand holding a weapon or shield barely does
  const swingW = style === "bow" ? 5 : 8;
  const swingO = p.weaponArm === "back" ? 5 : style === "bow" ? 6 : 18;
  const wUpper = p.weaponArm === "back" ? "upperArmBack" : "upperArmFront";
  const oUpper = p.weaponArm === "back" ? "upperArmFront" : "upperArmBack";
  switch (clip) {
    case "idle": {
      const b = Math.sin(t * TAU);
      setUpper(out, restK, p);
      out.hip!.y = (0.5 + 0.5 * b) * 1.2 * u;
      out.torso!.rot += 0.8 * DEG * b;
      out.head!.rot += -1.4 * DEG * b;
      out[wUpper]!.rot += 1.5 * DEG * b;
      out[oUpper]!.rot -= 2 * DEG * b;
      out.weapon!.rot += 1.5 * DEG * b;
      break;
    }
    case "walk": {
      const ph = t * TAU;
      setUpper(out, restK, p);
      let maxDrop = 0;
      for (const [thigh, shin, off] of HUMAN_LEGS) {
        const f = ph + off;
        const a = -28 * DEG * Math.sin(f);
        const bend = 35 * DEG * ((1 + Math.cos(f - 0.35)) / 2) ** 2;
        out[thigh]!.rot = a;
        out[shin]!.rot = bend;
        maxDrop = Math.max(maxDrop, legDrop(p.thigh, p.shin, a, bend));
      }
      // the lower foot stays planted on the ground: the hip drops by what the legs lost
      out.hip!.y = p.thigh + p.shin - maxDrop;
      out.torso!.rot += 3 * DEG;
      // arms against the legs on their side (front arm back while the front leg is forward)
      const s = Math.sin(ph);
      out[wUpper]!.rot += (wUpper === "upperArmFront" ? 1 : -1) * swingW * DEG * s;
      out[oUpper]!.rot += (oUpper === "upperArmFront" ? 1 : -1) * swingO * DEG * s;
      out.head!.rot += 1.5 * DEG * Math.sin(2 * ph);
      out.weapon!.rot += 3 * DEG * s;
      break;
    }
    case "attack":
      setUpper(out, sample(HUMANOID_ATTACK[style], t, scratch), p);
      break;
    case "hit": {
      const k = recoil(t);
      out.root!.x = -4 * u * k;
      out.torso!.rot = -6 * DEG * k;
      out.head!.rot = -7 * DEG * k;
      out.upperArmFront!.rot = 5 * DEG * k;
      out.upperArmBack!.rot = 5 * DEG * k;
      break;
    }
    case "die": {
      const e = t * t;
      setUpper(out, restK, p);
      out.root!.rot = -85 * DEG * e;
      out.root!.x = -12 * u * t;
      out.head!.rot = 18 * DEG * e;
      out.upperArmFront!.rot = lerp(out.upperArmFront!.rot, -70 * DEG, e);
      out.upperArmBack!.rot = lerp(out.upperArmBack!.rot, -40 * DEG, e);
      out.thighFront!.rot = -25 * DEG * e;
      out.shinFront!.rot = 20 * DEG * e;
      out.weapon!.rot = lerp(out.weapon!.rot, 0, e);
      break;
    }
  }
}

/** 0 → 1 fast (first quarter), then eased back to 0. */
function recoil(t: number): number {
  return t < 0.25 ? smooth(t / 0.25) : 1 - smooth((t - 0.25) / 0.75);
}

/** Diagonal gait: near-front and far-back legs in phase, the other pair opposite. */
const QUAD_LEGS = [
  ["frontUpperNear", "frontLowerNear", 0, 1],
  ["backUpperFar", "backLowerFar", 0, -1],
  ["frontUpperFar", "frontLowerFar", Math.PI, 1],
  ["backUpperNear", "backLowerNear", Math.PI, -1],
] as const;

function quadruped(clip: Clip, t: number, p: PoseParams, out: Pose): void {
  const u = p.unit;
  out.accessory!.scale = p.fx ? 0 : 1;
  switch (clip) {
    case "idle": {
      const b = Math.sin(t * TAU);
      out.body!.y = 0.8 * u * b;
      out.head!.rot = 2 * DEG * b;
      out.tail!.rot = 6 * DEG * Math.sin(t * TAU + 1);
      break;
    }
    case "walk": {
      const ph = t * TAU;
      let maxDrop = 0;
      for (const [upper, lower, off, sign] of QUAD_LEGS) {
        const f = ph + off;
        const a = -24 * DEG * Math.sin(f);
        const bend = sign * 30 * DEG * ((1 + Math.cos(f - 0.35)) / 2) ** 2;
        out[upper]!.rot = a;
        out[lower]!.rot = bend;
        maxDrop = Math.max(maxDrop, legDrop(p.thigh, p.shin, a, bend));
      }
      // the planted hooves stay on the ground: the body drops by what the legs lost
      out.body!.y = p.thigh + p.shin - maxDrop;
      out.body!.rot = 1.5 * DEG * Math.sin(ph);
      out.head!.rot = 5 * DEG * Math.sin(2 * ph);
      out.tail!.rot = 12 * DEG * Math.sin(ph);
      break;
    }
    case "attack": {
      const k = sample(BEAST_ATTACK[p.style === "ram" ? "ram" : "bite"], t, scratch);
      out.root!.x = k[1]! * u;
      out.body!.rot = k[2]! * DEG;
      out.head!.rot = k[3]! * DEG;
      out.tail!.rot = 10 * DEG * Math.sin(t * Math.PI * 3);
      if (p.fx) {
        // a breath puff from the mouth: grows out right after the bite, then fades
        const hit = ATTACK_HIT[p.style];
        const s = clamp01((t - (hit - 0.08)) / 0.14) * (1 - clamp01((t - 0.78) / 0.2));
        out.accessory!.scale = s;
        out.accessory!.rot = -6 * DEG * s;
      }
      break;
    }
    case "hit": {
      const k = recoil(t);
      out.root!.x = -4 * u * k;
      out.body!.rot = -3 * DEG * k;
      out.head!.rot = -9 * DEG * k;
      break;
    }
    case "die": {
      const e = t * t;
      out.root!.rot = -22 * DEG * e;
      out.root!.y = 6 * u * e;
      out.head!.rot = 30 * DEG * e;
      for (const [upper, lower] of QUAD_LEGS) {
        out[upper]!.rot = -30 * DEG * e;
        out[lower]!.rot = 50 * DEG * e;
      }
      break;
    }
  }
}

/** One-piece mount legs, diagonal gait: near-front with far-back, against the other pair. */
const RIDER_LEGS = [
  ["legFrontNear", 0],
  ["legBackFar", 0],
  ["legFrontFar", Math.PI],
  ["legBackNear", Math.PI],
] as const;
/** Walk swing of a mount's one-piece leg (degrees) and how high it lifts while swinging forward. */
export const RIDER_LEG_SWING = 22;
export const RIDER_LEG_LIFT = 0.07;

/**
 * Whether the rider's weapon arm is swung back behind the body (upper arm between pointing
 * back-down and just past straight up): then it is drawn behind the rider piece, so a sword
 * raised for the slash does not cover the rider's face. Forward of that it is drawn in front.
 */
export function riderArmBehind(upperArmRot: number): boolean {
  const deg = ((((upperArmRot / DEG) % 360) + 360) % 360);
  return deg > 45 && deg < 215;
}

function setRiderArm(out: Pose, k: readonly number[], u: number): void {
  out.root!.x = k[1]! * u;
  out.rider!.rot = k[2]! * DEG;
  out.upperArm!.rot = k[3]! * DEG;
  out.forearm!.rot = k[4]! * DEG;
  out.weapon!.rot = k[5]! * DEG;
  out.head!.rot = k[6]! * DEG;
}

/**
 * A mount with a seated rider. The mount walks like the chariot's horse (one-piece legs,
 * planted feet: the body drops by what the swung legs lose, the forward-swinging leg lifts),
 * the rider bobs with the steps, and the weapon arm carries and swings the weapon like a
 * humanoid's. `p.thigh` is the leg's length from hip to sole.
 */
function rider(clip: Clip, t: number, p: PoseParams, out: Pose): void {
  const u = p.unit;
  const deco = p.calm ? 0.3 : 1;
  const style = riderStyle(p.style);
  setRiderArm(out, RIDER_REST[style], u);
  switch (clip) {
    case "idle": {
      const ph = t * TAU;
      const b = Math.sin(ph);
      out.body!.y = 0.8 * u * b;
      out.rider!.y = 0.5 * u * Math.sin(ph - 0.6) * deco;
      out.rider!.rot += 0.8 * DEG * b * deco;
      // an elephant's trunk sways slowly; a horse only tosses its head a little
      out.head!.rot = (p.trunk ? 4 : 2) * DEG * Math.sin(ph + 0.8) * deco;
      out.tail!.rot = 6 * DEG * Math.sin(ph + 1) * deco;
      out.upperArm!.rot += 1.5 * DEG * b * deco;
      out.weapon!.rot += 1.5 * DEG * b * deco;
      out.accessory!.rot = 3 * DEG * Math.sin(2 * ph) * deco;
      break;
    }
    case "walk": {
      const ph = t * TAU;
      for (const [leg, off] of RIDER_LEGS) {
        const f = ph + off;
        out[leg]!.rot = -RIDER_LEG_SWING * DEG * Math.sin(f);
        // forward swing (cos f > 0): the foot comes up off the ground, eased in and out
        const swing = Math.max(0, Math.cos(f));
        out[leg]!.y = -RIDER_LEG_LIFT * p.thigh * swing * swing;
      }
      // the stance pair is swung as far as the other pair (opposite phase): the body drops by
      // what they lost, so the planted feet stay on the ground
      out.body!.y = p.thigh * (1 - Math.cos(RIDER_LEG_SWING * DEG * Math.sin(ph)));
      // two steps per cycle: the rider dips and rocks with each one
      out.rider!.y = 1.4 * u * (0.5 - 0.5 * Math.cos(2 * ph)) * deco;
      out.rider!.rot += 1.5 * DEG * Math.sin(2 * ph) * deco;
      out.head!.rot = p.trunk ? 5 * DEG * Math.sin(ph) * deco : 4 * DEG * Math.sin(2 * ph) * deco;
      out.tail!.rot = 12 * DEG * Math.sin(ph) * deco;
      out.upperArm!.rot += 4 * DEG * Math.sin(ph) * deco;
      out.weapon!.rot += 3 * DEG * Math.sin(ph) * deco;
      out.accessory!.rot = 6 * DEG * Math.sin(2 * ph + 1) * deco;
      break;
    }
    case "attack": {
      setRiderArm(out, sample(RIDER_ATTACK[style], t, scratch), u);
      // the rider's body follows the blow (lean back on the wind-up, into the strike, a small
      // shift forward); a flourish, so none of it under reduced motion
      const body = p.calm ? 0 : 1;
      out.rider!.rot *= body;
      out.rider!.x = 3 * u * Math.sin(Math.PI * clamp01((t - 0.3) / 0.45)) * body;
      out.tail!.rot = 10 * DEG * Math.sin(t * Math.PI * 3) * deco;
      out.accessory!.rot = 8 * DEG * Math.sin(t * Math.PI * 3) * deco;
      break;
    }
    case "hit": {
      const k = recoil(t);
      out.root!.x = -4 * u * k;
      out.rider!.rot = -6 * DEG * k;
      out.head!.rot = -8 * DEG * k;
      out.upperArm!.rot = 0;
      out.forearm!.rot = 0;
      out.weapon!.rot = 0;
      break;
    }
    case "die": {
      const e = t * t;
      out.root!.rot = -16 * DEG * e;
      out.root!.y = 5 * u * e;
      out.rider!.rot = -45 * DEG * e;
      out.head!.rot = 30 * DEG * e;
      out.weapon!.rot = lerp(out.weapon!.rot, 0, e);
      for (const [leg] of RIDER_LEGS) out[leg]!.rot = -30 * DEG * e;
      break;
    }
  }
}

const HORSE_LEGS = [
  ["horseLegFrontNear", 0],
  ["horseLegBackFar", 0],
  ["horseLegFrontFar", Math.PI],
  ["horseLegBackNear", Math.PI],
] as const;

function chariot(clip: Clip, t: number, p: PoseParams, out: Pose): void {
  const u = p.unit;
  out.wheel!.rot = p.wheelAngle;
  const restArm = CHARIOT_ATTACK[0]!;
  out.driverArm!.rot = restArm[3] * DEG;
  out.weapon!.rot = restArm[4] * DEG;
  switch (clip) {
    case "idle": {
      const b = Math.sin(t * TAU);
      out.horseHead!.rot = 2.5 * DEG * b;
      out.driverTorso!.rot = 1 * DEG * b;
      out.horseBody!.y = 0.6 * u * b;
      break;
    }
    case "walk": {
      const ph = t * TAU;
      let lowest = 0;
      for (const [leg, off] of HORSE_LEGS) {
        const a = -24 * DEG * Math.sin(ph + off);
        out[leg]!.rot = a;
        lowest = Math.max(lowest, Math.cos(a));
      }
      // one-piece horse legs: the body drops so the planted hooves stay on the ground
      out.horseBody!.y = p.thigh * (1 - lowest);
      out.horseHead!.rot = 5 * DEG * Math.sin(2 * ph);
      out.driverTorso!.rot = 2.5 * DEG * Math.sin(2 * ph);
      out.chariotBody!.y = 0.8 * u * Math.sin(2 * ph);
      break;
    }
    case "attack": {
      const k = sample(CHARIOT_ATTACK, t, scratch);
      out.root!.x = k[1]! * u;
      out.driverTorso!.rot = k[2]! * DEG;
      out.driverArm!.rot = k[3]! * DEG;
      out.weapon!.rot = k[4]! * DEG;
      break;
    }
    case "hit": {
      const k = recoil(t);
      out.wheel!.rot = 0;
      out.driverArm!.rot = 0;
      out.weapon!.rot = 0;
      out.root!.x = -4 * u * k;
      out.driverTorso!.rot = -6 * DEG * k;
      out.horseHead!.rot = -8 * DEG * k;
      break;
    }
    case "die": {
      const e = t * t;
      out.root!.rot = -14 * DEG * e;
      out.root!.y = 4 * u * e;
      out.driverTorso!.rot = -40 * DEG * e;
      out.horseHead!.rot = 30 * DEG * e;
      for (const [leg] of HORSE_LEGS) out[leg]!.rot = -35 * DEG * e;
      break;
    }
  }
}

/**
 * Where an attack clip stands (0..1), or null when the unit is not attacking. The blow is
 * pinned to the frame core strikes: after a strike the clip recovers from ATTACK_HIT; before
 * the next one, a unit standing still winds up so that ATTACK_HIT lands as the timer hits 0.
 */
export function attackT(
  sinceStrikeMs: number | null,
  atkTimerMs: number,
  intervalMs: number,
  style: AttackStyle,
  canWindUp: boolean,
): number | null {
  const d = Math.max(1, Math.min(ATTACK_MAX_MS, intervalMs));
  const hit = ATTACK_HIT[style];
  if (sinceStrikeMs !== null && sinceStrikeMs >= 0 && sinceStrikeMs < (1 - hit) * d) return hit + sinceStrikeMs / d;
  if (canWindUp && atkTimerMs > 0 && atkTimerMs <= hit * d) return hit - atkTimerMs / d;
  return null;
}

/** How much an attack at t overrides the base pose: eases in and out so nothing snaps. */
export function attackWeight(t: number): number {
  return clamp01(Math.min(t / 0.12, (1 - t) / 0.15));
}

const STYLE_BY_ID: Readonly<Record<string, AttackStyle>> = {
  giong: "slash",
  // a spearman by his art, though his class is infantry
  danbinh: "thrust",
  sontinh: "staff",
  trongdong: "drum",
  an_giao: "thrust",
  an_phuthuy: "staff",
  an_tinhnhue: "thrust",
  voi_chin_nga: "ram",
  voi_me_linh: "ram",
  // riders: the sisters and Ba Trieu swing swords, the Han horseman couches a lance
  haibatrung: "slash",
  batrieu: "slash",
  han_ky: "thrust",
};

/** Attack style of a unit: by id where the art says so, else by class and ability. */
export function attackStyleFor(
  id: string,
  unitClass: UnitClass | undefined,
  abilityKind: string | undefined,
  template: RigTemplate,
): AttackStyle {
  if (template === "chariot") return "thrust";
  const byId = STYLE_BY_ID[id];
  if (byId) return byId;
  if (template === "quadruped") return "bite";
  if (template === "rider") return unitClass === "spear" ? "thrust" : "slash";
  if (abilityKind === "heal") return "heal";
  switch (unitClass) {
    case "spear":
      return "thrust";
    case "archer":
      return "bow";
    case "support":
      return "staff";
    default:
      return "slash";
  }
}
