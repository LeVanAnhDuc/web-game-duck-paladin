import type { Profile } from "./profile";
import { newProfile } from "./profile";
import type { ContentIndex } from "./types";

/** Reduced motion: follow the device (`auto`), or force it on / off. */
export type MotionPref = "auto" | "on" | "off";

/** The motion choices in display order. */
export const MOTION_PREFS: readonly MotionPref[] = ["auto", "on", "off"];

/** Player settings kept in the save. `volume` waits for audio, which the game has none of yet. */
export interface Settings {
  volume: number;
  reducedMotion: MotionPref;
}

export function defaultSettings(): Settings {
  return { volume: 1, reducedMotion: "auto" };
}

export function isMotionPref(v: unknown): v is MotionPref {
  return typeof v === "string" && (MOTION_PREFS as readonly string[]).includes(v);
}

/** Whether to reduce motion, given the choice and the device's prefers-reduced-motion. */
export function resolveReducedMotion(pref: MotionPref, deviceReduced: boolean): boolean {
  return pref === "auto" ? deviceReduced : pref === "on";
}

export function setReducedMotion(p: Profile, pref: MotionPref): Profile {
  const next = structuredClone(p);
  next.settings.reducedMotion = pref;
  return next;
}

/** "Xóa dữ liệu": every bit of progress and every setting goes; the gift hero comes back. */
export function resetProfile(c: ContentIndex): Profile {
  return newProfile(c);
}
