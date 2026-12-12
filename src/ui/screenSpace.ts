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

/** What `throughCamera` needs of a camera: its viewport and the world corner it shows there. */
export interface CameraView {
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
  worldView: { x: number; y: number };
}

/** A world rect on screen through `cam`, whether or not it is inside the camera's viewport. */
export function throughCamera(cam: CameraView, r: { x: number; y: number; w: number; h: number }): { x: number; y: number; w: number; h: number } {
  return {
    x: cam.x + (r.x - cam.worldView.x) * cam.zoom,
    y: cam.y + (r.y - cam.worldView.y) * cam.zoom,
    w: r.w * cam.zoom,
    h: r.h * cam.zoom,
  };
}

/** The part of `r` inside `bounds`, or null when they do not meet. */
export function clipRect(
  r: { x: number; y: number; w: number; h: number },
  bounds: { x: number; y: number; w: number; h: number },
): { x: number; y: number; w: number; h: number } | null {
  const x0 = Math.max(r.x, bounds.x);
  const y0 = Math.max(r.y, bounds.y);
  const x1 = Math.min(r.x + r.w, bounds.x + bounds.w);
  const y1 = Math.min(r.y + r.h, bounds.y + bounds.h);
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** The visible camera looking at the band that holds world y `wy` (a list or the overlay). */
export function bandCamera(scene: Phaser.Scene, wy: number): Phaser.Cameras.Scene2D.Camera | null {
  const cams = scene.cameras.cameras;
  for (let i = cams.length - 1; i >= 0; i--) {
    const c = cams[i];
    if (c && c.visible && Math.abs(c.worldView.y - wy) < SCROLL_REGION_Y / 2) return c;
  }
  return null;
}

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
