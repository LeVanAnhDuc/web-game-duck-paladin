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

/** Frame-rate independent exponential approach of `current` to `target` (time constant tauMs). */
export function approach(current: number, target: number, dtMs: number, tauMs: number): number {
  if (dtMs <= 0) return current;
  return target + (current - target) * Math.exp(-dtMs / tauMs);
}
