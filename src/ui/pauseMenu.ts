import Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import { t } from "../i18n";
import { GAME_H, GAME_W } from "../platform/device";
import { paperPlate, textStyle } from "./hud/draw";
import { drawButton, drawHint } from "./launcher";

const { color, css } = TOKENS;

export interface PauseMenuOptions {
  mt: number;
  touch: boolean;
  onResume: () => void;
  onReplay: () => void;
  onHome: () => void;
}

/**
 * The pause menu: an ink veil that swallows every tap and a centred paper panel with
 * "Tạm dừng" over three stacked buttons — Tiếp tục (son, the default), Chơi lại, Về — and
 * the "Esc / P" hint on desktop.
 */
export class PauseMenu {
  private readonly root: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, opts: PauseMenuOptions) {
    const s = scene;
    const veil = s.add.graphics();
    veil.fillStyle(color.ink, 0.45);
    veil.fillRect(0, 0, GAME_W, GAME_H);
    const blocker = s.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setInteractive();
    const w = 440;
    const btnH = Math.max(64, opts.mt);
    const gap = 14;
    const h = 112 + 3 * btnH + 2 * gap + (opts.touch ? 28 : 56);
    const x = (GAME_W - w) / 2;
    const y = (GAME_H - h) / 2;
    const plate = s.add.graphics();
    paperPlate(plate, x, y, w, h);
    const title = s.add.text(GAME_W / 2, y + 56, t("ui.hud.paused"), textStyle("display", 48, css.ink)).setOrigin(0.5);
    this.root = s.add.container(0, 0, [veil, blocker, plate, title]);
    const buttons: { label: string; onClick: () => void; selected?: boolean }[] = [
      { label: t("ui.hud.resume"), onClick: opts.onResume, selected: true },
      { label: t("ui.pause.replay"), onClick: opts.onReplay },
      { label: t("ui.pause.home"), onClick: opts.onHome },
    ];
    buttons.forEach((b, i) => {
      drawButton(s, this.root, {
        x: GAME_W / 2,
        y: y + 112 + btnH / 2 + i * (btnH + gap),
        w: 300,
        h: btnH,
        minTouch: opts.mt,
        label: b.label,
        selected: b.selected,
        fontSize: 28,
        onClick: b.onClick,
      });
    });
    if (!opts.touch) this.root.add(drawHint(s, GAME_W / 2, y + h - 26, t("ui.hud.pauseHint")));
    this.root.setDepth(1000);
  }

  destroy(): void {
    this.root.destroy();
  }
}
