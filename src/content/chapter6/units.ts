import type { UnitDef } from "../../core/types";

/**
 * Chapter 6 star units (chapter-6 design §2), on chapter 1's price yardstick (hp * dps near 50
 * per energy cost, range priced in, guards paid for their shield). Roles and level skills map
 * onto existing units by analogy (docs/specs/unit-roles/design.md): the Nhu Nguyet rampart
 * guards hold like linh_dong_coc with the spears behind the shields biting back, the Cau river
 * crossbows shoot like no_thanh, the Thap dao levies are the cheap stream and the Hoa Lu horse
 * charges like ngua_sat. no_song_cau and ky_hoa_lu are each hero's dearest, so the bot saves
 * for them (design §2.3 of chapters-4-5); every number here starts the Task 5 balance pass.
 */
export const playerUnits: UnitDef[] = [
  // Ly Thuong Kiet: the Nhu Nguyet line
  {
    // a guard on the rampart: no blow of its own, the spears behind the shields bite back
    id: "quan_nhu_nguyet",
    side: "player",
    unitClass: "shield",
    role: "guard",
    cost: 45,
    cooldownMs: 4500,
    heroId: "lythuongkiet",
    levelPriceBase: 50,
    defense: 0.2,
    block: 0.3,
    stats: { hp: 360, atk: 0, atkIntervalMs: 1000, range: 30, speed: 56, size: 1.1 },
    levelSkill: { id: "giao_sau_khien", effect: { kind: "reflect", pct: [0.2, 0.35] } },
  },
  {
    // crossbows over the Cau river: no_thanh's reach, a little heavier
    id: "no_song_cau",
    side: "player",
    unitClass: "archer",
    role: "ranged",
    cost: 50,
    cooldownMs: 4500,
    heroId: "lythuongkiet",
    levelPriceBase: 55,
    stats: { hp: 78, atk: 44, atkIntervalMs: 1400, range: 240, speed: 64, size: 1 },
    levelSkill: { id: "no_lien_phat", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  // Le Hoan: the Ten Circuits army
  {
    // many and cheap, stronger in a crowd. Range at least BARRIER_OFFSET (60) so the stream
    // reaches the enemy gate from the barrier (chapter 5's tayson_vong lesson)
    id: "quan_thap_dao",
    side: "player",
    unitClass: "infantry",
    role: "melee",
    cost: 15,
    cooldownMs: 1500,
    heroId: "lehoan",
    levelPriceBase: 25,
    stats: { hp: 72, atk: 10, atkIntervalMs: 900, range: 60, speed: 100, size: 0.95 },
    levelSkill: { id: "muoi_dao", effect: { kind: "crowd", perAlly: [0.03, 0.04], max: [0.15, 0.2], radius: 90 } },
  },
  {
    // the Hoa Lu horse: a fast charge that shoves the front back
    id: "ky_hoa_lu",
    side: "player",
    unitClass: "cavalry",
    role: "melee",
    cost: 80,
    cooldownMs: 7000,
    heroId: "lehoan",
    levelPriceBase: 90,
    ability: { kind: "charge", bonusPct: 0.5 },
    stats: { hp: 280, atk: 14, atkIntervalMs: 900, range: 40, speed: 140, size: 1.4 },
    levelSkill: { id: "vo_hoa_lu", effect: { kind: "knockback", distance: [40, 70] } },
  },
];
