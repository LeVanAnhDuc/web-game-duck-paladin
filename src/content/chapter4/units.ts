import type { UnitDef } from "../../core/types";

/**
 * Chapter 4 star units (chapters-4-5 design §4.4), on chapter 1's price yardstick (hp * dps
 * near 50 per energy cost, guards paid for their shield). Roles and level skills map onto
 * existing units by analogy (docs/specs/unit-roles/design.md): the light boats rush in like a
 * cheap ngựa sắt, the stake planters guard like quân Vạn Xuân (they are the obstacle, no new
 * mechanic), the Sát Thát squad trades hp for a big blow and the Tran marines hold the line
 * with spears. linh_dong_coc and sat_that are each hero's dearest, so the bot saves for them
 * (design §2.3); their 45 is a starting number for the balance pass.
 */
export const playerUnits: UnitDef[] = [
  // Ngo Quyen: the Bach Dang river fighters
  {
    // light boats rammed into the enemy line: the cheap stream to mass
    id: "thuy_binh_thuyen_nhe",
    side: "player",
    unitClass: "infantry",
    role: "melee",
    cost: 15,
    cooldownMs: 1500,
    heroId: "ngoquyen",
    levelPriceBase: 25,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 70, atk: 10, atkIntervalMs: 900, range: 35, speed: 110, size: 0.95 },
    levelSkill: { id: "lao_thuyen", effect: { kind: "knockback", distance: [30, 50] } },
  },
  {
    // a guard: the stake wall itself, no blow of its own; the stakes bite back
    id: "linh_dong_coc",
    side: "player",
    unitClass: "shield",
    role: "guard",
    cost: 45,
    cooldownMs: 4500,
    heroId: "ngoquyen",
    levelPriceBase: 50,
    defense: 0.2,
    block: 0.3,
    stats: { hp: 350, atk: 0, atkIntervalMs: 1000, range: 30, speed: 56, size: 1.1 },
    levelSkill: { id: "coc_nhon", effect: { kind: "reflect", pct: [0.2, 0.35] } },
  },
  // Tran Hung Dao: the Tran army
  {
    // the Sat That volunteers: a heavy blow, little armour
    id: "sat_that",
    side: "player",
    unitClass: "infantry",
    role: "melee",
    cost: 45,
    cooldownMs: 4500,
    heroId: "tranhungdao",
    levelPriceBase: 55,
    stats: { hp: 75, atk: 30, atkIntervalMs: 1000, range: 35, speed: 92, size: 1 },
    levelSkill: { id: "cam_tu", effect: { kind: "cleave", targets: [2, 3] } },
  },
  {
    // Tran marines with long spears, holding the line
    id: "thuy_binh_tran",
    side: "player",
    unitClass: "spear",
    role: "reach",
    cost: 30,
    cooldownMs: 2500,
    heroId: "tranhungdao",
    levelPriceBase: 32,
    stats: { hp: 110, atk: 13.5, atkIntervalMs: 1000, range: 70, speed: 80, size: 1 },
    levelSkill: { id: "giao_thuy_binh", effect: { kind: "pierce", extra: [1, 2], pct: 0.6, depth: 50 } },
  },
];
