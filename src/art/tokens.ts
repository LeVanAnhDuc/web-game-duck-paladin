/** Design tokens. Source of truth: docs/design-system/duck-paladin/MASTER.md section 2-5. */
const HEX = {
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
  // tier tints (MASTER §2b): cell fills and inner edges for gear +N and unit levels
  tierGreen: "#DDEBC6",
  tierBlue: "#D6E0F3",
  tierPurple: "#E7D8F0",
  tierPurpleEdge: "#7A4FA6",
  tierGold: "#F9E6A6",
  tierGoldEdge: "#9A6A08",
  // scroll lists (MASTER §6): the thumb is go on a paper-dot track
  scrollThumb: "#7A3A22",
  scrollTrack: "#D9BF8C",
} as const;

type ColorKey = keyof typeof HEX;

const toNum = (hex: string): number => parseInt(hex.slice(1), 16);

const color = Object.fromEntries(
  Object.entries(HEX).map(([k, v]) => [k, toNum(v)]),
) as Record<ColorKey, number>;

export const TOKENS = {
  color,
  css: HEX as Record<ColorKey, string>,
  font: { display: "Baloo 2", body: "Be Vietnam Pro" },
  /** CSS-quoted family names. Phaser builds a font shorthand, so names with a digit or space must be quoted. */
  fontCss: { display: '"Baloo 2"', body: '"Be Vietnam Pro"' },
  stroke: { main: 3, small: 2 },
  radius: { cell: 8, panel: 16, bar: 6 },
  /** Minimum touch target in CSS pixels (not game pixels); see minTouchLogical in platform/device. */
  touchMin: 44,
} as const;
