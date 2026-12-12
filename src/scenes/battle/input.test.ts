import { describe, expect, it, vi } from "vitest";
import type { Command } from "../../core/battle/state";
import { InputMapper } from "./input";

const moves = (cmds: Command[]): number[] =>
  cmds.flatMap((c) => (c.type === "move" ? [c.dir] : []));
const lastMove = (cmds: Command[]): number | undefined => moves(cmds).at(-1);
const without = (cmds: Command[]): Command[] => cmds.filter((c) => c.type !== "move");

describe("InputMapper — multi-touch (Review Focus 2)", () => {
  it("holding ◀ with one finger and tapping a unit cell with another does both", () => {
    const m = new InputMapper();
    m.pointer(1, { type: "down", target: { type: "moveLeft" } });
    m.pointer(2, { type: "down", target: { type: "summon", rosterIndex: 3 } });
    m.pointer(2, { type: "up" });
    const cmds = m.drain();
    expect(lastMove(cmds)).toBe(-1);
    expect(without(cmds)).toEqual([{ type: "summon", rosterIndex: 3 }]);
  });

  it("releasing ◀ stops the hero", () => {
    const m = new InputMapper();
    m.pointer(1, { type: "down", target: { type: "moveLeft" } });
    m.drain();
    m.pointer(1, { type: "up" });
    expect(lastMove(m.drain())).toBe(0);
  });

  it("keeps the hero moving while ▶ is still held by another finger", () => {
    const m = new InputMapper();
    m.pointer(1, { type: "down", target: { type: "moveRight" } });
    m.pointer(2, { type: "down", target: { type: "moveRight" } });
    m.pointer(1, { type: "up" });
    expect(lastMove(m.drain())).toBe(1);
    m.pointer(2, { type: "up" });
    expect(lastMove(m.drain())).toBe(0);
  });

  it("ignores an up for a pointer it never saw", () => {
    const m = new InputMapper();
    m.keyDown("KeyD");
    m.pointer(7, { type: "up" });
    expect(m.drain()).toEqual([{ type: "move", dir: 1 }]);
  });
});

describe("InputMapper — keyboard", () => {
  it("hold A, press D, release A → moving right", () => {
    const m = new InputMapper();
    m.keyDown("KeyA");
    expect(lastMove(m.drain())).toBe(-1);
    m.keyDown("KeyD");
    expect(lastMove(m.drain())).toBe(1); // the latest source wins while both are held
    m.keyUp("KeyA");
    expect(lastMove(m.drain())).toBe(1);
    m.keyUp("KeyD");
    expect(lastMove(m.drain())).toBe(0);
  });

  it("A and ← are one source each: releasing one while the other holds keeps moving", () => {
    const m = new InputMapper();
    m.keyDown("KeyA");
    m.keyDown("ArrowLeft");
    m.keyUp("KeyA");
    expect(lastMove(m.drain())).toBe(-1);
  });

  it("a key and the on-screen button combine: releasing the key keeps the button's direction", () => {
    const m = new InputMapper();
    m.pointer(1, { type: "down", target: { type: "moveLeft" } });
    m.keyDown("KeyD");
    m.keyUp("KeyD");
    expect(lastMove(m.drain())).toBe(-1);
  });

  it("summons by 1..9,0 and casts by J K L Space, once per press", () => {
    const m = new InputMapper();
    m.keyDown("Digit1");
    m.keyDown("Digit1"); // auto-repeat while held
    m.keyDown("Digit0");
    m.keyDown("KeyJ");
    m.keyDown("KeyK");
    m.keyDown("KeyL");
    m.keyDown("Space");
    expect(without(m.drain())).toEqual([
      { type: "summon", rosterIndex: 0 },
      { type: "summon", rosterIndex: 9 },
      { type: "cast", slot: 0 },
      { type: "cast", slot: 1 },
      { type: "cast", slot: 2 },
      { type: "cast", slot: "sig" },
    ]);
    m.keyUp("Digit1");
    m.keyDown("Digit1");
    expect(without(m.drain())).toEqual([{ type: "summon", rosterIndex: 0 }]);
  });

  it("drain empties the one-shot queue but always reports the current move", () => {
    const m = new InputMapper();
    m.keyDown("Digit2");
    expect(m.drain()).toEqual([{ type: "summon", rosterIndex: 1 }, { type: "move", dir: 0 }]);
    expect(m.drain()).toEqual([{ type: "move", dir: 0 }]);
  });

  it("Esc and P toggle pause through the callback, not as battle commands", () => {
    const onPause = vi.fn();
    const m = new InputMapper({ onTogglePause: onPause });
    m.keyDown("Escape");
    m.keyUp("Escape");
    m.keyDown("KeyP");
    m.pointer(1, { type: "down", target: { type: "pause" } });
    expect(onPause).toHaveBeenCalledTimes(3);
    expect(without(m.drain())).toEqual([]);
  });

  it("ignores unmapped keys", () => {
    const m = new InputMapper();
    m.keyDown("KeyQ");
    expect(m.drain()).toEqual([{ type: "move", dir: 0 }]);
  });

  it("reset (window blur) releases every held source", () => {
    const m = new InputMapper();
    m.keyDown("KeyA");
    m.pointer(1, { type: "down", target: { type: "moveLeft" } });
    m.reset();
    expect(lastMove(m.drain())).toBe(0);
    m.keyDown("KeyA"); // a fresh press after blur works again
    expect(lastMove(m.drain())).toBe(-1);
  });
});

describe("InputMapper — blocked by an overlay (card pick, result)", () => {
  it("while blocked, keys produce no battle command and go to onBlockedKey instead", () => {
    let blocked = true;
    const seen: string[] = [];
    const m = new InputMapper({ blocked: () => blocked, onBlockedKey: (code) => seen.push(code) });
    m.keyDown("Digit1");
    m.keyDown("KeyD");
    m.pointer(1, { type: "down", target: { type: "summon", rosterIndex: 0 } });
    m.pointer(2, { type: "down", target: { type: "moveLeft" } });
    const cmds = m.drain();
    expect(without(cmds)).toEqual([]);
    expect(lastMove(cmds)).toBe(0);
    expect(seen).toEqual(["Digit1", "KeyD"]);
    // the key that closed the overlay does not leak into the battle once it is gone
    blocked = false;
    expect(without(m.drain())).toEqual([]);
    m.keyUp("Digit1");
    m.keyDown("Digit1");
    expect(without(m.drain())).toEqual([{ type: "summon", rosterIndex: 0 }]);
  });

  it("pause keys still reach onTogglePause while blocked", () => {
    const toggle = vi.fn();
    const m = new InputMapper({ onTogglePause: toggle, blocked: () => true });
    m.keyDown("Escape");
    expect(toggle).toHaveBeenCalledTimes(1);
  });
});
