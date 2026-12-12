/**
 * Pure timing for the animated scenery: every moving piece is a function of the scene clock
 * (ms) and a fixed seed, never of a random source or of the previous frame. Two calls with the
 * same arguments give the same pose, so the scenery can be paused, skipped or redrawn at
 * any moment, and tests can pin it. Nothing here allocates: results go into `out` objects
 * the caller owns.
 */

const TAU = Math.PI * 2;

/** Deterministic pseudo-random in [0,1) from a seed and an index (integer hash, no state). */
export function hash01(seed: number, i: number): number {
  let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((i | 0) + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** `v` folded into [0, span). */
export function wrap(v: number, span: number): number {
  if (span <= 0) return 0;
  const m = v % span;
  return m < 0 ? m + span : m;
}

/**
 * Screen x of something drifting sideways and wrapping: starts at `base`, moves `speed` px/s,
 * shifts by the camera scroll times `parallax`, and reappears on the other side after `span`
 * px. The result runs from `-margin` to `span - margin`, so a piece `margin` wide leaves the
 * view fully before it wraps.
 */
export function driftX(tMs: number, base: number, speed: number, span: number, margin = 0, camX = 0, parallax = 0): number {
  return wrap(base + (speed * tMs) / 1000 - camX * parallax, span) - margin;
}

/** A sine swing of amplitude `amp` with period `periodMs`, shifted by `phase` (radians). */
export function sway(tMs: number, periodMs: number, amp: number, phase = 0): number {
  if (periodMs <= 0) return 0;
  return amp * Math.sin((tMs / periodMs) * TAU + phase);
}

/** Smooth breathing between `lo` and `hi` with period `periodMs` (starts at the middle). */
export function pulse(tMs: number, periodMs: number, lo: number, hi: number, phase = 0): number {
  if (periodMs <= 0) return lo;
  return lo + (hi - lo) * (0.5 + 0.5 * Math.sin((tMs / periodMs) * TAU + phase));
}

export interface FlightOpts {
  /** One flight may start per slot of this length. */
  gapMs: number;
  /** A flight starts at a seeded moment within the first `jitterMs` of its slot. */
  jitterMs: number;
  durationMs: number;
  /** Seeded altitude range. */
  yMin: number;
  yMax: number;
  /** Share of slots that hold a flight at all (0..1). */
  chance: number;
}

export interface Flight {
  active: boolean;
  /** 0 at the start edge, 1 at the far edge. */
  progress: number;
  /** Slot index; stable for the whole flight (pose seeds hang off it). */
  slot: number;
  /** +1 flies left to right, -1 right to left. */
  dir: 1 | -1;
  y: number;
}

export const newFlight = (): Flight => ({ active: false, progress: 0, slot: -1, dir: 1, y: 0 });

/**
 * Which bird flight is in the air at `tMs`, if any. Time is cut into slots of `gapMs`; a slot
 * holds a flight with probability `chance` (seeded), starting `jitter` into it. With
 * `jitterMs + durationMs <= gapMs` flights never overlap, so one pool of birds is enough.
 */
export function flightAt(tMs: number, seed: number, o: FlightOpts, out: Flight): Flight {
  out.active = false;
  if (o.gapMs <= 0 || tMs < 0) return out;
  const slot = Math.floor(tMs / o.gapMs);
  if (hash01(seed, slot * 4) >= o.chance) return out;
  const start = slot * o.gapMs + hash01(seed, slot * 4 + 1) * o.jitterMs;
  const p = (tMs - start) / o.durationMs;
  if (p < 0 || p > 1) return out;
  out.active = true;
  out.progress = p;
  out.slot = slot;
  out.dir = hash01(seed, slot * 4 + 2) < 0.5 ? 1 : -1;
  out.y = o.yMin + (o.yMax - o.yMin) * hash01(seed, slot * 4 + 3);
  return out;
}

export interface Fall {
  x: number;
  y: number;
  rot: number;
  alpha: number;
}

export const newFall = (): Fall => ({ x: 0, y: 0, rot: 0, alpha: 1 });

/**
 * Falling leaf `i` at `tMs`: drops from `top` to `bottom` once per seeded period (7-11 s),
 * zig-zagging sideways and turning, fading in and out at the ends. Each leaf has its own
 * phase and column within `width`, so a handful of them reads as a steady drizzle.
 */
export function fallAt(tMs: number, seed: number, i: number, width: number, top: number, bottom: number, out: Fall): Fall {
  const period = 7000 + hash01(seed, i * 3) * 4000;
  const p = wrap(tMs / period + hash01(seed, i * 3 + 1), 1);
  const column = hash01(seed, i * 3 + 2) * width;
  out.y = top + (bottom - top) * p;
  out.x = column + 40 * Math.sin(p * TAU * 2 + i) - 60 * p;
  out.rot = 0.8 * Math.sin(p * TAU * 2 + i * 0.7);
  out.alpha = Math.min(1, p * 8, (1 - p) * 8);
  return out;
}

export interface Puff {
  dy: number;
  dx: number;
  scale: number;
  alpha: number;
}

export const newPuff = (): Puff => ({ dy: 0, dx: 0, scale: 1, alpha: 0 });

/**
 * Smoke puff `k` of `n` in one column at `tMs`: puffs leave the source in turn, rise `rise` px
 * over `periodMs`, lean with the wind, grow and fade. Evenly staggered, so the column is
 * continuous with a fixed number of sprites.
 */
export function puffAt(tMs: number, k: number, n: number, periodMs: number, rise: number, phase: number, out: Puff): Puff {
  const p = wrap(tMs / periodMs + k / Math.max(1, n) + phase, 1);
  out.dy = -rise * p;
  out.dx = 18 * p * p + 4 * Math.sin(p * TAU + phase * TAU);
  out.scale = 0.5 + 1.1 * p;
  out.alpha = 0.9 * Math.min(1, p * 5) * (1 - p);
  return out;
}

/** Lantern light: a slow breath with a faster, smaller waver on top, in [0.6, 1]. */
export function flicker(tMs: number, phase: number): number {
  const v = 0.8 + 0.12 * Math.sin(tMs / 900 + phase) + 0.08 * Math.sin(tMs / 170 + phase * 3.1);
  return Math.max(0.6, Math.min(1, v));
}
