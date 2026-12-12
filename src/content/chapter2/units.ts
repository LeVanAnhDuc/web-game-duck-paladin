import type { UnitDef } from "../../core/types";

/**
 * Chapter 2 star units, on the same price yardstick as chapter 1 (hp * dps near 50 per
 * energy cost): each one's cost sits between chapter 1 costs so "pricier is stronger"
 * still orders the whole roster.
 */
export const playerUnits: UnitDef[] = [
  // Hai Ba Trung: fast cheap infantry and an elephant that soaks the first blows
  {
    id: "nu_binh",
    side: "player",
    unitClass: "infantry",
    cost: 20,
    cooldownMs: 1800,
    heroId: "haibatrung",
    levelPriceBase: 25,
    stats: { hp: 80, atk: 10, atkIntervalMs: 800, range: 30, speed: 100, size: 0.95 },
  },
  {
    id: "voi_me_linh",
    side: "player",
    unitClass: "cavalry",
    cost: 70,
    cooldownMs: 6500,
    heroId: "haibatrung",
    levelPriceBase: 80,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 350, atk: 15, atkIntervalMs: 1500, range: 40, speed: 104, size: 1.7 },
  },
  // Ba Trieu: Cuu Chan spearmen and mountain crossbows
  {
    id: "nghia_binh_cuu_chan",
    side: "player",
    unitClass: "spear",
    cost: 25,
    cooldownMs: 2200,
    heroId: "batrieu",
    levelPriceBase: 28,
    stats: { hp: 100, atk: 12.5, atkIntervalMs: 1000, range: 45, speed: 84, size: 1 },
  },
  {
    id: "cung_no_nui",
    side: "player",
    unitClass: "archer",
    cost: 40,
    cooldownMs: 4000,
    heroId: "batrieu",
    levelPriceBase: 50,
    stats: { hp: 70, atk: 20, atkIntervalMs: 700, range: 180, speed: 68, size: 1 },
  },
];
