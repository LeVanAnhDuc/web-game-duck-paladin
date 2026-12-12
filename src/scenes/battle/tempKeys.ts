import type Phaser from "phaser";
import type { Command } from "../../core/battle/state";

/**
 * TEMPORARY keyboard mapping so a battle can be played before the HUD exists. Task 6
 * replaces this file with the full input mapper (touch + keyboard). Keys follow the
 * global constraints: A/D or arrows move (release = move 0), 1-9,0 summon roster slot
 * 0-9, J/K/L cast skill slots 0-2, Space casts the signature, Esc/P toggles pause.
 */
export interface TempKeys {
  /** Commands for this frame. A `move` is sent every frame so a dropped one self-heals. */
  commands(): Command[];
  destroy(): void;
}

const SUMMON: Record<string, number> = {
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4,
  Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9,
};
const CAST: Record<string, 0 | 1 | 2 | "sig"> = { KeyJ: 0, KeyK: 1, KeyL: 2, Space: "sig" };
const LEFT = new Set(["KeyA", "ArrowLeft"]);
const RIGHT = new Set(["KeyD", "ArrowRight"]);

export function createTempKeys(scene: Phaser.Scene, onTogglePause: () => void): TempKeys {
  const held = new Set<string>();
  const queued: Command[] = [];
  const kb = scene.input.keyboard;

  const down = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    held.add(e.code);
    const slot = SUMMON[e.code];
    if (slot !== undefined) queued.push({ type: "summon", rosterIndex: slot });
    const cast = CAST[e.code];
    if (cast !== undefined) queued.push({ type: "cast", slot: cast });
    if (e.code === "Escape" || e.code === "KeyP") onTogglePause();
  };
  const up = (e: KeyboardEvent): void => {
    held.delete(e.code);
  };
  const blur = (): void => held.clear();

  kb?.on("keydown", down);
  kb?.on("keyup", up);
  kb?.addCapture("SPACE,LEFT,RIGHT");
  window.addEventListener("blur", blur);

  const any = (keys: Set<string>): boolean => [...keys].some((k) => held.has(k));
  return {
    commands() {
      const dir = (any(RIGHT) ? 1 : 0) - (any(LEFT) ? 1 : 0);
      const out: Command[] = [...queued, { type: "move", dir: dir as -1 | 0 | 1 }];
      queued.length = 0;
      return out;
    },
    destroy() {
      kb?.off("keydown", down);
      kb?.off("keyup", up);
      window.removeEventListener("blur", blur);
    },
  };
}
