import Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import { fontPx } from "./hud/draw";

const { color, css } = TOKENS;

export interface ButtonSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  /** Fill colour of the small swatch drawn on the left of a stage button. */
  swatch?: number;
  selected?: boolean;
  enabled?: boolean;
  fontSize?: number;
  /** Smallest hit area in game pixels, from minTouchLogical(scene). */
  minTouch?: number;
  onClick: () => void;
}

/**
 * Calls `fn` on a release that follows a press on the same zone. A bare release does not
 * count: a scroll-list drag that ends over a tab button must not press it (FR-43).
 */
export function armedTap(zone: Phaser.GameObjects.Zone, fn: () => void): void {
  let armed = false;
  zone.on("pointerdown", () => (armed = true));
  // a mouse dragged off the button cancels; a lifted finger may report "out" before "up"
  zone.on("pointerout", (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) armed = false;
  });
  zone.on("pointerup", () => {
    if (!armed) return;
    armed = false;
    fn();
  });
  // a release anywhere else (a finger lifted off the button) disarms it; scene-level
  // events run after the zone's own, so a release on the button has already fired
  const input = zone.scene.input;
  const disarm = (): void => {
    armed = false;
  };
  input.on("pointerup", disarm);
  input.on("pointerupoutside", disarm);
  zone.once("destroy", () => {
    input.off("pointerup", disarm);
    input.off("pointerupoutside", disarm);
  });
}

/** One rounded, inked button. Hit area is never smaller than TOKENS.touchMin. */
export function drawButton(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, s: ButtonSpec): void {
  const enabled = s.enabled !== false;
  const floor = Math.max(TOKENS.touchMin, s.minTouch ?? 0);
  const w = Math.max(s.w, floor);
  const h = Math.max(s.h, floor);
  const g = scene.add.graphics();
  g.fillStyle(s.selected ? color.son : color.da, 1);
  g.fillRoundedRect(s.x - w / 2, s.y - h / 2, w, h, TOKENS.radius.cell);
  g.lineStyle(TOKENS.stroke.main, color.ink, 1);
  g.strokeRoundedRect(s.x - w / 2, s.y - h / 2, w, h, TOKENS.radius.cell);
  if (s.swatch !== undefined) {
    g.fillStyle(s.swatch, 1);
    g.fillRoundedRect(s.x - w / 2 + 8, s.y - h / 2 + 8, 14, h - 16, 4);
    g.lineStyle(TOKENS.stroke.small, color.ink, 1);
    g.strokeRoundedRect(s.x - w / 2 + 8, s.y - h / 2 + 8, 14, h - 16, 4);
  }
  const textColor = s.selected ? css.paper : css.ink;
  const label = scene.add
    .text(s.x + (s.swatch !== undefined ? 10 : 0), s.y - (s.sub ? 9 : 0), s.label, {
      fontFamily: TOKENS.fontCss.display,
      fontStyle: "800",
      fontSize: `${fontPx(scene, s.fontSize ?? 26)}px`,
      color: textColor,
    })
    .setOrigin(0.5);
  parent.add([g, label]);
  if (s.sub) {
    const sub = scene.add
      .text(s.x + (s.swatch !== undefined ? 10 : 0), s.y + fontPx(scene, 14) + 2, s.sub, {
        fontFamily: TOKENS.fontCss.body,
        fontStyle: "500",
        fontSize: `${fontPx(scene, 14)}px`,
        color: textColor,
      })
      .setOrigin(0.5);
    parent.add(sub);
  }
  if (!enabled) {
    const veil = scene.add.graphics();
    veil.fillStyle(color.paper, 0.6);
    veil.fillRoundedRect(s.x - w / 2, s.y - h / 2, w, h, TOKENS.radius.cell);
    parent.add(veil);
    return;
  }
  const zone = scene.add.zone(s.x, s.y, w, h).setInteractive({ useHandCursor: true });
  armedTap(zone, s.onClick);
  parent.add(zone);
}

export function drawRowLabel(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  x: number,
  y: number,
  text: string,
): void {
  parent.add(
    scene.add
      .text(x, y, text, {
        fontFamily: TOKENS.fontCss.body,
        fontStyle: "700",
        fontSize: `${fontPx(scene, 18)}px`,
        color: css.goLo,
      })
      .setOrigin(0, 0.5),
  );
}

/** Paper card with an inked border behind the whole launcher. */
export function drawPanel(scene: Phaser.Scene, x: number, y: number, w: number, h: number): void {
  const g = scene.add.graphics();
  g.fillStyle(color.paperDot, 0.35);
  g.fillRoundedRect(x, y, w, h, TOKENS.radius.panel);
  g.lineStyle(TOKENS.stroke.main, color.ink, 1);
  g.strokeRoundedRect(x, y, w, h, TOKENS.radius.panel);
}

export function drawHint(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: TOKENS.fontCss.body,
      fontStyle: "500",
      fontSize: `${fontPx(scene, 16)}px`,
      color: css.goLo,
    })
    .setOrigin(0.5);
}
