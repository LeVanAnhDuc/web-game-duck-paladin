import type Phaser from "phaser";
import { TOKENS } from "../art/tokens";

export const GAME_W = 1280;
export const GAME_H = 720;

/** Smallest touch target, in game pixels, that is still `touchMin` CSS pixels at this scale. */
export function minTouchFor(cssPerGamePx: number): number {
  if (!Number.isFinite(cssPerGamePx) || cssPerGamePx <= 0) return TOKENS.touchMin;
  return Math.max(TOKENS.touchMin, Math.ceil(TOKENS.touchMin / cssPerGamePx));
}

/**
 * `minTouchFor` for a running scene. Under Scale.FIT the canvas is drawn at
 * displaySize (CSS px) from a baseSize (game px) backing store.
 */
export function minTouchLogical(scene: Phaser.Scene): number {
  const { displaySize, baseSize } = scene.scale;
  return minTouchFor(baseSize.width > 0 ? displaySize.width / baseSize.width : 1);
}

/** True on devices whose primary pointer is a finger. */
export function isTouch(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches) {
    return true;
  }
  return typeof navigator !== "undefined" && navigator.maxTouchPoints > 0 && "ontouchstart" in window;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
