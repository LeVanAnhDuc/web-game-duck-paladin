/**
 * Pure decisions of the art-backed widgets (FR-55, ADR-0014): which kit image a widget state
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
/** Item slot scale: a ~6 px frame round a cell, so captions near a cell's foot stay clear. */
export const SLOT_SCALE = 0.36;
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
 * The vermilion plates are darkened a fifth so their paper / `da` labels reach 4.5:1 at phone
 * sizes (the drawn red gives ~3.9:1); pressed tabs go darker still. Checked against the
 * atlas pixels in uiArtModel.test.ts.
 */
export const RED_TINT = 0xd0d0d0;
export const RED_PRESSED_TINT = 0xb0b0b0;
/** A held secondary (cream) plate. */
export const CREAM_PRESSED_TINT = 0xe2d2c2;
/** Disabled: the grey plate, and the whole widget at this alpha. */
export const DISABLED_ALPHA = 0.45;

/**
 * Widget state → kit image. A primary (selected) button is the vermilion plate and sinks to
 * the pressed plate; a secondary button is the cream plate (the vermilion one recoloured at
 * import); a disabled one is the desaturated grey plate at DISABLED_ALPHA. Tabs use the tab
 * pair. Labels: paper on darkened vermilion, ink on the light plates.
 */
export function buttonLook(s: ButtonLookInput): ButtonLook {
  const enabled = s.enabled !== false;
  if (s.kind === "tab") {
    const alpha = enabled ? 1 : DISABLED_ALPHA;
    if (s.selected) return { part: "tabActive", pressedPart: "tabActive", tint: RED_TINT, pressedTint: RED_PRESSED_TINT, text: css.paper, alpha };
    return { part: "tabInactive", pressedPart: "tabInactive", tint: NO_TINT, pressedTint: color.daLo, text: css.ink, alpha };
  }
  if (!enabled) return { part: "buttonDisabled", pressedPart: "buttonDisabled", tint: NO_TINT, pressedTint: NO_TINT, text: css.ink, alpha: DISABLED_ALPHA };
  if (s.selected) return { part: "button", pressedPart: "buttonPressed", tint: RED_TINT, pressedTint: RED_TINT, text: css.paper, alpha: 1 };
  return { part: "buttonSecondary", pressedPart: "buttonSecondary", tint: NO_TINT, pressedTint: CREAM_PRESSED_TINT, text: css.ink, alpha: 1 };
}

export interface LabelFitInput {
  /** Plate width, game px. */
  w: number;
  /** The part's left + right insets (texture px): its ornamented ends. */
  ends: number;
  /** The scale the plate would be drawn at. */
  k0: number;
  /** Label width at its font size, game px. */
  labelW: number;
  fontSize: number;
  /** The phone font floor for this scene, game px. */
  floor: number;
  /** Clear room kept on each side of the label, game px. */
  pad?: number;
}

/** The lowest ornament scale tried before the label shrinks: ends ~a third of their size. */
export const LABEL_FIT_MIN_K = 0.3;
/** Below this the plate's rim and outline would vanish: the plate widens instead. */
export const LABEL_FIT_FLOOR_K = 0.15;

/**
 * Fits a label between a plate's ornamented ends, so no gold scroll crosses it: first the ends
 * shrink (down to LABEL_FIT_MIN_K), then the font (down to the phone floor), then the ends
 * (down to LABEL_FIT_FLOOR_K), and last the plate widens past its box (the hit zone does
 * not). Returns the plate scale, the font size and the plate width.
 */
export function fitLabel(i: LabelFitInput): { k: number; fontSize: number; w: number } {
  const pad = i.pad ?? 6;
  const need = (k: number): number => i.w - i.ends * k - 2 * pad;
  if (i.labelW <= need(i.k0)) return { k: i.k0, fontSize: i.fontSize, w: i.w };
  const kSoft = Math.min(i.k0, Math.max(LABEL_FIT_MIN_K, (i.w - i.labelW - 2 * pad) / i.ends));
  if (i.labelW <= need(kSoft) + 1e-9) return { k: kSoft, fontSize: i.fontSize, w: i.w };
  const fontSize = Math.max(i.floor, Math.floor((i.fontSize * need(kSoft)) / i.labelW));
  const lw = (i.labelW * fontSize) / i.fontSize;
  if (lw <= need(kSoft) + 1e-9) return { k: kSoft, fontSize, w: i.w };
  const k = Math.max(LABEL_FIT_FLOOR_K, Math.min(kSoft, (i.w - lw - 2 * pad) / i.ends));
  return { k, fontSize, w: Math.max(i.w, Math.ceil(lw + 2 * pad + i.ends * k)) };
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
