import type { UnitDef } from "../../core/types";

/**
 * Chapter 2 star units, on the same price yardstick as chapter 1 (hp * dps near 50 per
 * energy cost): each one's cost sits between chapter 1 costs so "pricier is stronger"
 * still orders the whole roster. Roles and level skills map onto chapter 1's by analogy
 * (docs/specs/unit-roles/design.md §1–2): nữ binh fights like đội tre, the Mê Linh
 * elephant like Sơn Tinh's, the Cửu Chân spears like giáo binh, the crossbows like cung thủ.
 */
export const playerUnits: UnitDef[] = [
  // Hai Ba Trung: fast cheap infantry and an elephant that soaks the first blows
  {
    id: "nu_binh",
    side: "player",
    unitClass: "infantry",
    // the hero's cheap ★ stream, so it fights like đội tre (reach 70), with less atk: at
    // melee 30 Hai Ba Trung fell to 0-25% on the floor stages, at 70 with atk 10 she won 80-100%
    role: "reach",
    cost: 15,
    cooldownMs: 1500,
    heroId: "haibatrung",
    levelPriceBase: 25,
    stats: { hp: 60, atk: 8.5, atkIntervalMs: 800, range: 70, speed: 100, size: 0.95 },
    levelSkill: { id: "dong_long", effect: { kind: "crowd", perAlly: [0.03, 0.04], max: [0.15, 0.2], radius: 90 } },
  },
  {
    id: "voi_me_linh",
    side: "player",
    unitClass: "cavalry",
    role: "melee",
    cost: 70,
    cooldownMs: 6500,
    heroId: "haibatrung",
    levelPriceBase: 80,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 350, atk: 15, atkIntervalMs: 1500, range: 40, speed: 104, size: 1.7 },
    levelSkill: { id: "voi_giay", effect: { kind: "stun", ms: [1000, 1500] } },
  },
  // Ba Trieu: Cuu Chan spearmen and mountain crossbows
  {
    id: "nghia_binh_cuu_chan",
    side: "player",
    unitClass: "spear",
    role: "reach",
    cost: 25,
    cooldownMs: 2200,
    heroId: "batrieu",
    levelPriceBase: 28,
    stats: { hp: 100, atk: 12.5, atkIntervalMs: 1000, range: 70, speed: 84, size: 1 },
    levelSkill: { id: "xuyen_tran", effect: { kind: "pierce", extra: [1, 2], pct: 0.6, depth: 50 } },
  },
  {
    id: "cung_no_nui",
    side: "player",
    unitClass: "archer",
    role: "ranged",
    cost: 40,
    cooldownMs: 4000,
    heroId: "batrieu",
    levelPriceBase: 50,
    stats: { hp: 70, atk: 20, atkIntervalMs: 700, range: 220, speed: 68, size: 1 },
    levelSkill: { id: "no_lien_chau", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
];
