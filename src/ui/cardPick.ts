import Phaser from "phaser";
import { glyphSvg, iconSvg } from "../art/icons";
import { svgDataUrl, unitTextureKey } from "../art/loadArt";
import { TOKENS } from "../art/tokens";
import type { ContentIndex } from "../core/types";
import { t, tf } from "../i18n";
import { GAME_H, GAME_W, prefersReducedMotion } from "../platform/device";
import { clampText, compactLayout, keyBadge, NUMBER_CSS_MIN, textStyleFor } from "./hud/draw";
import { iconTextureKey, portraitFrame } from "./hud/controlPanel";
import { CARD_GLYPHS, cardIcon, describeCard, type CardIcon } from "./cardText";

const { color, css, stroke, radius } = TOKENS;

export const glyphTextureKey = (id: string): string => `glyph:${id}`;

/**
 * Queue every icon a card offer or a result panel can show: all skill and item icons
 * (skill cards, hero/economy cards, boss drops) and the code glyphs. Call from preload.
 */
export function queueCardArt(scene: Phaser.Scene, content: ContentIndex): void {
  const size = { width: 128, height: 128 };
  for (const id of new Set([...Object.keys(content.skills), ...Object.keys(content.items)])) {
    const key = iconTextureKey(id);
    if (!scene.textures.exists(key)) scene.load.svg(key, svgDataUrl(iconSvg(id)), size);
  }
  for (const id of CARD_GLYPHS) {
    const key = glyphTextureKey(id);
    if (!scene.textures.exists(key)) scene.load.svg(key, svgDataUrl(glyphSvg(id)), size);
  }
}

/** An icon of at most `size` × `size` game px centred on (x, y); null if its texture is missing. */
export function iconImage(
  scene: Phaser.Scene,
  icon: CardIcon,
  x: number,
  y: number,
  size: number,
): Phaser.GameObjects.Image | null {
  const key =
    icon.kind === "unit" ? unitTextureKey(icon.id) : icon.kind === "icon" ? iconTextureKey(icon.id) : glyphTextureKey(icon.id);
  if (!scene.textures.exists(key)) return null;
  const frame = icon.kind === "unit" ? portraitFrame(scene, key) : undefined;
  const img = scene.add.image(x, y, key, frame);
  img.setScale(size / Math.max(img.width, img.height));
  return img;
}

export interface CardPickOptions {
  mt: number;
  touch: boolean;
  content: ContentIndex;
  /** Card levels before the pick (the profile's `cards`). */
  levels: Readonly<Record<string, number>>;
  ownedUnits: readonly string[];
  offer: readonly string[];
  /** The completed mission's text, or null. */
  mission: string | null;
  /** False when the pick was refused: the cards stay tappable (no soft lock). */
  onPick: (cardId: string) => boolean;
}

const CARD_W = 300;
const CARD_H = 404;
const CARD_GAP = 28;
const CARD_TOP = 172;
const ICON_BOX = 104;

/**
 * The mid-battle card offer (spec 5.10, mockup hud-v3, MASTER §6 "Thẻ nâng cấp"): an ink
 * veil over the frozen battle, a title naming the mission, and up to three paper cards,
 * each with its icon, name, level pips (owned `nghe`, the coming level `son`), the step
 * "Cấp a → b/max", the card's total now → after the pick and the max-level bonus. A card whose pick reaches
 * the max level is drawn on `nghe`. The whole card is the button; 1 / 2 / 3 pick on desktop.
 */
export class CardPick {
  private readonly root: Phaser.GameObjects.Container;
  private picked = false;

  constructor(scene: Phaser.Scene, opts: CardPickOptions) {
    const s = scene;
    const veil = s.add.graphics();
    veil.fillStyle(color.ink, 0.72);
    veil.fillRect(0, 0, GAME_W, GAME_H);
    const blocker = s.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setInteractive();
    const title = s.add
      .text(
        GAME_W / 2,
        92,
        opts.mission ? tf("ui.card.pickTitle", { mission: opts.mission }) : t("ui.card.pickTitlePlain"),
        { ...textStyleFor(s, "display", 36, css.ngheHi), align: "center", wordWrap: { width: GAME_W - 120 } },
      )
      .setOrigin(0.5);
    const hint = s.add
      .text(GAME_W / 2, 140, t("ui.card.pickHint"), textStyleFor(s, "body", 18, css.paper, "500"))
      .setOrigin(0.5);
    this.root = s.add.container(0, 0, [veil, blocker, title, hint]);

    const n = opts.offer.length;
    const total = n * CARD_W + (n - 1) * CARD_GAP;
    opts.offer.forEach((id, i) => {
      const x = (GAME_W - total) / 2 + i * (CARD_W + CARD_GAP);
      this.root.add(this.card(s, opts, id, i, x, CARD_TOP));
    });
    if (!opts.touch) {
      this.root.add(
        s.add.text(GAME_W / 2, CARD_TOP + CARD_H + 30, t("ui.card.keysHint"), { ...textStyleFor(s, "body", 16, css.ngheHi, "700"), backgroundColor: css.ink, padding: { x: 12, y: 4 } }).setOrigin(0.5),
      );
    }
    this.root.setDepth(1100);
    // a short fade-in shows why the cards are not pickable for an instant (grace period)
    if (!prefersReducedMotion()) {
      this.root.setAlpha(0);
      s.tweens.add({ targets: this.root, alpha: 1, duration: 220 });
    }
  }

  private card(
    s: Phaser.Scene,
    opts: CardPickOptions,
    id: string,
    index: number,
    x: number,
    y: number,
  ): Phaser.GameObjects.Container {
    const level = opts.levels[id] ?? 0;
    const d = describeCard(opts.content, id, level);
    const c = s.add.container(x, y);
    const w = CARD_W;
    const h = CARD_H;
    const pad = 16;
    const inner = w - 2 * pad;
    // on a phone the text is raised to the 12 CSS px floor: a smaller icon box makes room
    const compact = compactLayout(s);
    const iconBox = compact ? 72 : ICON_BOX;

    const plate = s.add.graphics();
    plate.fillStyle(color.ink, 1);
    plate.fillRoundedRect(0, 5, w, h, radius.panel);
    plate.fillStyle(d.reachesMax ? color.nghe : color.paper, 1);
    plate.fillRoundedRect(0, 0, w, h, radius.panel);
    plate.lineStyle(stroke.main, color.ink, 1);
    plate.strokeRoundedRect(0, 0, w, h, radius.panel);
    // icon box
    plate.fillStyle(d.reachesMax ? color.ngheHi : color.da, 1);
    plate.fillRoundedRect(pad, pad, inner, iconBox, radius.cell);
    plate.lineStyle(stroke.small, color.ink, 1);
    plate.strokeRoundedRect(pad, pad, inner, iconBox, radius.cell);
    c.add(plate);

    const icon = iconImage(s, cardIcon(opts.content, id, opts.ownedUnits), w / 2, pad + iconBox / 2, iconBox - 14);
    if (icon) c.add(icon);

    let cy = pad + iconBox + 12;
    const name = s.add
      .text(w / 2, cy, d.name, { ...textStyleFor(s, "display", 24, css.ink), align: "center", wordWrap: { width: inner } })
      .setOrigin(0.5, 0);
    c.add(clampText(name, inner, 2));
    cy += name.height + 8;

    // level pips
    const pips = s.add.graphics();
    const pipGap = 4;
    const pipW = (inner - (d.maxLevel - 1) * pipGap) / d.maxLevel;
    for (let i = 0; i < d.maxLevel; i++) {
      const fill = i < d.from ? color.nghe : i < d.to ? color.son : color.paper;
      const px = pad + i * (pipW + pipGap);
      pips.fillStyle(fill, 1);
      pips.fillRoundedRect(px, cy, pipW, 12, 4);
      pips.lineStyle(stroke.small, color.ink, 1);
      pips.strokeRoundedRect(px, cy, pipW, 12, 4);
    }
    c.add(pips);
    cy += 22;

    const lv = s.add
      .text(w / 2, cy, tf("ui.card.level", { from: d.from, to: d.to, max: d.maxLevel }), textStyleFor(s, "display", 22, css.ink, undefined, NUMBER_CSS_MIN))
      .setOrigin(0.5, 0);
    c.add(lv);
    cy += lv.height + 4;

    // the card's total now → after this pick (cards-wave); the step size is implicit in it
    // no-break spaces keep "+27% → +30%" on one line when the effect name wraps
    const value = s.add
      .text(w / 2, cy, d.value.replace(/ → /g, " → "), { ...textStyleFor(s, "body", 17, css.ink, "700"), align: "center", wordWrap: { width: inner } })
      .setOrigin(0.5, 0);
    c.add(clampText(value, inner, compact ? 2 : 3));

    // the max bonus sits above the choose strip, under a dashed rule
    const stripH = 44;
    const maxText = s.add
      .text(w / 2, 0, tf(d.reachesMax ? "ui.card.maxReached" : "ui.card.max", { bonus: d.maxBonus }), {
        ...textStyleFor(s, "body", 15, css.sonLo, "700"),
        align: "center",
        wordWrap: { width: inner },
      })
      .setOrigin(0.5, 1);
    clampText(maxText, inner, compact ? 2 : 3);
    maxText.setY(h - stripH - 14);
    const rule = s.add.graphics();
    const ruleY = maxText.y - maxText.height - 8;
    rule.lineStyle(stroke.small, color.ink, 0.35);
    for (let dx = pad; dx < w - pad; dx += 14) rule.lineBetween(dx, ruleY, Math.min(dx + 8, w - pad), ruleY);
    c.add([rule, maxText]);

    const strip = s.add.graphics();
    strip.fillStyle(color.son, 1);
    strip.fillRoundedRect(pad, h - stripH - 10, inner, stripH, radius.cell);
    strip.lineStyle(stroke.small, color.ink, 1);
    strip.strokeRoundedRect(pad, h - stripH - 10, inner, stripH, radius.cell);
    const choose = s.add.text(w / 2, h - 10 - stripH / 2, t("ui.card.choose"), textStyleFor(s, "display", 24, css.paper)).setOrigin(0.5);
    c.add([strip, choose]);

    if (!opts.touch) c.add(keyBadge(s, w - 8, 8, String(index + 1)));

    const hit = s.add.zone(w / 2, h / 2, Math.max(w, opts.mt), Math.max(h, opts.mt)).setInteractive({ useHandCursor: true });
    hit.on("pointerover", () => c.setY(y - 6));
    hit.on("pointerout", () => c.setY(y));
    hit.on("pointerup", () => {
      if (this.picked) return; // a second tap before the overlay closes
      this.picked = true;
      if (!opts.onPick(id)) this.picked = false;
    });
    c.add(hit);
    return c;
  }

  destroy(): void {
    this.root.destroy();
  }
}
