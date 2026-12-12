/** A rectangle in game px. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How long a touch must be held to open the info popover instead of tapping. */
export const LONG_PRESS_MS = 400;
/** Gap between the popover and what it describes, and its minimum distance to the screen edge. */
export const POPOVER_GAP = 8;

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * Where a popover of `size` goes for `anchor`: above it, else below, else to its right,
 * else its left; slid along the free axis to stay on screen. It never covers the anchor,
 * so the pointer (or finger) on the anchor keeps seeing what it points at.
 */
export function placePopover(
  anchor: Rect,
  size: { w: number; h: number },
  screen: { w: number; h: number },
  gap = POPOVER_GAP,
): { x: number; y: number; side: "above" | "below" | "right" | "left" } {
  const m = gap;
  const cx = clamp(anchor.x + anchor.w / 2 - size.w / 2, m, screen.w - m - size.w);
  const above = anchor.y - gap - size.h;
  if (above >= m) return { x: cx, y: above, side: "above" };
  const below = anchor.y + anchor.h + gap;
  if (below + size.h <= screen.h - m) return { x: cx, y: below, side: "below" };
  const cy = clamp(anchor.y + anchor.h / 2 - size.h / 2, m, screen.h - m - size.h);
  const right = anchor.x + anchor.w + gap;
  if (right + size.w <= screen.w - m) return { x: right, y: cy, side: "right" };
  return { x: Math.max(m, anchor.x - gap - size.w), y: cy, side: "left" };
}

/**
 * How a touch press on an info zone ends.
 * - `tapOrInfo` (Hub cells): a short still press taps; a held one shows info; a drag does
 *   nothing.
 * - `actUnlessOpened` (HUD skill buttons): the release acts unless the hold opened the
 *   popover. Movement is ignored, since a finger rolling on a button is still a press.
 * `open` = the hold reached LONG_PRESS_MS but the popover is not up yet (a late timer).
 */
export function releaseAction(
  mode: "tapOrInfo" | "actUnlessOpened",
  s: { opened: boolean; heldMs: number; movedPx: number },
  thresholdPx: number,
): "tap" | "open" | "none" {
  if (s.opened) return "none";
  if (mode === "actUnlessOpened") return "tap";
  const o = pressOutcome(s.heldMs, s.movedPx, thresholdPx);
  return o === "tap" ? "tap" : o === "info" ? "open" : "none";
}

/**
 * What a released press was: a `tap` (short and still), `info` (held for LONG_PRESS_MS:
 * the popover opened, so the release must not act) or `cancel` (it moved: a drag).
 */
export function pressOutcome(heldMs: number, movedPx: number, thresholdPx: number): "tap" | "info" | "cancel" {
  if (movedPx > thresholdPx) return "cancel";
  return heldMs >= LONG_PRESS_MS ? "info" : "tap";
}
