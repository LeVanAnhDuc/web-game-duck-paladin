/** Milliseconds after a card offer opens during which picks are ignored (stops a spammed summon key picking blind). */
export const CARD_GRACE_MS = 450;

/** True once the offer opened at `openedAtMs` has been on screen for `graceMs`. */
export function canPickNow(openedAtMs: number, nowMs: number, graceMs: number = CARD_GRACE_MS): boolean {
  return nowMs - openedAtMs >= graceMs;
}
