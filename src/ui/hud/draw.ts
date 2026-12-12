import Phaser from "phaser";
import { TOKENS } from "../../art/tokens";

const { color, css, stroke, radius } = TOKENS;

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
  const txt = scene.add.text(0, 0, label, textStyle("display", 12, css.ngheHi)).setOrigin(0.5);
  const w = Math.max(18, Math.ceil(txt.width) + 8);
  const h = 18;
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
  }

  set(share01: number): void {
    const s = Math.min(1, Math.max(0, share01));
    if (Math.abs(s - this.last) * this.w < 0.5) return;
    this.last = s;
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

/** Paper plate with an ink border and a solid ink drop shadow (MASTER §5: no blur shadows). */
export function paperPlate(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number = radius.panel,
): void {
  g.fillStyle(color.ink, 1);
  g.fillRoundedRect(x, y + 3, w, h, r);
  g.fillStyle(color.paper, 1);
  g.fillRoundedRect(x, y, w, h, r);
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokeRoundedRect(x, y, w, h, r);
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
