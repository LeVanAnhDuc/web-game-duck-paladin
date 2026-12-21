import Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import { fontPx, paperPlate, textStyleFor } from "./hud/draw";
import { refitSlice, uiArtOn, uiPart, uiSlice } from "./uiArt";
import { buttonLook, fitLabel, PRESS_SINK, type ButtonKind, type ButtonLook } from "./uiArtModel";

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
  /** "tab" draws the painted tab pair instead of the button plates (art only). */
  kind?: ButtonKind;
  fontSize?: number;
  /** Smallest hit area in game pixels, from minTouchLogical(scene). */
  minTouch?: number;
  /** Accessible label (zone name, read by automation; no hover tooltip) when the visible label is short (a chapter tab shows "6", hints "Chương 6"). */
  hint?: string;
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

/**
 * The painted plate behind a button (FR-55): the kit image for its state, swapped for the
 * pressed image (and the label sunk 2 px) while held. Null when the art is off.
 */
function artPlate(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  s: ButtonSpec,
  w: number,
  h: number,
): {
  look: ButtonLook;
  fit: (label: Phaser.GameObjects.Text, size: number) => void;
  press: (down: boolean, labels: Phaser.GameObjects.Text[]) => void;
} | null {
  if (!uiArtOn(scene)) return null;
  const look = buttonLook(s);
  const part = uiPart(look.part);
  const x = s.x - w / 2;
  const y = s.y - h / 2;
  const rest = uiSlice(scene, look.part, x, y, w, h);
  if (!rest || !part) return null;
  rest.setTint(look.tint).setAlpha(look.alpha);
  parent.add(rest);
  let k0: number | undefined;
  let px = x;
  let pw = w;
  let held: Phaser.GameObjects.NineSlice | null = null;
  let down = false;
  return {
    look,
    // keep the label between the plate's ornamented ends: smaller ends, then a smaller font
    fit: (label, size) => {
      const r = fitLabel({ w, ends: part.insets.l + part.insets.r, k0: rest.scaleX, labelW: label.width, fontSize: size, floor: fontPx(scene, 1) });
      if (r.fontSize !== size) label.setFontSize(r.fontSize);
      if (r.k < rest.scaleX - 1e-6 || r.w > w) {
        k0 = r.k;
        // a label that cannot fit even so widens the plate, centred (the hit zone stays)
        pw = r.w;
        px = s.x - pw / 2;
        refitSlice(rest, look.part, px, y, pw, h, k0);
      }
    },
    press: (d, labels) => {
      if (d === down) return;
      down = d;
      if (look.pressedPart !== look.part && !held) {
        held = uiSlice(scene, look.pressedPart, px, y, pw, h, k0);
        held?.setTint(look.pressedTint).setAlpha(look.alpha);
        if (held) parent.addAt(held.setVisible(false), parent.getIndex(rest) + 1);
      }
      if (held) {
        held.setVisible(d);
        rest.setVisible(!d);
      } else {
        rest.setTint(d ? look.pressedTint : look.tint);
      }
      for (const t of labels) t.y += d ? PRESS_SINK : -PRESS_SINK;
    },
  };
}

/**
 * One button: the painted kit plate when the UI art is loaded, else a rounded, inked plate.
 * Hit area is never smaller than TOKENS.touchMin.
 */
export function drawButton(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, s: ButtonSpec): void {
  const enabled = s.enabled !== false;
  const floor = Math.max(TOKENS.touchMin, s.minTouch ?? 0);
  const w = Math.max(s.w, floor);
  const h = Math.max(s.h, floor);
  const art = artPlate(scene, parent, s, w, h);
  const g = scene.add.graphics();
  if (!art) {
    g.fillStyle(s.selected ? color.son : color.da, 1);
    g.fillRoundedRect(s.x - w / 2, s.y - h / 2, w, h, TOKENS.radius.cell);
    g.lineStyle(TOKENS.stroke.main, color.ink, 1);
    g.strokeRoundedRect(s.x - w / 2, s.y - h / 2, w, h, TOKENS.radius.cell);
  }
  if (s.swatch !== undefined) {
    g.fillStyle(s.swatch, 1);
    g.fillRoundedRect(s.x - w / 2 + 8, s.y - h / 2 + 8, 14, h - 16, 4);
    g.lineStyle(TOKENS.stroke.small, color.ink, 1);
    g.strokeRoundedRect(s.x - w / 2 + 8, s.y - h / 2 + 8, 14, h - 16, 4);
  }
  const textColor = art ? art.look.text : s.selected ? css.paper : css.ink;
  const label = scene.add
    .text(s.x + (s.swatch !== undefined ? 10 : 0), s.y - (s.sub ? 9 : 0), s.label, {
      fontFamily: TOKENS.fontCss.display,
      fontStyle: "800",
      fontSize: `${fontPx(scene, s.fontSize ?? 26)}px`,
      color: textColor,
    })
    .setOrigin(0.5);
  parent.add([g, label]);
  art?.fit(label, fontPx(scene, s.fontSize ?? 26));
  const labels = [label];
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
    labels.push(sub);
  }
  if (!enabled && art) {
    for (const t of labels) t.setAlpha(art.look.alpha);
    return;
  }
  if (!enabled) {
    const veil = scene.add.graphics();
    veil.fillStyle(color.paper, 0.6);
    veil.fillRoundedRect(s.x - w / 2, s.y - h / 2, w, h, TOKENS.radius.cell);
    parent.add(veil);
    return;
  }
  const zone = scene.add.zone(s.x, s.y, w, h).setInteractive({ useHandCursor: true });
  if (s.hint) zone.setName(s.hint);
  armedTap(zone, s.onClick);
  if (art) {
    zone.on("pointerdown", () => art.press(true, labels));
    zone.on("pointerout", () => art.press(false, labels));
    zone.on("pointerup", () => art.press(false, labels));
    // a release elsewhere lifts the plate too (the zone may be gone by then: a tap re-renders)
    const lift = (): void => {
      if (zone.active) art.press(false, labels);
    };
    scene.input.on("pointerup", lift);
    zone.once("destroy", () => scene.input.off("pointerup", lift));
  }
  parent.add(zone);
}

/**
 * Puts the painted header ribbon (FR-55) behind a title already in `parent`, and turns the
 * title `da` (≥ 4:1 on the vermilion; titles are large Baloo 800, so ≥ 3:1 holds). Returns
 * the ribbon and how far it reaches past the text on each side, or null when the art is off.
 */
export function ribbonBehind(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  text: Phaser.GameObjects.Text,
): { ribbon: Phaser.GameObjects.NineSlice; pad: number } | null {
  const part = uiPart("ribbon");
  if (!part || !uiArtOn(scene)) return null;
  const b = text.getBounds();
  const h = Math.max(44, b.height * 1.25);
  const k = h / part.h;
  const padX = part.inner.l * k + 14;
  const w = b.width + 2 * padX;
  // the label sits on the ribbon's front band, above the folded tails
  const band = (part.inner.t + (part.h - part.inner.b)) / 2;
  const slice = uiSlice(scene, "ribbon", b.centerX - w / 2, b.centerY - band * k, w, h);
  if (!slice) return null;
  const at = parent.getIndex(text);
  if (at >= 0) parent.addAt(slice, at);
  else parent.add(slice);
  text.setColor(css.da);
  return { ribbon: slice, pad: padX };
}

/**
 * A panel's title at its top-left, left-aligned and vertically centred on `y`: on the header
 * ribbon when the art is loaded (moved right by the ribbon's tail, clear of the frame's
 * corner), else plain go-lo Baloo.
 */
export function drawPanelTitle(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, x: number, y: number, label: string): Phaser.GameObjects.Text {
  const title = scene.add.text(x, y, label, textStyleFor(scene, "display", 32, css.goLo)).setOrigin(0, 0.5);
  layer.add(title);
  const header = ribbonBehind(scene, layer, title);
  if (header) {
    title.x += header.pad;
    header.ribbon.x += header.pad;
  }
  return title;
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
  // see-through, so the title's sky shows: the painted frame (FR-55) or an ink outline
  if (paperPlate(g, x, y, w, h, TOKENS.radius.panel, { paperAlpha: 0.35, paper: color.paperDot, shadow: false })) return;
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
