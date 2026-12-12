import type Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { glyphTextureKey } from "../cardPick";
import { NUMBER_CSS_MIN, textStyleFor } from "../hud/draw";
import type { GearInfo } from "../gearInfo";
import { armedTap } from "../launcher";
import { bindInfo } from "../popover";
import { tierStyle, type Tier } from "../tiers";
import { uiArtOn, uiPart, uiSlice, underlay } from "../uiArt";
import { SLOT_SCALE, SLOT_SELECTED_SCALE, slotLook } from "../uiArtModel";

const { color, css, stroke, radius } = TOKENS;

/**
 * Px from a cell's edge to the inside of its painted slot frame (0 when drawn in code, whose
 * 3 px ink outline the existing caption offsets already clear). Captions near a cell's edge
 * add this, so the frame never covers them.
 */
export function slotInset(s: Phaser.Scene): number {
  const plain = uiPart("slot");
  return plain && uiArtOn(s) ? Math.max(3, Math.round(plain.inner.l * SLOT_SCALE)) : 0;
}

/**
 * Width a one-cell caption gives up to the cell's sides: the painted frame on both sides plus
 * a pixel each, never less than the 8 px the code-drawn cells always used.
 */
export function captionRoom(s: Phaser.Scene): number {
  return Math.max(8, 2 + 2 * slotInset(s));
}

/** Px from a slot's edge to its flat inside, when it is drawn with the painted slot. */
function artSlot(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, fill: number, ring: number | null, glow: number | null): number | null {
  const s = g.scene;
  if (!uiArtOn(s)) return null;
  const look = slotLook(ring, glow);
  const sel = uiPart("slotSelected");
  const plain = uiPart("slot");
  if (!plain) return null;
  let frame: Phaser.GameObjects.NineSlice | null;
  if (look.part === "slotSelected" && sel) {
    // the selected slot's frame is inset in its image by the glow: line the frame up with the cell
    const m = (sel.inner.l - plain.inner.l) * SLOT_SELECTED_SCALE;
    frame = uiSlice(s, "slotSelected", x - m, y - m, w + 2 * m, h + 2 * m, SLOT_SELECTED_SCALE);
  } else {
    frame = uiSlice(s, "slot", x, y, w, h);
  }
  if (!frame) return null;
  underlay(g, [frame]);
  const k = look.part === "slotSelected" ? SLOT_SELECTED_SCALE : frame.scaleX;
  const inset = Math.max(3, Math.round(plain.inner.l * k));
  // the slot's own paper is repainted in the cell's colour (tier tint, ★ nghe, empty paper-dot)
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x + inset, y + inset, w - 2 * inset, h - 2 * inset, 3);
  if (look.ring !== null) {
    // selection hugs the frame; a tier glow is a wider solid ring outside it (MASTER §2b)
    const chosen = look.ring === ring;
    const width = chosen ? 3 : 4;
    const off = chosen ? 1.5 : 3;
    g.lineStyle(width, look.ring, 1);
    g.strokeRoundedRect(x - off, y - off, w + 2 * off, h + 2 * off, radius.cell + off);
  }
  return inset;
}

/**
 * An inked cell with a solid drop shadow and an optional son selection ring; the painted item
 * slot (FR-55) when the UI art is loaded, its inside in the cell's `fill`.
 */
export function cellPlate(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number,
  ring: number | null,
): void {
  if (artSlot(g, x, y, w, h, fill, ring, null) !== null) return;
  if (ring !== null) {
    g.fillStyle(ring, 1);
    g.fillRoundedRect(x - 5, y - 5, w + 10, h + 10, radius.cell + 3);
  }
  g.fillStyle(color.ink, 1);
  g.fillRoundedRect(x, y + 3, w, h, radius.cell);
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x, y, w, h, radius.cell);
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokeRoundedRect(x, y, w, h, radius.cell);
}

/**
 * `cellPlate` in a tier's colours (FR-41, MASTER §2b): the tier tint as the fill, a thin
 * tier edge inside the ink outline, and for the glowing tiers a solid ring outside it.
 * A selection ring (`ring`) replaces the glow, so the selection always reads first.
 */
export function tierPlate(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  tier: Tier,
  kind: "gear" | "unit",
  ring: number | null,
): void {
  const st = tierStyle(tier, kind);
  const inset = artSlot(g, x, y, w, h, st.fill, ring, st.glow);
  if (inset !== null) {
    // the tier's inner edge, just inside the painted frame
    if (tier !== "plain") {
      g.lineStyle(stroke.small, st.border, 1);
      g.strokeRoundedRect(x + inset + 1, y + inset + 1, w - 2 * inset - 2, h - 2 * inset - 2, 3);
    }
    return;
  }
  if (ring === null && st.glow !== null) {
    g.fillStyle(st.glow, 1);
    g.fillRoundedRect(x - 4, y - 4, w + 8, h + 11, radius.cell + 3);
  }
  cellPlate(g, x, y, w, h, st.fill, ring);
  if (tier !== "plain") {
    g.lineStyle(stroke.small, st.border, 1);
    g.strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, Math.max(2, radius.cell - 3));
  }
}

/** "+N" on an ink tag at a cell's top-left (nothing at +0). */
export function plusBadge(s: Phaser.Scene, layer: Phaser.GameObjects.Container, x: number, y: number, plus: number, size = 15): void {
  if (plus <= 0) return;
  const badge = uiPart("badge");
  if (badge && uiArtOn(s)) {
    // the painted gold badge (FR-55), ink numerals (≥ 7:1 on nghệ)
    const txt = s.add.text(0, 0, `+${plus}`, textStyleFor(s, "display", size, css.ink, undefined, NUMBER_CSS_MIN)).setOrigin(0.5);
    const h = Math.round(txt.height * 0.9) + 4;
    const k = h / badge.h;
    const w = Math.max(h * 1.4, txt.width + 2 * badge.inner.l * k);
    const plate = uiSlice(s, "badge", x - 3, y - 2, w, h);
    if (plate) {
      txt.setPosition(x - 3 + w / 2, y - 2 + h / 2);
      layer.add([plate, txt]);
      return;
    }
    txt.destroy();
  }
  layer.add(s.add.text(x, y, `+${plus}`, { ...textStyleFor(s, "display", size, css.ngheHi, undefined, NUMBER_CSS_MIN), backgroundColor: css.ink, padding: { x: 4, y: 0 } }));
}

/**
 * An invisible hit zone over a box, never smaller than `mt`. With `info`, hovering it
 * (mouse) or holding it (touch) shows that skill or item in the popover, and a long press
 * does not tap.
 */
export function tap(
  s: Phaser.Scene,
  layer: Phaser.GameObjects.Container,
  x: number,
  y: number,
  w: number,
  h: number,
  mt: number,
  onTap: (() => void) | null,
  info?: () => GearInfo | null,
): Phaser.GameObjects.Zone {
  const zone = s.add.zone(x + w / 2, y + h / 2, Math.max(w, mt), Math.max(h, mt)).setInteractive({ useHandCursor: onTap !== null });
  if (info) bindInfo(s, zone, info, { onTap: onTap ?? undefined });
  else if (onTap) armedTap(zone, onTap);
  layer.add(zone);
  return zone;
}

/**
 * Coin + amount centred on `y`. `x` is the left edge, or the right edge when `align` is
 * 'right'. Returns the drawn width.
 */
export function priceTag(
  s: Phaser.Scene,
  layer: Phaser.GameObjects.Container,
  x: number,
  y: number,
  amount: number,
  size = 22,
  fill: string = css.goLo,
  align: "left" | "right" = "left",
  cssMin = NUMBER_CSS_MIN,
): number {
  const txt = s.add.text(0, y, String(amount), textStyleFor(s, "display", size, fill, undefined, cssMin)).setOrigin(0, 0.5);
  const iconSize = Math.max(size, txt.height * 0.8);
  const key = glyphTextureKey("gold");
  const hasCoin = s.textures.exists(key);
  const coinW = hasCoin ? iconSize + 8 : 0;
  const width = coinW + txt.width;
  const left = align === "right" ? x - width : x;
  if (hasCoin) {
    const coin = s.add.image(left + iconSize / 2, y, key);
    coin.setScale((iconSize + 4) / Math.max(coin.width, coin.height));
    layer.add(coin);
  }
  txt.setX(left + coinW);
  layer.add(txt);
  return width;
}
