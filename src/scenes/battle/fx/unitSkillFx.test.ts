import { describe, expect, it } from "vitest";
import { STUN_BEAT_MS, UNIT_SKILL_FX, stunStarCount } from "./unitSkillFx";

describe("unit skill effects (FR-45)", () => {
  it("gives every announced level skill its own effect", () => {
    expect(UNIT_SKILL_FX).toEqual({
      reflect: "reflectSparks",
      pierce: "pierceLine",
      volley: "tripleArrows",
      surge: "healBurst",
      knockback: "knockback",
      stun: "stunStars",
      cleave: "cleaveArc",
    });
  });

  it("circles one stun star per beat for the stun's length, a third under reduced motion", () => {
    expect(stunStarCount(1000, false)).toBe(Math.round(1000 / STUN_BEAT_MS));
    expect(stunStarCount(1500, false)).toBeGreaterThan(stunStarCount(1000, false));
    expect(stunStarCount(1000, true)).toBeLessThan(stunStarCount(1000, false));
    expect(stunStarCount(50, true)).toBe(1);
  });
});
