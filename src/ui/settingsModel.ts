import type { MotionPref } from "../core/settings";
import { t, tf } from "../i18n";

/** One read-only row of the key list: what to press (as shown) and what it does. */
export interface KeyBinding {
  /** The keys as printed on the settings screen. */
  label: string;
  /** i18n key of the action. */
  action: string;
  /** KeyboardEvent.code values the row stands for; the test checks them against the battle input. */
  codes: readonly string[];
}

/** Spec 5.13, as bound by scenes/battle/input.ts. Rebinding keys is on the backlog. */
export const KEY_BINDINGS: readonly KeyBinding[] = [
  {
    label: "1 – 0",
    action: "ui.settings.key.summon",
    codes: ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0"],
  },
  { label: "J  K  L", action: "ui.settings.key.skills", codes: ["KeyJ", "KeyK", "KeyL"] },
  { label: "space", action: "ui.settings.key.signature", codes: ["Space"] },
  { label: "A  D  ·  ←  →", action: "ui.settings.key.move", codes: ["KeyA", "KeyD", "ArrowLeft", "ArrowRight"] },
  { label: "Esc  ·  P", action: "ui.settings.key.pause", codes: ["Escape", "KeyP"] },
];

/** The printed key label: "space" is a word, so it comes from the language file. */
export function keyLabel(b: KeyBinding): string {
  return b.label === "space" ? t("ui.settings.key.space") : b.label;
}

/** The line under the motion buttons: what is in effect now and why. */
export function motionHint(pref: MotionPref, reduced: boolean): string {
  const state = t(reduced ? "ui.settings.motion.state.reduced" : "ui.settings.motion.state.full");
  return tf(pref === "auto" ? "ui.settings.motion.hint.auto" : "ui.settings.motion.hint.forced", { state });
}

/** "Xóa dữ liệu" is two taps: the first only arms the confirm, the second (or a cancel) settles it. */
export type ResetStep = "idle" | "confirm" | "done";

export function nextResetStep(step: ResetStep, action: "press" | "confirm" | "cancel"): ResetStep {
  if (action === "press") return "confirm";
  if (step !== "confirm") return step;
  return action === "confirm" ? "done" : "idle";
}
