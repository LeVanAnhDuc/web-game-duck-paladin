import { TOKENS } from "../art/tokens";
import { LEVEL } from "../core/balance";

const { color } = TOKENS;

/** Rarity-style tiers for cells and cards (MASTER §2b). */
export const TIERS = ["plain", "green", "blue", "rose", "gold"] as const;
export type Tier = (typeof TIERS)[number];

/** Gear by forge level: +0–2 plain, +3–5 green, +6–8 blue, +9 and up rose. */
export function gearTier(plus: number): Tier {
  const p = Math.floor(plus);
  if (p >= 9) return "rose";
  if (p >= 6) return "blue";
  if (p >= 3) return "green";
  return "plain";
}

/** Heroes and units by level: 1–5 plain, 6–10 green, 11–15 blue, 16 up to the cap rose, the cap (LEVEL.max) and above gold. */
export function unitTier(level: number): Tier {
  const l = Math.floor(level);
  if (l >= LEVEL.max) return "gold";
  if (l >= 16) return "rose";
  if (l >= 11) return "blue";
  if (l >= 6) return "green";
  return "plain";
}

export interface TierStyle {
  /** Cell background. */
  fill: number;
  /** Inner edge drawn inside the ink outline. */
  border: number;
  /** A solid ring outside the outline (no blur, MASTER §5), or null. */
  glow: number | null;
}

/** Every tier's colours, all from the tokens. Text stays ink / go-lo on every fill. */
export const TIER_STYLE: Record<Tier, TierStyle> = {
  plain: { fill: color.da, border: color.ink, glow: null },
  green: { fill: color.tierGreen, border: color.lucLo, glow: null },
  blue: { fill: color.tierBlue, border: color.chamHi, glow: null },
  rose: { fill: color.tierRose, border: color.tierRoseEdge, glow: color.nghe },
  gold: { fill: color.tierGold, border: color.tierGoldEdge, glow: color.ngheHi },
};

/**
 * The rose glow is for gear at +9 and up only; a level 16–29 unit is rose without it
 * (the gold tier is the units' glowing top).
 */
export function tierStyle(tier: Tier, kind: "gear" | "unit"): TierStyle {
  const s = TIER_STYLE[tier];
  return kind === "unit" && tier === "rose" ? { ...s, glow: null } : s;
}

const channel = (v: number): number => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
/** WCAG relative luminance of a 0xRRGGBB colour. */
export const luminance = (rgb: number): number =>
  0.2126 * channel((rgb >> 16) & 0xff) + 0.7152 * channel((rgb >> 8) & 0xff) + 0.0722 * channel(rgb & 0xff);

/** WCAG 2.x contrast ratio of two 0xRRGGBB colours. */
export function contrastRatio(a: number, b: number): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
