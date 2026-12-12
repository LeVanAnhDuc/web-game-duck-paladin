import type Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import { resolveReducedMotion, type MotionPref } from "../core/settings";

export const GAME_W = 1280;
export const GAME_H = 720;

/** Smallest touch target, in game pixels, that is still `touchMin` CSS pixels at this scale. */
export function minTouchFor(cssPerGamePx: number): number {
  if (!Number.isFinite(cssPerGamePx) || cssPerGamePx <= 0) return TOKENS.touchMin;
  return Math.max(TOKENS.touchMin, Math.ceil(TOKENS.touchMin / cssPerGamePx));
}

/**
 * Smallest font size, in game pixels, that still renders at `cssMin` CSS pixels at this
 * scale (MASTER §3: 12 px for reading text, 10 px for Baloo numbers and key badges).
 */
export function minFontFor(cssPerGamePx: number, cssMin = 12): number {
  if (!Number.isFinite(cssPerGamePx) || cssPerGamePx <= 0) return cssMin;
  return Math.ceil(cssMin / cssPerGamePx - 1e-9);
}

/**
 * CSS pixels per game pixel for a running scene. Under Scale.FIT the canvas is drawn at
 * displaySize (CSS px) from a baseSize (game px) backing store.
 */
export function cssPerGamePx(scene: Phaser.Scene): number {
  const { displaySize, baseSize } = scene.scale;
  return baseSize.width > 0 ? displaySize.width / baseSize.width : 1;
}

/** `minTouchFor` for a running scene. */
export function minTouchLogical(scene: Phaser.Scene): number {
  return minTouchFor(cssPerGamePx(scene));
}

/** `minFontFor` for a running scene. */
export function minFontLogical(scene: Phaser.Scene, cssMin = 12): number {
  return minFontFor(cssPerGamePx(scene), cssMin);
}

/**
 * True when the canvas is shrunk enough (a landscape phone) that panels switch to their
 * compact layout: fewer, larger cards so text at the font floor still fits.
 */
export function isCompactScale(cssPerGame: number): boolean {
  return Number.isFinite(cssPerGame) && cssPerGame > 0 && cssPerGame < 0.75;
}

/** True on devices whose primary pointer is a finger. */
export function isTouch(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches) {
    return true;
  }
  return typeof navigator !== "undefined" && navigator.maxTouchPoints > 0 && "ontouchstart" in window;
}

/** The player's reduced-motion choice (settings), applied by every prefersReducedMotion() call. */
let motionPref: MotionPref = "auto";

/** Applies the saved choice. Call whenever the profile is (re)loaded or the setting changes. */
export function setMotionPreference(pref: MotionPref): void {
  motionPref = pref;
}

export function motionPreference(): MotionPref {
  return motionPref;
}

/** The device's own `prefers-reduced-motion: reduce`. */
export function deviceReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Whether to reduce motion: the device's preference under "Tự động", else the player's choice. */
export function prefersReducedMotion(): boolean {
  return resolveReducedMotion(motionPref, deviceReducedMotion());
}
