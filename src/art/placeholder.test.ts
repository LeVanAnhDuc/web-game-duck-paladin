import { describe, expect, it } from "vitest";
import { placeholderSvg } from "./placeholder";
import { TOKENS } from "./tokens";
import type { UnitClass } from "../core/types";

const CLASSES: Array<UnitClass | "hero"> = [
  "infantry",
  "spear",
  "cavalry",
  "archer",
  "shield",
  "support",
  "hero",
];

describe("placeholderSvg", () => {
  it("returns an svg string for every class", () => {
    for (const c of CLASSES) {
      const svg = placeholderSvg("x", "player", c);
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg.trimEnd().endsWith("</svg>")).toBe(true);
    }
  });

  it("uses the enemy colour for the enemy side and not the player colour", () => {
    const svg = placeholderSvg("an_giao", "enemy", "infantry");
    expect(svg).toContain(TOKENS.css.dich);
    expect(svg).not.toContain(TOKENS.css.cham);
  });

  it("uses the player colour and ink stroke width 3", () => {
    const svg = placeholderSvg("danbinh", "player", "infantry");
    expect(svg).toContain(TOKENS.css.cham);
    expect(svg).toContain(TOKENS.css.ink);
    expect(svg).toContain('stroke-width="3"');
  });

  it("differs by class", () => {
    const a = placeholderSvg("a", "player", "archer");
    const c = placeholderSvg("a", "player", "cavalry");
    expect(a).not.toBe(c);
  });
});
