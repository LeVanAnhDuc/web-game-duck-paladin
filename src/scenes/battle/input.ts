import type { Command } from "../../core/battle/state";
import type { SkillSlot } from "../../core/battle/skills";

/** What an on-screen control does when a pointer goes down on it. */
export type PointerTarget =
  | { type: "moveLeft" }
  | { type: "moveRight" }
  | { type: "summon"; rosterIndex: number }
  | { type: "cast"; slot: SkillSlot }
  | { type: "pause" };

export type PointerAction = { type: "down"; target: PointerTarget } | { type: "up" };

export interface InputMapperOptions {
  /** Esc / P / the pause button. Pause is a UI action, not a battle command. */
  onTogglePause?: () => void;
  /**
   * True while an overlay (card pick, result panel) owns the input: keys and pointer
   * presses then produce no battle command, and keys go to `onBlockedKey` instead.
   */
  blocked?: () => boolean;
  onBlockedKey?: (code: string) => void;
}

/** Keyboard codes (KeyboardEvent.code) → roster index, per spec 5.13. */
const SUMMON_KEYS: Record<string, number> = {
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4,
  Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9,
};
const CAST_KEYS: Record<string, SkillSlot> = { KeyJ: 0, KeyK: 1, KeyL: 2, Space: "sig" };
const MOVE_KEYS: Record<string, -1 | 1> = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 };
const PAUSE_KEYS = new Set(["Escape", "KeyP"]);

/**
 * Pure input state: turns key and pointer events into battle commands.
 *
 * Direction is kept per source — each movement key and each pointer is its own source —
 * and the newest source still held decides the direction; when none is held the hero
 * stops. So a finger on ◀ keeps walking while another finger taps a unit cell, and
 * releasing A while D is still down keeps walking right. Summon and cast are one-shot:
 * one command per press (key auto-repeat is ignored while the key is held).
 */
export class InputMapper {
  private readonly heldKeys = new Set<string>();
  /** Held direction sources in press order; the last one wins. */
  private sources: { id: string; dir: -1 | 1 }[] = [];
  private readonly queue: Command[] = [];
  private readonly onTogglePause?: () => void;
  private readonly blocked: () => boolean;
  private readonly onBlockedKey?: (code: string) => void;

  constructor(opts: InputMapperOptions = {}) {
    this.onTogglePause = opts.onTogglePause;
    this.blocked = opts.blocked ?? (() => false);
    this.onBlockedKey = opts.onBlockedKey;
  }

  keyDown(code: string): void {
    if (this.heldKeys.has(code)) return; // auto-repeat
    this.heldKeys.add(code);
    if (this.blocked()) {
      if (PAUSE_KEYS.has(code)) this.onTogglePause?.();
      else this.onBlockedKey?.(code);
      return;
    }
    const dir = MOVE_KEYS[code];
    if (dir !== undefined) {
      this.hold(`key:${code}`, dir);
      return;
    }
    const roster = SUMMON_KEYS[code];
    if (roster !== undefined) {
      this.queue.push({ type: "summon", rosterIndex: roster });
      return;
    }
    const slot = CAST_KEYS[code];
    if (slot !== undefined) {
      this.queue.push({ type: "cast", slot });
      return;
    }
    if (PAUSE_KEYS.has(code)) this.onTogglePause?.();
  }

  keyUp(code: string): void {
    this.heldKeys.delete(code);
    this.release(`key:${code}`);
  }

  pointer(id: number, action: PointerAction): void {
    const source = `ptr:${id}`;
    if (action.type === "up") {
      this.release(source);
      return;
    }
    const t = action.target;
    if (this.blocked() && t.type !== "pause") return;
    switch (t.type) {
      case "moveLeft":
        this.hold(source, -1);
        return;
      case "moveRight":
        this.hold(source, 1);
        return;
      case "summon":
        this.queue.push({ type: "summon", rosterIndex: t.rosterIndex });
        return;
      case "cast":
        this.queue.push({ type: "cast", slot: t.slot });
        return;
      case "pause":
        this.onTogglePause?.();
        return;
    }
  }

  /** Window blur / focus lost: nothing is held any more. */
  reset(): void {
    this.heldKeys.clear();
    this.sources = [];
  }

  /** The direction the held sources ask for right now. */
  get dir(): -1 | 0 | 1 {
    return this.sources.at(-1)?.dir ?? 0;
  }

  /**
   * This frame's commands: the queued one-shots, then a `move` with the current direction.
   * The move is sent every frame so a command dropped by a paused tick heals itself.
   */
  drain(): Command[] {
    const out: Command[] = [...this.queue, { type: "move", dir: this.dir }];
    this.queue.length = 0;
    return out;
  }

  private hold(id: string, dir: -1 | 1): void {
    this.sources = this.sources.filter((s) => s.id !== id);
    this.sources.push({ id, dir });
  }

  private release(id: string): void {
    this.sources = this.sources.filter((s) => s.id !== id);
  }
}
