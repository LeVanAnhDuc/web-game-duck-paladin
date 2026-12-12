import type Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { tf } from "../../i18n";
import { glyphTextureKey } from "../cardPick";
import { NUMBER_CSS_MIN, textStyleFor } from "../hud/draw";
import type { GearInfo } from "../gearInfo";
import { drawButton } from "../launcher";
import { bindInfo } from "../popover";
import { tierStyle, type Tier } from "../tiers";
import type { HubContext } from "./panel";

const { color, css, stroke, radius } = TOKENS;

/** An inked cell with a solid drop shadow and an optional son selection ring. */
export function cellPlate(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number,
  ring: number | null,
): void {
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
  if (info) bindInfo(s, zone, info, { onTap: onTap ?? undefined, anchor: () => ({ x, y, w, h }) });
  else if (onTap) zone.on("pointerup", onTap);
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

/**
 * "‹ 2/3 ›" right-aligned so its right edge sits at `right`, centred on `y`. Draws
 * nothing for a single page. Each arrow is a full touch target.
 */
export function drawPager(
  ctx: HubContext,
  right: number,
  y: number,
  page: number,
  pages: number,
  onPage: (page: number) => void,
): void {
  if (pages <= 1) return;
  const { scene: s, layer, mt } = ctx;
  const bw = Math.max(56, mt);
  const bh = Math.max(48, mt);
  const label = s.add.text(0, y, tf("ui.prep.page", { page: page + 1, pages }), textStyleFor(s, "display", 22, css.goLo, undefined, NUMBER_CSS_MIN)).setOrigin(0.5);
  const labelW = Math.max(70, label.width + 16);
  const xNext = right - bw / 2;
  const xLabel = xNext - bw / 2 - labelW / 2;
  const xPrev = xLabel - labelW / 2 - bw / 2;
  drawButton(s, layer, {
    x: xPrev,
    y,
    w: bw,
    h: bh,
    minTouch: mt,
    label: "‹",
    fontSize: 30,
    enabled: page > 0,
    onClick: () => onPage(page - 1),
  });
  layer.add(label.setX(xLabel));
  drawButton(s, layer, {
    x: xNext,
    y,
    w: bw,
    h: bh,
    minTouch: mt,
    label: "›",
    fontSize: 30,
    enabled: page < pages - 1,
    onClick: () => onPage(page + 1),
  });
}
