import { describe, expect, it } from "vitest";
import { TOKENS } from "../art/tokens";
import { LEVEL } from "../core/balance";
import { contrastRatio, gearTier, luminance, TIER_STYLE, tierStyle, TIERS, unitTier } from "./tiers";

describe("gearTier", () => {
  it("maps +N to plain / green / blue / rose", () => {
    expect([0, 1, 2].map(gearTier)).toEqual(["plain", "plain", "plain"]);
    expect([3, 4, 5].map(gearTier)).toEqual(["green", "green", "green"]);
    expect([6, 7, 8].map(gearTier)).toEqual(["blue", "blue", "blue"]);
    expect([9, 10, 15].map(gearTier)).toEqual(["rose", "rose", "rose"]);
  });

  it("treats a negative or fractional value by its whole part", () => {
    expect(gearTier(-1)).toBe("plain");
    expect(gearTier(2.9)).toBe("plain");
  });
});

describe("unitTier", () => {
  it("turns gold exactly at the level cap, whatever the cap is (ADR-0015)", () => {
    expect(unitTier(LEVEL.max)).toBe("gold");
    expect(unitTier(LEVEL.max - 1)).toBe("rose");
  });

  it("maps levels 1-5 / 6-10 / 11-15 / 16-29 / 30 and above", () => {
    expect([1, 5].map(unitTier)).toEqual(["plain", "plain"]);
    expect([6, 10].map(unitTier)).toEqual(["green", "green"]);
    expect([11, 15].map(unitTier)).toEqual(["blue", "blue"]);
    expect([16, 20, 29].map(unitTier)).toEqual(["rose", "rose", "rose"]);
    expect([30, 34].map(unitTier)).toEqual(["gold", "gold"]);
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

describe("the top tier is rose, never the enemy's purple (MASTER §2)", () => {
  const rgb = (c: number): [number, number, number] => [(c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff];
  it("rose leans red where enemy purple leans blue", () => {
    const [r, , b] = rgb(TIER_STYLE.rose.border);
    const [er, , eb] = rgb(TOKENS.color.dich);
    expect(r).toBeGreaterThan(b);
    expect(er).toBeLessThan(eb);
  });
  it("differs from the blue tier in lightness, not only hue (protanopia)", () => {
    expect(Math.abs(luminance(TIER_STYLE.rose.fill) - luminance(TIER_STYLE.blue.fill))).toBeGreaterThanOrEqual(0.08);
  });
});

describe("tierStyle", () => {
  it("lets rose gear glow but not a rose unit", () => {
    expect(tierStyle("rose", "gear").glow).toBe(TOKENS.color.nghe);
    expect(tierStyle("rose", "unit").glow).toBeNull();
    expect(tierStyle("gold", "unit").glow).toBe(TOKENS.color.ngheHi);
  });
});

describe("contrastRatio", () => {
  it("matches the WCAG reference pairs", () => {
    expect(contrastRatio(0x000000, 0xffffff)).toBeCloseTo(21, 0);
    expect(contrastRatio(0xffffff, 0xffffff)).toBeCloseTo(1, 5);
  });
});
