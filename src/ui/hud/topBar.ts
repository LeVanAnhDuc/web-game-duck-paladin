import Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { GAME_W } from "../../platform/device";
import { t } from "../../i18n";
import { Bar, fontPx, keyBadge, NUMBER_CSS_MIN, paperPlate, textStyle, textStyleFor } from "./draw";
import type { HudModel } from "./hudModel";
import { roundPlate } from "../uiArt";

const { color, css, stroke } = TOKENS;

const MARGIN = 12;
const FRAME_Y = 10;
const FRAME_H = 50;
const BAR_H = 14;

export interface TopBarOptions {
  mt: number;
  touch: boolean;
  onPause: (pointerId: number) => void;
}

/** Where the minimap and the labels under the top bar may go. */
export interface TopBarLayout {
  /** First y below the top bar frame. */
  bottom: number;
  /** Right edge of the pause button (the frame starts after it). */
  pauseRight: number;
  /** Bottom of the pause button, which can be taller than the frame on phones. */
  pauseBottom: number;
}

/**
 * Top bar (spec 5.13): pause · our base hp · "Round r/n" · enemy base hp · enemy energy,
 * then the terrain label (left, under the minimap row) and the mission (right).
 */
export class TopBar {
  readonly layout: TopBarLayout;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly playerHp: Bar;
  private readonly enemyHp: Bar;
  private readonly enemyEnergy: Bar;
  private readonly round: Phaser.GameObjects.Text;
  private readonly terrain: Phaser.GameObjects.Text;
  private readonly terrainPlate: Phaser.GameObjects.Graphics;
  private readonly missionTitle: Phaser.GameObjects.Text;
  private readonly missionText: Phaser.GameObjects.Text;
  private readonly missionProgress: Phaser.GameObjects.Text;
  private readonly missionPlate: Phaser.GameObjects.Graphics;
  private lastTerrain = "";
  private lastMission = "";

  constructor(
    private readonly scene: Phaser.Scene,
    opts: TopBarOptions,
  ) {
    const s = scene;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.objects.push(o);
      return o;
    };

    // pause button
    const p = Math.max(52, opts.mt);
    const px = MARGIN + p / 2;
    const py = FRAME_Y + p / 2;
    const g = s.add.graphics();
    // the painted round button (FR-55), else a son tile; the paper bars go on top either way
    if (!roundPlate(g, 0, 0, p)) {
      g.fillStyle(color.ink, 1);
      g.fillRoundedRect(-p / 2, -p / 2 + 3, p, p, 14);
      g.fillStyle(color.son, 1);
      g.fillRoundedRect(-p / 2, -p / 2, p, p, 14);
      g.fillStyle(color.sonHi, 1);
      g.fillRoundedRect(-p / 2, -p / 2, p, p * 0.5, { tl: 14, tr: 14, bl: 0, br: 0 });
      g.lineStyle(stroke.main, color.ink, 1);
      g.strokeRoundedRect(-p / 2, -p / 2, p, p, 14);
    }
    const bw = Math.max(6, p * 0.12);
    const bh = p * 0.42;
    g.fillStyle(color.paper, 1);
    g.lineStyle(stroke.small, color.ink, 1);
    for (const dx of [-bw * 0.9, bw * 0.9]) {
      g.fillRoundedRect(dx - bw / 2, -bh / 2, bw, bh, 2);
      g.strokeRoundedRect(dx - bw / 2, -bh / 2, bw, bh, 2);
    }
    const pauseParts: Phaser.GameObjects.GameObject[] = [g];
    if (!opts.touch) pauseParts.push(keyBadge(s, p / 2 + 4, -p / 2 - 4, "Esc"));
    const pause = add(s.add.container(px, py, pauseParts));
    const zone = s.add.zone(0, 0, p, p).setInteractive({ useHandCursor: true });
    pause.add(zone);
    zone.on("pointerdown", (ptr: Phaser.Input.Pointer) => opts.onPause(ptr.id));

    // the paper frame with the bars
    const fx = MARGIN + p + MARGIN;
    const fw = GAME_W - MARGIN - fx;
    // the labels sit at the 12 CSS px floor: on a phone the frame grows to hold them
    const labelFs = fontPx(s, 13);
    const frameH = Math.max(FRAME_H, labelFs + BAR_H + 22);
    const frame = add(s.add.graphics());
    paperPlate(frame, fx, FRAME_Y, fw, frameH, 14);

    const labelY = FRAME_Y + Math.max(14, 5 + labelFs / 2);
    const barY = Math.max(FRAME_Y + 26, labelY + labelFs / 2 + 5);
    const label = (x: number, key: string, originX = 0): void => {
      add(s.add.text(x, labelY, t(key), textStyle("body", labelFs, css.ink)).setOrigin(originX, 0.5));
    };
    const inner0 = fx + 16;
    const inner1 = fx + fw - 16;
    const mid = fx + fw / 2;
    const hpW = Math.min(300, (fw - 360) / 2 - 150);
    label(inner0, "ui.hud.playerBase");
    this.playerHp = new Bar(s, inner0, barY, hpW, BAR_H, color.son, color.paperDot);
    add(this.playerHp.g);

    this.round = add(s.add.text(mid, FRAME_Y + frameH / 2, "", textStyle("display", 28, css.ink)).setOrigin(0.5));

    const energyW = Math.min(170, hpW * 0.6);
    const energyX = inner1 - energyW;
    const enemyX = energyX - 24 - hpW;
    label(enemyX, "ui.hud.enemyBase");
    this.enemyHp = new Bar(s, enemyX, barY, hpW, BAR_H, color.dich, color.paperDot);
    add(this.enemyHp.g);
    label(energyX, "ui.hud.enemyEnergy");
    this.enemyEnergy = new Bar(s, energyX, barY, energyW, BAR_H, color.dichHi, color.paperDot);
    add(this.enemyEnergy.g);

    const bottom = FRAME_Y + frameH + 6;
    this.layout = { bottom, pauseRight: MARGIN + p, pauseBottom: FRAME_Y + p };

    // terrain label (left) and mission (right), on the row under the minimap
    const rowY = bottom + 44;
    this.terrainPlate = add(s.add.graphics());
    this.terrain = add(
      s.add.text(MARGIN + 12, rowY + 14, "", textStyleFor(s, "body", 14, css.ink)).setOrigin(0, 0.5),
    );
    this.missionPlate = add(s.add.graphics());
    const titleFs = fontPx(s, 12);
    const textFs = fontPx(s, 15);
    const titleY = rowY + 4 + titleFs / 2;
    const textY = titleY + titleFs / 2 + 4 + textFs / 2;
    this.missionTitle = add(
      s.add.text(GAME_W - MARGIN - 12, titleY, t("ui.hud.mission"), textStyle("body", titleFs, css.goLo, "700")).setOrigin(1, 0.5),
    );
    this.missionText = add(s.add.text(0, textY, "", textStyle("body", textFs, css.ink)).setOrigin(1, 0.5));
    this.missionProgress = add(
      s.add.text(GAME_W - MARGIN - 12, textY, "", textStyleFor(s, "display", 18, css.son, undefined, NUMBER_CSS_MIN)).setOrigin(1, 0.5),
    );
  }

  update(m: HudModel): void {
    this.playerHp.set(m.baseHp.player);
    this.enemyHp.set(m.baseHp.enemy);
    this.enemyEnergy.set(m.enemyEnergy);
    if (this.round.text !== m.round) this.round.setText(m.round);

    const terrain = m.terrainBuff ? `${m.terrain} · ${m.terrainBuff}` : m.terrain;
    if (terrain !== this.lastTerrain) {
      this.lastTerrain = terrain;
      this.terrain.setText(terrain);
      this.terrainPlate.clear();
      const th = Math.max(28, this.terrain.height + 6);
      paperPlate(this.terrainPlate, MARGIN, this.terrain.y - th / 2, this.terrain.width + 24, th, 14);
      if (m.terrainBuff) {
        // a nghe stripe marks the buff (gold = value, MASTER §2)
        this.terrainPlate.fillStyle(color.nghe, 1);
        this.terrainPlate.fillRect(MARGIN + 4, this.terrain.y - 9, 4, 18);
      }
    }

    const mission = m.mission ? `${m.mission.text}|${m.mission.progress}` : "";
    if (mission !== this.lastMission) {
      this.lastMission = mission;
      const visible = m.mission !== null;
      for (const o of [this.missionPlate, this.missionTitle, this.missionText, this.missionProgress]) {
        o.setVisible(visible);
      }
      if (m.mission) {
        this.missionProgress.setText(m.mission.progress);
        this.missionProgress.setColor(m.mission.done ? css.lucLo : css.son);
        this.missionText.setText(m.mission.text);
        this.missionText.setX(this.missionProgress.x - this.missionProgress.width - 10);
        const w = Math.max(this.missionText.width + this.missionProgress.width + 34, this.missionTitle.width + 24);
        this.missionPlate.clear();
        const top = this.missionTitle.y - this.missionTitle.height / 2 - 4;
        const bottom = this.missionText.y + this.missionText.height / 2 + 4;
        paperPlate(this.missionPlate, GAME_W - MARGIN - w, top, w, Math.max(46, bottom - top), 12);
      }
    }
  }

  destroy(): void {
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
  }
}
