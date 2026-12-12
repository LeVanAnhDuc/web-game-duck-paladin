import Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { t } from "../../i18n";
import { GAME_H, GAME_W } from "../../platform/device";
import { drawButton, drawHint } from "../launcher";
import { paperPlate, textStyle } from "./draw";

const { color, css } = TOKENS;

export interface PausePanelOptions {
  mt: number;
  touch: boolean;
  onResume: () => void;
}

/**
 * The pause cover: an ink veil that swallows every tap, and a centred paper panel with
 * "Tạm dừng" and a "Tiếp tục" button. Task 7 grows this into the full pause menu.
 */
export class PausePanel {
  private readonly root: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, opts: PausePanelOptions) {
    const s = scene;
    const veil = s.add.graphics();
    veil.fillStyle(color.ink, 0.45);
    veil.fillRect(0, 0, GAME_W, GAME_H);
    const blocker = s.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setInteractive();
    const w = 440;
    const btnH = Math.max(72, opts.mt);
    const h = 120 + btnH + (opts.touch ? 24 : 56);
    const x = (GAME_W - w) / 2;
    const y = (GAME_H - h) / 2;
    const plate = s.add.graphics();
    paperPlate(plate, x, y, w, h);
    const title = s.add.text(GAME_W / 2, y + 56, t("ui.hud.paused"), textStyle("display", 48, css.ink)).setOrigin(0.5);
    this.root = s.add.container(0, 0, [veil, blocker, plate, title]);
    drawButton(s, this.root, {
      x: GAME_W / 2,
      y: y + 112 + btnH / 2,
      w: 260,
      h: btnH,
      minTouch: opts.mt,
      label: t("ui.hud.resume"),
      selected: true,
      fontSize: 30,
      onClick: opts.onResume,
    });
    if (!opts.touch) this.root.add(drawHint(s, GAME_W / 2, y + h - 26, t("ui.hud.pauseHint")));
    this.root.setDepth(1000);
  }

  destroy(): void {
    this.root.destroy();
  }
}
