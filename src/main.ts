import "@fontsource/baloo-2/latin-800.css";
import "@fontsource/baloo-2/vietnamese-800.css";
import "@fontsource/be-vietnam-pro/latin-500.css";
import "@fontsource/be-vietnam-pro/latin-700.css";
import "@fontsource/be-vietnam-pro/vietnamese-500.css";
import "@fontsource/be-vietnam-pro/vietnamese-700.css";
import Phaser from "phaser";
import { TOKENS } from "./art/tokens";
import { installDevHooks } from "./platform/devHooks";
import { GAME_H, GAME_W } from "./platform/device";
import { BattleHudScene } from "./scenes/BattleHudScene";
import { BattleScene } from "./scenes/BattleScene";
import { BootScene } from "./scenes/BootScene";
import { HubScene } from "./scenes/HubScene";
import { LauncherScene } from "./scenes/LauncherScene";
import { installRotateOverlay } from "./ui/rotateOverlay";

document.body.style.margin = "0";
document.body.style.background = TOKENS.css.paper;

/** DEV only: `/?riglab` opens a gallery of the skeletal rigs (joint and clip tuning) instead of the game. */
const rigLab = import.meta.env.DEV && new URLSearchParams(location.search).has("riglab");

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: GAME_W,
  height: GAME_H,
  backgroundColor: TOKENS.css.paper,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // mouse + 3 touches: hold ◀/▶ with one finger while tapping cells and skills with others
  input: { activePointers: 3 },
  scene: rigLab ? [] : [BootScene, LauncherScene, HubScene, BattleScene, BattleHudScene],
});

installRotateOverlay();

if (import.meta.env.DEV) {
  installDevHooks(game);
  if (rigLab) void import("./scenes/dev/RigLabScene").then((m) => game.scene.add("RigLab", m.RigLabScene, true));
}
