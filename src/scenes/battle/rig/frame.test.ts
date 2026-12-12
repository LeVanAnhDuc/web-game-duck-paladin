import { describe, expect, it } from "vitest";
import { ATTACK_FADE_IN_MS, MOVE_HOLD_MS, RECOIL_GAP_MS, approach, attackBlend, restartsRecoil, trackMoving } from "./frame";

describe("restartsRecoil", () => {
  it("allows one recoil per gap", () => {
    expect(restartsRecoil(-1, 100)).toBe(true);
    expect(restartsRecoil(1000, 1000 + RECOIL_GAP_MS - 1)).toBe(false);
    expect(restartsRecoil(1000, 1000 + RECOIL_GAP_MS)).toBe(true);
  });
});

describe("attackBlend", () => {
  it("fades a clip in when it first appears mid-swing", () => {
    expect(attackBlend(0.5, 0)).toBe(0);
    expect(attackBlend(0.5, ATTACK_FADE_IN_MS / 2)).toBeCloseTo(0.5, 6);
    expect(attackBlend(0.5, ATTACK_FADE_IN_MS)).toBe(1);
    // and still follows the clip's own envelope
    expect(attackBlend(1, 1000)).toBe(0);
  });
});

describe("approach", () => {
  it("moves towards the target independently of how the time is sliced", () => {
    const one = approach(0, 10, 32, 40);
    const two = approach(approach(0, 10, 16, 40), 10, 16, 40);
    expect(two).toBeCloseTo(one, 9);
    expect(one).toBeGreaterThan(0);
    expect(one).toBeLessThan(10);
    expect(approach(3, 10, 0, 40)).toBe(3);
  });
});

describe("trackMoving", () => {
  it("keeps a unit walking at 120 Hz when core steps only every other frame", () => {
    const m = { lastMovedAt: -1 };
    const frame = 1000 / 120;
    let walk = 0;
    let flips = 0;
    let prev = false;
    for (let i = 0; i < 120; i++) {
      const now = i * frame;
      const moving = trackMoving(m, i % 2 === 0, now);
      if (i > 0 && moving !== prev) flips++;
      prev = moving;
      walk = approach(walk, moving ? 1 : 0, frame, 90);
    }
    expect(flips).toBe(0);
    expect(walk).toBeGreaterThan(0.99);
  });

  it("stops once core has not moved the unit for the hold time", () => {
    const m = { lastMovedAt: -1 };
    expect(trackMoving(m, false, 0)).toBe(false);
    expect(trackMoving(m, true, 100)).toBe(true);
    expect(trackMoving(m, false, 100 + MOVE_HOLD_MS - 1)).toBe(true);
    expect(trackMoving(m, false, 100 + MOVE_HOLD_MS)).toBe(false);
  });
});
