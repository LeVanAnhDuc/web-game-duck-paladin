export const GAME_W = 1280;
export const GAME_H = 720;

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
