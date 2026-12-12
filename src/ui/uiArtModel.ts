/**
 * Pure decisions of the art-backed widgets (FR-55, ADR-0012): which kit image a widget state
 * shows, with what tint and text colour, and how a 9-slice is scaled to a box. Phaser-free,
 * so the mapping is unit-tested; src/ui/uiArt.ts does the drawing.
 */
import { TOKENS } from "../art/tokens";
import type { Insets, UiPartName } from "../art/uiKit";

const { color, css } = TOKENS;

export interface PartSize {
  w: number;
  h: number;
  insets: Insets;
}

export interface SliceFit {
  /** Scale applied to the 9-slice object. */
  k: number;
  /** Its size before the scale (texture px): `w / k`, `h / k`. */
  sw: number;
  sh: number;
}

/**
 * How to show a part in a box of w x h game px: at scale `k0` (how big the art's corners
 * should look), lowered when the box is too small for both corners at that scale, so the
 * corners are never squashed into each other.
 */
export function sliceFit(part: PartSize, w: number, h: number, k0: number): SliceFit {
  const { l, r, t, b } = part.insets;
  const k = Math.max(0.01, Math.min(k0, w / (l + r + 1), h / (t + b + 1)));
  return { k, sw: w / k, sh: h / k };
}

/**
 * The scale each part is drawn at. Buttons, tabs, ribbons, badges and bars take their height
 * from the box (no vertical stretch); framed boxes keep a fixed frame thickness.
 */
export function partScale(name: UiPartName, part: PartSize, w: number, h: number): number {
  switch (name) {
    case "panel":
      return PANEL_SCALE;
    case "slot":
      return SLOT_SCALE;
    case "slotSelected":
      return SLOT_SELECTED_SCALE;
    default:
      return h / part.h;
  }
}

/** Panel frame scale: ~50 px corner ornaments (clear of most panel text) and a ~10 px vermilion band. */
export const PANEL_SCALE = 0.32;
/** Item slot scale: a ~8 px frame round a cell. */
export const SLOT_SCALE = 0.45;
/** The selected slot's gold glow reaches ~8 px out (LIST_PAD), so it is drawn smaller. */
export const SLOT_SELECTED_SCALE = 0.33;
/** Plates smaller than this on either side stay code-drawn: corner ornaments need room. */
export const PANEL_ART_MIN = 200;

/** True when a plate of w x h gets the painted panel frame. */
export const panelUsesArt = (w: number, h: number): boolean => Math.min(w, h) >= PANEL_ART_MIN;

export type ButtonKind = "button" | "tab";

export interface ButtonLookInput {
  kind?: ButtonKind;
  selected?: boolean;
  enabled?: boolean;
}

export interface ButtonLook {
  /** Kit image at rest and while pressed. */
  part: UiPartName;
  pressedPart: UiPartName;
  /** Multiply tint (0xffffff = none), at rest and pressed. */
  tint: number;
  pressedTint: number;
  /** Label colour (CSS). */
  text: string;
  /** Whole-widget alpha (the disabled veil). */
  alpha: number;
}

const NO_TINT = 0xffffff;

/**
 * Widget state → kit image. A primary (selected) button is the vermilion plate and sinks to
 * the pressed plate; a secondary button is the plain plate warmed to `da`; a disabled one is
 * the plain grey plate, veiled. Tabs use the tab pair. Labels: paper on vermilion (large
 * Baloo 800 only, ≥ 3:1), ink on the light plates (≥ 9:1).
 */
export function buttonLook(s: ButtonLookInput): ButtonLook {
  const enabled = s.enabled !== false;
  if (s.kind === "tab") {
    if (s.selected) return { part: "tabActive", pressedPart: "tabActive", tint: NO_TINT, pressedTint: color.da, text: css.paper, alpha: enabled ? 1 : 0.55 };
    return { part: "tabInactive", pressedPart: "tabInactive", tint: NO_TINT, pressedTint: color.daLo, text: css.ink, alpha: enabled ? 1 : 0.55 };
  }
  if (!enabled) return { part: "buttonDisabled", pressedPart: "buttonDisabled", tint: NO_TINT, pressedTint: NO_TINT, text: css.ink, alpha: 0.6 };
  if (s.selected) return { part: "button", pressedPart: "buttonPressed", tint: NO_TINT, pressedTint: NO_TINT, text: css.paper, alpha: 1 };
  return { part: "buttonDisabled", pressedPart: "buttonDisabled", tint: color.da, pressedTint: color.daLo, text: css.ink, alpha: 1 };
}

/** Px a label sinks while its button is held (MASTER §7: 2 px). */
export const PRESS_SINK = 2;

export interface SlotLook {
  part: "slot" | "slotSelected";
  /** A solid ring drawn round the frame (selection or tier glow), or null. */
  ring: number | null;
}

/**
 * An item slot: the son selection shows the gold-cornered selected slot plus its son ring
 * (selection reads first, ADR-0010); any other ring colour (the forge's chàm material ring)
 * or a tier glow is a solid ring round the plain slot.
 */
export function slotLook(ring: number | null, glow: number | null): SlotLook {
  if (ring === color.son) return { part: "slotSelected", ring };
  if (ring !== null) return { part: "slot", ring };
  return { part: "slot", ring: glow };
}

/**
 * Width of a bar's fill for a share, and the horizontal squeeze when that width is under the
 * fill art's two caps (a sliver is drawn as the caps scaled down, never as overlapping caps).
 */
export function barFill(share01: number, innerW: number, minW: number): { w: number; scaleX: number } {
  const s = Math.min(1, Math.max(0, share01));
  const w = Math.round(innerW * s);
  if (w <= 0) return { w: 0, scaleX: 0 };
  if (w >= minW) return { w, scaleX: 1 };
  return { w: minW, scaleX: w / minW };
}
