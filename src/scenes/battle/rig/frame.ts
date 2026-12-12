/**
 * Pure glue between core state and the rig's clips: how a unit's view decides, frame by
 * frame, what to show without snapping. Kept apart from UnitView so it can be tested.
 */
import { attackWeight } from "./poses";

/** A new recoil starts at most this often; under focus fire the flash still shows every hit. */
export const RECOIL_GAP_MS = 250;
/** An attack that starts mid-clip (no wind-up was seen) blends in over this long. */
export const ATTACK_FADE_IN_MS = 90;

/** Whether a hit at `now` restarts the recoil clip (one recoil per RECOIL_GAP_MS). */
export function restartsRecoil(lastRecoilAt: number, now: number): boolean {
  return lastRecoilAt < 0 || now - lastRecoilAt >= RECOIL_GAP_MS;
}

/**
 * How much the attack pose overrides the base pose: the clip's own in/out envelope, times a
 * short fade from the moment the clip appeared (a unit that strikes on its first engaged
 * frame jumps straight to the blow; this keeps that from snapping).
 */
export function attackBlend(t: number, msSinceShown: number): number {
  return attackWeight(t) * Math.min(1, Math.max(0, msSinceShown) / ATTACK_FADE_IN_MS);
}

/**
 * A unit still counts as walking this long after core last moved it. Core steps at a fixed
 * 60 Hz, so on a faster display some frames see no core step at all (dx = 0) while the unit
 * is plainly walking; without the hold the walk weight and the wind-up gate would flicker.
 */
export const MOVE_HOLD_MS = 80;

/** Per-unit walking memory for `trackMoving`. */
export interface MoveMemory {
  /** Scene time (ms) core last moved the unit; -1 = never. */
  lastMovedAt: number;
}

/** Whether the unit walks at `now`, given whether core moved it this frame (updates `m`). */
export function trackMoving(m: MoveMemory, coreMoved: boolean, now: number): boolean {
  if (coreMoved) m.lastMovedAt = now;
  return m.lastMovedAt >= 0 && now - m.lastMovedAt < MOVE_HOLD_MS;
}

/** Frame-rate independent exponential approach of `current` to `target` (time constant tauMs). */
export function approach(current: number, target: number, dtMs: number, tauMs: number): number {
  if (dtMs <= 0) return current;
  return target + (current - target) * Math.exp(-dtMs / tauMs);
}
