import { describe, expect, it } from "vitest";
import { TOKENS } from "../art/tokens";
import { contrastRatio, gearTier, TIER_STYLE, tierStyle, TIERS, unitTier } from "./tiers";

describe("gearTier", () => {
  it("maps +N to plain / green / blue / purple", () => {
    expect([0, 1, 2].map(gearTier)).toEqual(["plain", "plain", "plain"]);
    expect([3, 4, 5].map(gearTier)).toEqual(["green", "green", "green"]);
    expect([6, 7, 8].map(gearTier)).toEqual(["blue", "blue", "blue"]);
    expect([9, 10, 15].map(gearTier)).toEqual(["purple", "purple", "purple"]);
  });

  it("treats a negative or fractional value by its whole part", () => {
    expect(gearTier(-1)).toBe("plain");
    expect(gearTier(2.9)).toBe("plain");
  });
});

describe("unitTier", () => {
  it("maps levels 1-5 / 6-10 / 11-15 / 16-19 / 20", () => {
    expect([1, 5].map(unitTier)).toEqual(["plain", "plain"]);
    expect([6, 10].map(unitTier)).toEqual(["green", "green"]);
    expect([11, 15].map(unitTier)).toEqual(["blue", "blue"]);
    expect([16, 19].map(unitTier)).toEqual(["purple", "purple"]);
    expect([20, 25].map(unitTier)).toEqual(["gold", "gold"]);
  });
});

describe("TIER_STYLE", () => {
  it("has a style for every tier, only the top tiers glow", () => {
    for (const t of TIERS) expect(TIER_STYLE[t]).toBeDefined();
    expect(TIER_STYLE.plain.glow).toBeNull();
    expect(TIER_STYLE.green.glow).toBeNull();
    expect(TIER_STYLE.blue.glow).toBeNull();
    expect(TIER_STYLE.gold.glow).not.toBeNull();
  });

  it("keeps ink and go-lo text legible on every tier fill (NFR-A11Y-01: 4.5:1)", () => {
    for (const t of TIERS) {
      expect(contrastRatio(TOKENS.color.ink, TIER_STYLE[t].fill)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(TOKENS.color.goLo, TIER_STYLE[t].fill)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives each tier border at least 3:1 against its own fill (a visible edge)", () => {
    for (const t of TIERS) {
      if (t === "plain") continue;
      expect(contrastRatio(TIER_STYLE[t].border, TIER_STYLE[t].fill)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("tierStyle", () => {
  it("lets purple gear glow but not a purple unit", () => {
    expect(tierStyle("purple", "gear").glow).toBe(TOKENS.color.nghe);
    expect(tierStyle("purple", "unit").glow).toBeNull();
    expect(tierStyle("gold", "unit").glow).toBe(TOKENS.color.ngheHi);
  });
});

describe("contrastRatio", () => {
  it("matches the WCAG reference pairs", () => {
    expect(contrastRatio(0x000000, 0xffffff)).toBeCloseTo(21, 0);
    expect(contrastRatio(0xffffff, 0xffffff)).toBeCloseTo(1, 5);
  });
});
