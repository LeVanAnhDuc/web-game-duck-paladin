import Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import { t } from "../i18n";
import { GAME_H, GAME_W } from "../platform/device";

/** Skeleton: title only. The real launcher arrives in a later task. */
export class LauncherScene extends Phaser.Scene {
  constructor() {
    super("Launcher");
  }

  create(): void {
    this.add
      .text(GAME_W / 2, GAME_H / 2, t("game.title"), {
        fontFamily: TOKENS.font.display,
        fontStyle: "800",
        fontSize: 96,
        color: TOKENS.css.ink,
      })
      .setOrigin(0.5);
  }
}
