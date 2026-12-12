import { describe, expect, it, vi } from "vitest";
import type { Command } from "../core/battle/state";
import { InputMapper } from "../scenes/battle/input";
import { KEY_BINDINGS, keyLabel, motionHint, nextResetStep } from "./settingsModel";

/** What one key press does in a battle, through the real input mapper. */
function press(code: string): { commands: Command[]; paused: boolean } {
  const onTogglePause = vi.fn();
  const m = new InputMapper({ onTogglePause });
  m.keyDown(code);
  return { commands: m.drain(), paused: onTogglePause.mock.calls.length > 0 };
}

describe("KEY_BINDINGS", () => {
  it("matches what the battle input does with every listed key", () => {
    const [summon, skills, signature, move, pause] = KEY_BINDINGS;
    summon!.codes.forEach((code, i) => expect(press(code).commands).toContainEqual({ type: "summon", rosterIndex: i }));
    skills!.codes.forEach((code, i) => expect(press(code).commands).toContainEqual({ type: "cast", slot: i }));
    expect(press(signature!.codes[0]!).commands).toContainEqual({ type: "cast", slot: "sig" });
    for (const code of move!.codes) {
      expect(press(code).commands.some((c) => c.type === "move" && c.dir !== 0)).toBe(true);
    }
    for (const code of pause!.codes) expect(press(code).paused).toBe(true);
  });

  it("prints every key and names every action", () => {
    expect(KEY_BINDINGS.map(keyLabel)).toEqual(["1 – 0", "J  K  L", "Space", "A  D  ·  ←  →", "Esc  ·  P"]);
    for (const b of KEY_BINDINGS) expect(b.action.startsWith("ui.settings.key.")).toBe(true);
  });
});

describe("motionHint", () => {
  it("says what auto resolved to on this device", () => {
    expect(motionHint("auto", true)).toBe("Theo cài đặt của máy: đang giảm chuyển động");
    expect(motionHint("auto", false)).toBe("Theo cài đặt của máy: đang đủ chuyển động");
  });
  it("says a forced choice ignores the device", () => {
    expect(motionHint("on", true)).toBe("Đang giảm chuyển động, không theo cài đặt của máy");
    expect(motionHint("off", false)).toBe("Đang đủ chuyển động, không theo cài đặt của máy");
  });
});

describe("nextResetStep", () => {
  it("needs two taps: press arms, confirm wipes", () => {
    expect(nextResetStep("idle", "press")).toBe("confirm");
    expect(nextResetStep("confirm", "confirm")).toBe("done");
  });
  it("cancel disarms, and confirm without arming does nothing", () => {
    expect(nextResetStep("confirm", "cancel")).toBe("idle");
    expect(nextResetStep("idle", "confirm")).toBe("idle");
    expect(nextResetStep("done", "confirm")).toBe("done");
  });
  it("after a reset the button can be armed again", () => {
    expect(nextResetStep("done", "press")).toBe("confirm");
  });
});
