import { describe, expect, it } from "vitest";
import { TOKENS } from "./tokens";

// Mirrors docs/design-system/duck-paladin/MASTER.md section 2.
const EXPECTED: Record<string, string> = {
  paper: "#F1DDB4",
  paperDot: "#D9BF8C",
  ink: "#1D1A17",
  son: "#C8322B",
  sonHi: "#E2493F",
  sonLo: "#9C231C",
  nghe: "#E3AE2B",
  ngheHi: "#F6C94A",
  ngheLo: "#C28A14",
  cham: "#2D3E6E",
  chamHi: "#4A63A3",
  chamLo: "#1F2D55",
  luc: "#3F7D4A",
  lucHi: "#4F9A5A",
  lucLo: "#2F6B3C",
  dich: "#6A3F86",
  dichHi: "#8A5BB0",
  dichLo: "#4B2A68",
  go: "#7A3A22",
  goLo: "#4A2014",
  thep: "#C9962E",
  da: "#FDE2C2",
  daLo: "#E9B384",
  manaA: "#4A63A3",
  manaB: "#7FA0E6",
  // section 2b, tiers
  tierGreen: "#DDEBC6",
  tierBlue: "#D6E0F3",
  tierPurple: "#E7D8F0",
  tierPurpleEdge: "#7A4FA6",
  tierGold: "#F9E6A6",
  tierGoldEdge: "#9A6A08",
  // section 6, scroll lists
  scrollThumb: "#7A3A22",
  scrollTrack: "#D9BF8C",
};

describe("TOKENS", () => {
  it("has every MASTER.md hex in css form", () => {
    for (const [k, hex] of Object.entries(EXPECTED)) {
      expect((TOKENS.css as Record<string, string>)[k]).toBe(hex);
    }
  });
  it("keeps numeric colors consistent with css", () => {
    for (const [k, hex] of Object.entries(EXPECTED)) {
      expect((TOKENS.color as Record<string, number>)[k]).toBe(parseInt(hex.slice(1), 16));
    }
  });
  it("sets touch minimum, fonts, strokes", () => {
    expect(TOKENS.touchMin).toBe(44);
    expect(TOKENS.font.display).toBe("Baloo 2");
    expect(TOKENS.font.body).toBe("Be Vietnam Pro");
    expect(TOKENS.fontCss.display).toBe('"Baloo 2"');
    expect(TOKENS.fontCss.body).toBe('"Be Vietnam Pro"');
    expect(TOKENS.stroke).toEqual({ main: 3, small: 2 });
    expect(TOKENS.radius).toEqual({ cell: 8, panel: 16, bar: 6 });
  });
});
