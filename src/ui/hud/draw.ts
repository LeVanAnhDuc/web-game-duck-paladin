import Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { cssPerGamePx, isCompactScale, minFontLogical } from "../../platform/device";
import { innerBox, refitSlice, uiArtOn, uiPart, uiSlice, underlay } from "../uiArt";
import { barFill, panelUsesArt } from "../uiArtModel";

const { color, css, stroke, radius } = TOKENS;

/** Px the painted bar frame reaches past a bar's box on every side. */
const BAR_ART_PAD = 3;

export type FontRole = "display" | "body";

/** Text style from the tokens: Baloo 2 800 for display/numbers, Be Vietnam Pro for body. */
export function textStyle(
  role: FontRole,
  size: number,
  fill: string,
  weight: "500" | "700" | "800" = role === "display" ? "800" : "700",
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: TOKENS.fontCss[role],
    fontStyle: weight,
    fontSize: `${size}px`,
    color: fill,
  };
}

/** CSS floor for Baloo numbers, prices and key badges (MASTER §3 exception, contrast ≥ 7:1). */
export const NUMBER_CSS_MIN = 10;

/**
 * `size` raised to the font floor of this scale: never below `cssMin` CSS px once the
 * canvas is fitted (12 for reading text, NUMBER_CSS_MIN for numbers). Same measure as
 * minTouchLogical.
 */
export function fontPx(scene: Phaser.Scene, size: number, cssMin = 12): number {
  return Math.max(size, minFontLogical(scene, cssMin));
}

/** `textStyle` with the size raised to the scene's font floor. */
export function textStyleFor(
  scene: Phaser.Scene,
  role: FontRole,
  size: number,
  fill: string,
  weight?: "500" | "700" | "800",
  cssMin = 12,
): Phaser.Types.GameObjects.Text.TextStyle {
  return textStyle(role, fontPx(scene, size, cssMin), fill, weight);
}

/** True when panels should use their compact (phone) layout. */
export function compactLayout(scene: Phaser.Scene): boolean {
  return isCompactScale(cssPerGamePx(scene));
}

/**
 * Wraps `text` at `maxWidth` and cuts it to `maxLines`, ending in "…" when cut. Words are
 * dropped from the end first; a single word too long for the width is cut by characters.
 */
export function clampText(text: Phaser.GameObjects.Text, maxWidth: number, maxLines = 1): Phaser.GameObjects.Text {
  text.setWordWrapWidth(Math.max(1, maxWidth));
  const fits = (s: string): boolean => {
    if (text.getWrappedText(s).length > maxLines) return false;
    // a single word wider than the wrap width stays on one over-wide line: measure it
    text.setText(s);
    return text.width <= maxWidth + 0.5;
  };
  const full = text.text;
  if (fits(full)) return text;
  const words = full.split(" ");
  for (let n = words.length - 1; n >= 1; n--) {
    if (fits(`${words.slice(0, n).join(" ")}…`)) return text;
  }
  const first = words[0] ?? "";
  for (let n = first.length - 1; n >= 1; n--) {
    if (fits(`${first.slice(0, n)}…`)) return text;
  }
  return text.setText("…");
}

/**
 * Keyboard hint in a button's top-right corner (MASTER §6): ink plate, nghe-hi Baloo 800.
 * (x, y) is the badge's top-right corner. Callers skip it on touch devices.
 */
export function keyBadge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
): Phaser.GameObjects.Container {
  const size = fontPx(scene, 12, NUMBER_CSS_MIN);
  const txt = scene.add.text(0, 0, label, textStyle("display", size, css.ngheHi)).setOrigin(0.5);
  const h = size + 6;
  const w = Math.max(h, Math.ceil(txt.width) + 8);
  const g = scene.add.graphics();
  g.fillStyle(color.ink, 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 5);
  txt.setPosition(0, 0);
  return scene.add.container(x - w / 2, y + h / 2, [g, txt]);
}

/**
 * A horizontal bar: track, fill share, ink border (MASTER §6: 8 px tall, ink 2 px, radius 6).
 * Redraws only when the share moves by more than half a pixel.
 */
export class Bar {
  readonly g: Phaser.GameObjects.Graphics;
  private last = -1;
  /** The painted frame + tinted fill (FR-55), when the UI art is loaded; reused on every set. */
  private art: { fill: Phaser.GameObjects.NineSlice; x: number; y: number; w: number; h: number; k: number; minW: number } | null = null;

  constructor(
    scene: Phaser.Scene,
    private x: number,
    private y: number,
    private w: number,
    private h: number,
    private fill: number,
    private track: number = color.goLo,
  ) {
    this.g = scene.add.graphics();
    this.art = this.artBar(scene);
  }

  /** The frame overhangs the bar by BAR_ART_PAD so its gold rim does not eat the fill. */
  private artBar(scene: Phaser.Scene): Bar["art"] {
    const fillPart = uiPart("barFill");
    if (!uiArtOn(scene) || !fillPart) return null;
    const p = BAR_ART_PAD;
    const fw = this.w + 2 * p;
    const fh = this.h + 2 * p;
    const frame = uiSlice(scene, "barFrame", this.x - p, this.y - p, fw, fh);
    if (!frame) return null;
    const inner = innerBox(scene, "barFrame", fw, fh);
    const box = { x: this.x - p + inner.l, y: this.y - p + inner.t, w: fw - inner.l - inner.r, h: fh - inner.t - inner.b };
    const fill = uiSlice(scene, "barFill", box.x, box.y, box.w, box.h);
    if (!fill) return null;
    fill.setTint(this.fill);
    const k = fill.scaleX;
    underlay(this.g, [frame, fill]);
    return { fill, ...box, k, minW: (fillPart.insets.l + fillPart.insets.r + 1) * k };
  }

  set(share01: number): void {
    const s = Math.min(1, Math.max(0, share01));
    if (Math.abs(s - this.last) * this.w < 0.5) return;
    this.last = s;
    const a = this.art;
    if (a) {
      const f = barFill(s, a.w, a.minW);
      a.fill.setVisible(f.w > 0);
      if (f.w > 0) {
        refitSlice(a.fill, "barFill", a.x, a.y, f.w, a.h, a.k);
        a.fill.setScale(a.fill.scaleX * f.scaleX, a.fill.scaleY);
      }
      return;
    }
    const { g, x, y, w, h } = this;
    const r = Math.min(radius.bar, h / 2);
    g.clear();
    g.fillStyle(this.track, 1);
    g.fillRoundedRect(x, y, w, h, r);
    const fw = Math.round(w * s);
    if (fw > 0) {
      g.fillStyle(this.fill, 1);
      g.fillRoundedRect(x, y, Math.max(fw, Math.min(w, 2 * r)), h, r);
      // the 35% white highlight of the signature style, on the fill's top half
      g.fillStyle(color.paper, 0.35);
      g.fillRect(x + r / 2, y + 2, Math.max(0, fw - r), Math.max(1, h / 4));
    }
    g.lineStyle(stroke.small, color.ink, 1);
    g.strokeRoundedRect(x, y, w, h, r);
  }
}

export interface PlateOpts {
  /** Paper opacity (default 1): below 1 the scene behind shows through. */
  paperAlpha?: number;
  /** Paper colour (default `paper`). */
  paper?: number;
  /** Solid ink drop shadow under the plate (default true). */
  shadow?: boolean;
}

/**
 * The painted panel (FR-55) under `g`: the token paper with the vermilion frame on top, for
 * plates big enough for its corner ornaments. False when it does not apply (art off, small
 * plate), and the caller draws in code.
 */
function artPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number, o: PlateOpts): boolean {
  const s = g.scene;
  if (!panelUsesArt(w, h)) return false;
  const frame = uiSlice(s, "panel", x, y, w, h);
  if (!frame) return false;
  const under = s.make.graphics({}, false);
  if (o.shadow !== false) {
    under.fillStyle(color.ink, 1);
    under.fillRect(x + 2, y + 4, w - 4, h);
  }
  under.fillStyle(o.paper ?? color.paper, o.paperAlpha ?? 1);
  under.fillRect(x + 4, y + 4, w - 8, h - 8);
  void r;
  underlay(g, [under, frame]);
  return true;
}

/**
 * Paper plate with an ink border and a solid ink drop shadow (MASTER §5: no blur shadows);
 * a big plate gets the painted panel frame when the UI art is loaded. Returns true when the
 * frame was used (then `g` itself stays empty and the art sits right under it).
 */
export function paperPlate(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number = radius.panel,
  o: PlateOpts = {},
): boolean {
  if (artPanel(g, x, y, w, h, r, o)) return true;
  if (o.paperAlpha !== undefined || o.paper !== undefined || o.shadow === false) {
    // the see-through variant callers draw themselves keep their code look
    return false;
  }
  g.fillStyle(color.ink, 1);
  g.fillRoundedRect(x, y + 3, w, h, r);
  g.fillStyle(color.paper, 1);
  g.fillRoundedRect(x, y, w, h, r);
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokeRoundedRect(x, y, w, h, r);
  return false;
}

/** Grey-out for an unaffordable control (WebGL only; Canvas falls back to alpha alone). */
export function greyFilter(
  scene: Phaser.Scene,
  obj: Phaser.GameObjects.Image,
): { active: boolean } | null {
  if (scene.renderer.type !== Phaser.WEBGL) return null;
  obj.enableFilters();
  const cm = obj.filters?.internal.addColorMatrix();
  if (!cm) return null;
  cm.colorMatrix.grayscale(0.8);
  cm.active = false;
  return cm;
}
