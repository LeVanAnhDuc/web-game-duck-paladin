import type { UnitDef } from "../../core/types";

/**
 * Chapter 3 star units (chapter-3 design §4.4), on chapter 1's price yardstick (hp * dps near
 * 50 per energy cost, guards paid for their shield). Roles and level skills map onto existing
 * units by analogy (docs/specs/unit-roles/design.md): the Van Xuan shields guard like khiên
 * mây, the citadel crossbows are a slower, harder cung thủ, the Hoan Chau levies fight like
 * nữ binh (cheap, fast, reach) and the stone carriers throw rocks that hit a small crowd.
 */
export const playerUnits: UnitDef[] = [
  // Ly Bi: the Van Xuan garrison
  {
    // a guard: shield and spear, no blow of its own, the shield goes up when a foe is in reach
    id: "quan_van_xuan",
    side: "player",
    unitClass: "shield",
    role: "guard",
    cost: 45,
    cooldownMs: 4500,
    heroId: "lybi",
    levelPriceBase: 50,
    defense: 0.2,
    block: 0.3,
    stats: { hp: 340, atk: 0, atkIntervalMs: 1000, range: 30, speed: 64, size: 1.1 },
    levelSkill: { id: "khien_giao", effect: { kind: "reflect", pct: [0.2, 0.35] } },
  },
  {
    // the citadel crossbow: slow, long and heavy
    id: "no_thanh",
    side: "player",
    unitClass: "archer",
    role: "ranged",
    cost: 45,
    cooldownMs: 4500,
    heroId: "lybi",
    levelPriceBase: 55,
    stats: { hp: 75, atk: 42, atkIntervalMs: 1400, range: 240, speed: 64, size: 1 },
    levelSkill: { id: "no_ba_phat", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  // Mai Thuc Loan: the Hoan Chau levies
  {
    // the cheap stream to mass (also what Nghia quan Hoan Chau summons)
    id: "nghia_binh_hoan_chau",
    side: "player",
    unitClass: "infantry",
    role: "reach",
    cost: 15,
    cooldownMs: 1500,
    heroId: "maithucloan",
    levelPriceBase: 25,
    stats: { hp: 60, atk: 9, atkIntervalMs: 800, range: 70, speed: 96, size: 0.95 },
    levelSkill: { id: "nghia_khi", effect: { kind: "crowd", perAlly: [0.03, 0.04], max: [0.15, 0.2], radius: 90 } },
  },
  {
    // throws stones over the line: the splash hits the crowd around the target
    id: "dan_phu_da",
    side: "player",
    unitClass: "infantry",
    role: "ranged",
    cost: 35,
    cooldownMs: 3500,
    heroId: "maithucloan",
    levelPriceBase: 40,
    ability: { kind: "splash", radius: 50 },
    stats: { hp: 95, atk: 20, atkIntervalMs: 1200, range: 180, speed: 66, size: 1 },
    levelSkill: { id: "vai_chai", effect: { kind: "stoneskin", pct: [0.1, 0.2] } },
  },
];
