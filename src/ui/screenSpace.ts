import type Phaser from "phaser";

/**
 * World y from which scroll-list content is laid out (FR-43). A list camera looks at this
 * band through the list's viewport; the main camera never reaches it, so the band needs no
 * mask, and nothing scrolled out of the viewport can be seen or hit.
 */
export const SCROLL_REGION_Y = 100_000;
/** World y of the popover band, seen by a full-screen overlay camera above every list. */
export const OVERLAY_REGION_Y = -100_000;

/** True for objects that live in an off-stage band and only show through a camera. */
export const inCameraBand = (worldY: number): boolean => Math.abs(worldY) >= SCROLL_REGION_Y / 2;

/**
 * The screen (game px) position of a world point: through the topmost visible camera whose
 * view holds it, or null when none does (a list row scrolled out of view).
 */
export function worldToScreen(scene: Phaser.Scene, wx: number, wy: number): { x: number; y: number } | null {
  const cams = scene.cameras.cameras;
  for (let i = cams.length - 1; i >= 0; i--) {
    const c = cams[i];
    if (!c || !c.visible) continue;
    const v = c.worldView;
    if (wx >= v.x && wx <= v.right && wy >= v.y && wy <= v.bottom) {
      return { x: c.x + (wx - v.x) * c.zoom, y: c.y + (wy - v.y) * c.zoom };
    }
  }
  return null;
}
