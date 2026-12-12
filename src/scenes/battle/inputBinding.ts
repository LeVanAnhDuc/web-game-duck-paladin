import Phaser from "phaser";
import type { InputMapper } from "./input";

const CAPTURED = [
  Phaser.Input.Keyboard.KeyCodes.SPACE,
  Phaser.Input.Keyboard.KeyCodes.LEFT,
  Phaser.Input.Keyboard.KeyCodes.RIGHT,
];

/**
 * Thin Phaser binding: feeds the scene's keyboard into the mapper, stops Space and the
 * arrows from scrolling the page, and releases everything held when the window loses
 * focus. Returns the unbind function (removes the listeners and the key captures).
 * Pointer input is bound by the HUD controls themselves.
 */
export function bindKeyboard(scene: Phaser.Scene, mapper: InputMapper): () => void {
  const kb = scene.input.keyboard;
  const down = (e: KeyboardEvent): void => mapper.keyDown(e.code);
  const up = (e: KeyboardEvent): void => mapper.keyUp(e.code);
  const blur = (): void => mapper.reset();
  const hidden = (): void => {
    if (document.hidden) mapper.reset();
  };
  kb?.on("keydown", down);
  kb?.on("keyup", up);
  kb?.addCapture(CAPTURED);
  window.addEventListener("blur", blur);
  document.addEventListener("visibilitychange", hidden);
  return () => {
    kb?.off("keydown", down);
    kb?.off("keyup", up);
    kb?.removeCapture(CAPTURED);
    window.removeEventListener("blur", blur);
    document.removeEventListener("visibilitychange", hidden);
  };
}
