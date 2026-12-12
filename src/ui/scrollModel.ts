/**
 * Pure maths of a vertical scroll list (FR-43). Offsets are how far the content is moved
 * up, in game px: 0 shows the top.
 */

/** How far the content can move: 0 when it fits. */
export const maxScroll = (contentH: number, viewH: number): number => Math.max(0, contentH - viewH);

export const clampScroll = (offset: number, contentH: number, viewH: number): number =>
  Math.max(0, Math.min(maxScroll(contentH, viewH), offset));

/** Per-ms decay of a glide; a fling of 2 px/ms travels about 600 px. */
const FRICTION = 0.0035;
/** Below this speed (px/ms) a glide stops. */
const REST = 0.02;

/**
 * One frame of a glide after a fling: the offset moves by the (decaying) velocity, and the
 * glide stops at either end or once it is slow. `max` is maxScroll.
 */
export function inertiaStep(s: { offset: number; velocity: number }, dtMs: number, max: number): { offset: number; velocity: number } {
  const decay = Math.exp(-FRICTION * dtMs);
  // distance of an exponentially decaying speed over dt
  const travel = (s.velocity * (1 - decay)) / FRICTION;
  const offset = s.offset + travel;
  if (offset <= 0) return { offset: 0, velocity: 0 };
  if (offset >= max) return { offset: max, velocity: 0 };
  const velocity = s.velocity * decay;
  return { offset, velocity: Math.abs(velocity) < REST ? 0 : velocity };
}

/** A press that travelled further than `thresholdPx` is a drag (scroll), never a tap. */
export const isDrag = (dx: number, dy: number, thresholdPx: number): boolean => Math.hypot(dx, dy) > thresholdPx;

/** The smallest offset change that shows the band [top, bottom] (content px) in a view of `viewH`. */
export function keepInView(offset: number, top: number, bottom: number, viewH: number): number {
  if (top < offset) return top;
  if (bottom > offset + viewH) return Math.min(top, bottom - viewH);
  return offset;
}

/** The scrollbar thumb in a track of `trackH`, or null when the content fits. */
export function thumbRect(offset: number, contentH: number, viewH: number, trackH: number, minH = 24): { y: number; h: number } | null {
  const max = maxScroll(contentH, viewH);
  if (max <= 0) return null;
  const h = Math.max(minH, Math.round((trackH * viewH) / contentH));
  return { y: Math.round(((trackH - h) * Math.max(0, Math.min(max, offset))) / max), h };
}

/** Only the last stretch of a drag sets the fling speed. */
const VELOCITY_WINDOW_MS = 100;

/** Speed (px/ms, positive = content moving up) from pointer samples of a drag, oldest first. */
export function releaseVelocity(samples: readonly { t: number; y: number }[]): number {
  const last = samples.at(-1);
  if (!last || samples.length < 2) return 0;
  const recent = samples.filter((s) => last.t - s.t <= VELOCITY_WINDOW_MS);
  const first = recent[0];
  if (!first || last.t === first.t) return 0;
  return (last.y - first.y) / (last.t - first.t);
}
