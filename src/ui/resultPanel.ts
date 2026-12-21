import Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import type { GearInstance } from "../core/profile";
import type { ContentIndex } from "../core/types";
import { t, tf } from "../i18n";
import { GAME_H, GAME_W } from "../platform/device";
import { iconImage } from "./cardPick";
import { cardIcon } from "./cardText";
import { dropKindLabel, dropName } from "./dropText";
import { clampText, paperPlate, textStyleFor } from "./hud/draw";
import { drawButton } from "./launcher";

const { color, css, stroke } = TOKENS;

const BANNER_IN_MS = 380;
const BANNER_HOLD_MS = 900;
const BANNER_HOLD_REDUCED_MS = 700;

/**
 * The short "Thắng!" / "Thua" banner across the frozen battle. Pops in (a plain show
 * under reduced motion), holds, then calls `onDone` and removes itself.
 */
export function showEndBanner(
  scene: Phaser.Scene,
  won: boolean,
  reduced: boolean,
  onDone: () => void,
): Phaser.GameObjects.Container {
  const s = scene;
  const band = s.add.graphics();
  const bh = 150;
  band.fillStyle(color.ink, 0.82);
  band.fillRect(-GAME_W / 2, -bh / 2, GAME_W, bh);
  band.fillStyle(won ? color.nghe : color.son, 1);
  band.fillRect(-GAME_W / 2, -bh / 2, GAME_W, 6);
  band.fillRect(-GAME_W / 2, bh / 2 - 6, GAME_W, 6);
  const label = s.add
    .text(0, 0, t(won ? "ui.result.won" : "ui.result.lost"), {
      ...textStyleFor(s, "display", 96, won ? css.ngheHi : css.paper),
      stroke: css.ink,
      strokeThickness: 8,
    })
    .setOrigin(0.5);
  const root = s.add.container(GAME_W / 2, GAME_H / 2 - 40, [band, label]).setDepth(1200);
  const finish = (): void => {
    root.destroy();
    onDone();
  };
  if (reduced) {
    s.time.delayedCall(BANNER_HOLD_REDUCED_MS, finish);
    return root;
  }
  label.setScale(0.4);
  root.setAlpha(0);
  s.tweens.add({ targets: root, alpha: 1, duration: BANNER_IN_MS / 2 });
  s.tweens.add({
    targets: label,
    scale: 1,
    ease: "Back.easeOut",
    duration: BANNER_IN_MS,
    onComplete: () => {
      s.tweens.add({ targets: root, alpha: 0, delay: BANNER_HOLD_MS, duration: 200, onComplete: finish });
    },
  });
  return root;
}

export interface ResultPanelOptions {
  mt: number;
  touch: boolean;
  content: ContentIndex;
  won: boolean;
  /** Title under the result, e.g. "Màn 1-3 · Thường". */
  subtitle: string;
  /** Stage gold plus any card fallback gold. */
  gold: number;
  drop: GearInstance | null;
  /** The player owned no other copy of the drop before this battle (core/drops isNewDrop). */
  dropNew: boolean;
  /** A hero this win gifted by opening its chapter (core grantChapterGifts), else null. */
  gift?: { heroId: string; chapter: number } | null;
  /** Reduced motion: the drop plate shows without its pop. */
  reduced: boolean;
  /** Cards picked this battle with the level each reached. */
  cards: readonly { id: string; level: number }[];
  ownedUnits: readonly string[];
  /** True for the dev 'expected' preset: nothing was written to the save. */
  testProfile: boolean;
  hasNext: boolean;
  onReplay: () => void;
  onNext: () => void;
  onHome: () => void;
}

const PANEL_W = 640;
const ROW_ICON = 44;
/** Height of the drop plate. */
const DROP_H = 96;
/** Height of the "X joins, chapter N opens" line. */
const GIFT_H = 44;

/**
 * The battle result: Thắng / Thua, the gold earned, the gear drop (any stage can drop) with its icon, the cards
 * gained this battle, and Chơi lại / Màn tiếp (won and a next stage exists) / Về.
 */
export class ResultPanel {
  private readonly root: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, opts: ResultPanelOptions) {
    const s = scene;
    const veil = s.add.graphics();
    veil.fillStyle(color.ink, 0.6);
    veil.fillRect(0, 0, GAME_W, GAME_H);
    const blocker = s.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setInteractive();
    this.root = s.add.container(0, 0, [veil, blocker]);

    const btnH = Math.max(64, opts.mt);
    const cardRows = Math.max(1, Math.min(opts.cards.length, 3));
    const h = 150 + 56 + (opts.gift ? GIFT_H : 0) + (opts.drop ? DROP_H + 8 : 0) + 40 + cardRows * 50 + (opts.testProfile ? 30 : 0) + 24 + btnH + 28;
    const x = (GAME_W - PANEL_W) / 2;
    const y = Math.max(12, (GAME_H - h) / 2);
    const plate = s.add.graphics();
    paperPlate(plate, x, y, PANEL_W, h);
    // a coloured band behind the title: nghe for a win, son for a loss
    plate.fillStyle(opts.won ? color.nghe : color.son, 1);
    plate.fillRoundedRect(x + 12, y + 12, PANEL_W - 24, 96, { tl: 10, tr: 10, bl: 4, br: 4 });
    plate.lineStyle(stroke.small, color.ink, 1);
    plate.strokeRoundedRect(x + 12, y + 12, PANEL_W - 24, 96, { tl: 10, tr: 10, bl: 4, br: 4 });
    this.root.add(plate);
    this.root.add(
      s.add
        .text(GAME_W / 2, y + 60, t(opts.won ? "ui.result.won" : "ui.result.lost"), textStyleFor(s, "display", 64, opts.won ? css.ink : css.paper))
        .setOrigin(0.5),
    );
    this.root.add(s.add.text(GAME_W / 2, y + 128, opts.subtitle, textStyleFor(s, "body", 18, css.goLo, "700")).setOrigin(0.5));

    const left = x + 40;
    const right = x + PANEL_W - 40;
    let cy = y + 150;

    // gold
    const coin = iconImage(s, { kind: "glyph", id: "gold" }, left + ROW_ICON / 2, cy + 28, ROW_ICON);
    if (coin) this.root.add(coin);
    this.root.add(s.add.text(left + ROW_ICON + 14, cy + 28, t("ui.result.gold"), textStyleFor(s, "body", 22, css.ink, "700")).setOrigin(0, 0.5));
    this.root.add(s.add.text(right, cy + 28, `+${opts.gold}`, textStyleFor(s, "display", 32, css.ngheLo)).setOrigin(1, 0.5));
    cy += 56;

    if (opts.gift) {
      const line = s.add
        .text(GAME_W / 2, cy + GIFT_H / 2, tf("ui.result.gift", { hero: t(opts.gift.heroId), n: opts.gift.chapter }), {
          ...textStyleFor(s, "display", 24, css.paper),
          backgroundColor: css.son,
          padding: { x: 12, y: 2 },
        })
        .setOrigin(0.5);
      this.root.add(clampText(line, right - left, 1));
      cy += GIFT_H;
    }

    if (opts.drop) {
      this.drawDrop(s, opts.drop, opts.dropNew, left - 16, cy + 4, right - left + 32, opts.reduced);
      cy += DROP_H + 8;
    }

    const rule = s.add.graphics();
    rule.lineStyle(stroke.small, color.ink, 0.3);
    for (let dx = left; dx < right; dx += 14) rule.lineBetween(dx, cy + 4, Math.min(dx + 8, right), cy + 4);
    this.root.add(rule);
    this.root.add(s.add.text(left, cy + 24, t("ui.result.cards"), textStyleFor(s, "body", 18, css.goLo, "700")).setOrigin(0, 0.5));
    cy += 40;
    if (opts.cards.length === 0) {
      this.root.add(s.add.text(left, cy + 25, t("ui.result.noCards"), textStyleFor(s, "body", 18, css.ink, "500")).setOrigin(0, 0.5));
    } else {
      // three rows at most; more picks than that read as "+n"
      opts.cards.slice(0, 3).forEach((c, i) => {
        const ry = cy + 25 + i * 50;
        const img = iconImage(s, cardIcon(opts.content, c.id, opts.ownedUnits), left + ROW_ICON / 2, ry, ROW_ICON - 4);
        if (img) this.root.add(img);
        this.root.add(
          clampText(
            s.add
              .text(left + ROW_ICON + 14, ry, tf("ui.result.cardLevel", { name: t(c.id), level: c.level }), textStyleFor(s, "body", 20, css.ink, "700"))
              .setOrigin(0, 0.5),
            right - (left + ROW_ICON + 14),
            1,
          ),
        );
      });
      if (opts.cards.length > 3) {
        this.root.add(s.add.text(right, cy + 125, `+${opts.cards.length - 3}`, textStyleFor(s, "display", 22, css.goLo)).setOrigin(1, 0.5));
      }
    }
    cy += cardRows * 50;

    if (opts.testProfile) {
      this.root.add(clampText(s.add.text(GAME_W / 2, cy + 14, t("ui.result.testProfile"), textStyleFor(s, "body", 15, css.sonLo, "500")).setOrigin(0.5), right - left, 1));
      cy += 30;
    }

    const buttons: { label: string; onClick: () => void; selected: boolean }[] = [
      { label: t("ui.result.replay"), onClick: opts.onReplay, selected: !opts.won || !opts.hasNext },
      ...(opts.won && opts.hasNext ? [{ label: t("ui.result.next"), onClick: opts.onNext, selected: true }] : []),
      { label: t("ui.result.home"), onClick: opts.onHome, selected: false },
    ];
    const bw = 172;
    const gap = 16;
    const total = buttons.length * bw + (buttons.length - 1) * gap;
    const by = cy + 24 + btnH / 2;
    buttons.forEach((b, i) => {
      drawButton(s, this.root, {
        x: (GAME_W - total) / 2 + bw / 2 + i * (bw + gap),
        y: by,
        w: bw,
        h: btnH,
        minTouch: opts.mt,
        label: b.label,
        selected: b.selected,
        fontSize: 26,
        onClick: b.onClick,
      });
    });
    this.root.setDepth(1100);
  }

  /**
   * The gear drop (any stage can drop) as its own nghe-hi plate: the piece's icon in a paper cell, "Đồ rơi" with the
   * kind, the name with its plus large, and a son "Mới!" stamp when the player had none of it.
   * Pops in after the panel unless motion is reduced.
   */
  private drawDrop(s: Phaser.Scene, d: GearInstance, isNew: boolean, x: number, y: number, w: number, reduced: boolean): void {
    const box = s.add.container(0, 0);
    const g = s.add.graphics();
    g.fillStyle(color.ink, 1);
    g.fillRoundedRect(x, y + 3, w, DROP_H, 12);
    g.fillStyle(color.ngheHi, 1);
    g.fillRoundedRect(x, y, w, DROP_H, 12);
    g.lineStyle(stroke.main, color.ink, 1);
    g.strokeRoundedRect(x, y, w, DROP_H, 12);
    const cell = DROP_H - 20;
    g.fillStyle(color.paper, 1);
    g.fillRoundedRect(x + 10, y + 10, cell, cell, 8);
    g.lineStyle(stroke.main, color.ink, 1);
    g.strokeRoundedRect(x + 10, y + 10, cell, cell, 8);
    box.add(g);
    const img = iconImage(s, { kind: "icon", id: d.defId }, x + 10 + cell / 2, y + 10 + cell / 2, cell - 10);
    if (img) box.add(img);
    const tx = x + 10 + cell + 16;
    const textW = w - (tx - x) - (isNew ? 104 : 16);
    const label = s.add.text(tx, y + 14, `${t("ui.result.drop")} · ${dropKindLabel(d.kind)}`, textStyleFor(s, "body", 16, css.goLo, "700")).setOrigin(0, 0);
    box.add(clampText(label, textW, 1));
    const name = s.add.text(tx, y + DROP_H - 12, dropName(d), textStyleFor(s, "display", 34, css.chamLo)).setOrigin(0, 1);
    box.add(clampText(name, textW, 1));
    if (isNew) {
      const stamp = s.add
        .text(x + w - 16, y + DROP_H / 2, t("ui.drops.new"), { ...textStyleFor(s, "display", 24, css.paper), backgroundColor: css.son, padding: { x: 10, y: 2 } })
        .setOrigin(1, 0.5)
        .setAngle(-6);
      box.add(stamp);
    }
    this.root.add(box);
    if (reduced) return;
    // scale about the plate's centre: the container sits at the centre, its children offset back
    const cx = x + w / 2;
    const cy = y + DROP_H / 2;
    box.setPosition(cx, cy);
    for (const child of box.list as unknown as Phaser.GameObjects.Components.Transform[]) {
      child.x -= cx;
      child.y -= cy;
    }
    box.setScale(0.6).setAlpha(0);
    s.tweens.add({ targets: box, scale: 1, alpha: 1, ease: "Back.easeOut", duration: 320, delay: 180 });
  }

  destroy(): void {
    this.root.destroy();
  }
}
