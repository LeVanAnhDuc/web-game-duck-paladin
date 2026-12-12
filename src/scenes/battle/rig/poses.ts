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
}

export const DEFAULT_PARAMS: PoseParams = { style: "slash", unit: 1, thigh: 80, shin: 90, wheelAngle: 0, fx: false };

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

/** [t, torso, head, upperArmFront, forearmFront, upperArmBack, forearmBack, aim, lunge(screen px)] */
type Upper = readonly [number, number, number, number, number, number, number, number, number];

const REST_AIM: Record<AttackStyle, number> = {
  thrust: -72,
  slash: -55,
  bow: -90,
  staff: -82,
  drum: -60,
  heal: -80,
  bite: 0,
  ram: 0,
};

const rest = (style: AttackStyle, t: number, uaF = -10): Upper => [t, 0, 0, uaF, -28, 8, -18, REST_AIM[style], 0];

const HUMANOID_ATTACK: Record<"thrust" | "slash" | "bow" | "staff" | "drum" | "heal", readonly Upper[]> = {
  thrust: [
    rest("thrust", 0),
    [0.3, -6, -2, 28, -78, 12, -20, -8, -4],
    [0.5, 10, 4, -72, -14, -22, -30, 0, 10],
    [0.66, 8, 3, -66, -18, -18, -28, -2, 8],
    rest("thrust", 1),
  ],
  slash: [
    rest("slash", 0),
    [0.35, -8, -4, 150, -30, 22, -20, -130, -3],
    [0.5, 12, 6, 300, -18, -12, -30, 40, 8],
    [0.62, 10, 4, 306, -14, -10, -28, 46, 7],
    rest("slash", 1, 350),
  ],
  bow: [
    rest("bow", 0),
    [0.3, -2, 0, -84, -4, -78, 140, -90, 0],
    [0.5, -3, 0, -88, -2, -84, 152, -90, -1],
    [0.55, 2, 0, -86, -2, -40, 118, -90, 0],
    [0.7, 1, 0, -80, -6, -30, 90, -90, 0],
    rest("bow", 1),
  ],
  staff: [
    rest("staff", 0),
    [0.35, -6, -6, -160, -12, 10, -20, -100, -2],
    [0.5, 8, 4, -110, -8, -16, -26, -12, 6],
    [0.66, 6, 3, -106, -8, -14, -24, -14, 5],
    rest("staff", 1),
  ],
  drum: [
    rest("drum", 0),
    [0.35, -4, -4, -160, -40, 10, -20, -120, 0],
    [0.5, 6, 4, -40, -55, -8, -24, 70, 2],
    [0.62, 4, 2, -46, -50, -6, -22, 60, 1],
    rest("drum", 1),
  ],
  heal: [
    rest("heal", 0),
    [0.35, -5, -10, -165, -10, 10, -20, -90, 0],
    [0.5, -7, -12, -172, -4, 14, -24, -90, 0],
    [0.7, -6, -10, -168, -6, 12, -22, -90, 0],
    rest("heal", 1),
  ],
};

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

/** The keyframes of an attack style (for tests: exactly one sits on ATTACK_HIT). */
export function attackKeyTimes(template: RigTemplate, style: AttackStyle): number[] {
  if (template === "chariot") return CHARIOT_ATTACK.map((k) => k[0]);
  if (template === "quadruped") return BEAST_ATTACK[style === "ram" ? "ram" : "bite"].map((k) => k[0]);
  return HUMANOID_ATTACK[humanStyle(style)].map((k) => k[0]);
}

function humanStyle(s: AttackStyle): keyof typeof HUMANOID_ATTACK {
  return s === "bite" || s === "ram" ? "thrust" : s;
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
  else chariot(clip, t, params, out);
  return out;
}

function setUpper(out: Pose, k: readonly number[], unit: number): void {
  out.torso!.rot = k[1]! * DEG;
  out.head!.rot = k[2]! * DEG;
  out.upperArmFront!.rot = k[3]! * DEG;
  out.forearmFront!.rot = k[4]! * DEG;
  out.upperArmBack!.rot = k[5]! * DEG;
  out.forearmBack!.rot = k[6]! * DEG;
  out.weapon!.rot = k[7]! * DEG;
  out.root!.x = k[8]! * unit;
}

const HUMAN_LEGS = [
  ["thighFront", "shinFront", 0],
  ["thighBack", "shinBack", Math.PI],
] as const;

/** Vertical reach of a two-segment leg (thigh angle a, knee bend b, radians). */
const legDrop = (lt: number, ls: number, a: number, b: number): number => lt * Math.cos(a) + ls * Math.cos(a + b);

function humanoid(clip: Clip, t: number, p: PoseParams, out: Pose): void {
  const u = p.unit;
  const restK = rest(p.style === "bite" || p.style === "ram" ? "slash" : p.style, 0);
  switch (clip) {
    case "idle": {
      const b = Math.sin(t * TAU);
      setUpper(out, restK, u);
      out.hip!.y = (0.5 + 0.5 * b) * 1.2 * u;
      out.torso!.rot += 0.8 * DEG * b;
      out.head!.rot += -1.4 * DEG * b;
      out.upperArmFront!.rot += 2 * DEG * b;
      out.upperArmBack!.rot -= 2 * DEG * b;
      out.weapon!.rot += 1.5 * DEG * b;
      break;
    }
    case "walk": {
      const ph = t * TAU;
      setUpper(out, restK, u);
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
      out.upperArmFront!.rot += 18 * DEG * Math.sin(ph);
      out.upperArmBack!.rot += -18 * DEG * Math.sin(ph);
      out.head!.rot += 1.5 * DEG * Math.sin(2 * ph);
      out.weapon!.rot += 4 * DEG * Math.sin(ph);
      break;
    }
    case "attack":
      setUpper(out, sample(HUMANOID_ATTACK[humanStyle(p.style)], t, scratch), u);
      break;
    case "hit": {
      const k = recoil(t);
      out.root!.x = -6 * u * k;
      out.torso!.rot = -8 * DEG * k;
      out.head!.rot = -10 * DEG * k;
      out.upperArmFront!.rot = 10 * DEG * k;
      out.upperArmBack!.rot = 10 * DEG * k;
      break;
    }
    case "die": {
      const e = t * t;
      setUpper(out, restK, u);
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
      for (const [upper, lower, off, sign] of QUAD_LEGS) {
        const f = ph + off;
        out[upper]!.rot = -24 * DEG * Math.sin(f);
        out[lower]!.rot = sign * 30 * DEG * ((1 + Math.cos(f - 0.35)) / 2) ** 2;
      }
      out.body!.y = -2 * u * Math.abs(Math.sin(2 * ph)) + 2 * u;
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
      out.root!.x = -6 * u * k;
      out.body!.rot = -4 * DEG * k;
      out.head!.rot = -12 * DEG * k;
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
      for (const [leg, off] of HORSE_LEGS) out[leg]!.rot = -24 * DEG * Math.sin(ph + off);
      out.horseBody!.y = 2 * u - 2 * u * Math.abs(Math.sin(2 * ph));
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
      out.root!.x = -6 * u * k;
      out.driverTorso!.rot = -8 * DEG * k;
      out.horseHead!.rot = -10 * DEG * k;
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
  sontinh: "staff",
  trongdong: "drum",
  an_giao: "thrust",
  an_phuthuy: "staff",
  an_tinhnhue: "thrust",
  voi_chin_nga: "ram",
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
