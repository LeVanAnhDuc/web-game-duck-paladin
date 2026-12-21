import type { UnitDef } from "../../core/types";

/**
 * Chapter 7 star units (chapter-7 design §2), on chapter 1's price yardstick (hp * dps near 50
 * per energy cost, range priced in). Roles and level skills map onto existing kinds (FR-44,
 * FR-45): the Duong Lam braves cleave like doi_tre, the Phong Chau archers shoot like
 * no_song_cau, the Hong Chau levies are the cheap stream that pierces, and the Hong Chau drum
 * is chapter 1's trongdong a step up. cung_phong_chau and trong_hong_chau are each hero's
 * dearest, so the bot saves for them; every number here starts the Task 5 balance pass.
 */
export const playerUnits: UnitDef[] = [
  // Phung Hung: the braves of Duong Lam
  {
    // village strongmen: a heavy blade that cuts more than one
    id: "trang_si_duong_lam",
    side: "player",
    unitClass: "infantry",
    role: "melee",
    cost: 40,
    cooldownMs: 3500,
    heroId: "phunghung",
    levelPriceBase: 45,
    stats: { hp: 165, atk: 11, atkIntervalMs: 900, range: 45, speed: 86, size: 1.15 },
    levelSkill: { id: "dao_duong_lam", effect: { kind: "cleave", targets: [2, 3] } },
  },
  {
    // archers from Phong Chau: no_song_cau's reach, a little heavier
    id: "cung_phong_chau",
    side: "player",
    unitClass: "archer",
    role: "ranged",
    cost: 55,
    cooldownMs: 4500,
    heroId: "phunghung",
    levelPriceBase: 60,
    stats: { hp: 82, atk: 47, atkIntervalMs: 1400, range: 240, speed: 64, size: 1 },
    levelSkill: { id: "ten_phong_chau", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  // Khuc Thua Du: the Hong Chau levies
  {
    // many and cheap, spears that run through. Range at least BARRIER_OFFSET (60) so the
    // stream reaches the enemy gate from the barrier (chapter 5's tayson_vong lesson)
    id: "quan_hong_chau",
    side: "player",
    unitClass: "spear",
    role: "reach",
    cost: 15,
    cooldownMs: 1500,
    heroId: "khucthuadu",
    levelPriceBase: 25,
    stats: { hp: 62, atk: 12, atkIntervalMs: 1000, range: 65, speed: 94, size: 0.95 },
    levelSkill: { id: "giao_hong_chau", effect: { kind: "pierce", extra: [1, 2], pct: 0.5, depth: 50 } },
  },
  {
    // the Hong Chau drum: trongdong's aura a step up, harder hits and a little more defence
    id: "trong_hong_chau",
    side: "player",
    unitClass: "support",
    role: "drummer",
    cost: 50,
    cooldownMs: 5000,
    heroId: "khucthuadu",
    levelPriceBase: 60,
    ability: { kind: "aura", stat: "atk", pct: 0.15, defPct: 0.07, perLevel: 0.004, radius: 150 },
    stats: { hp: 115, atk: 7, atkIntervalMs: 1000, range: 150, speed: 72, size: 1.05 },
    levelSkill: { id: "trong_hoi", effect: { kind: "tempo", pct: [0.12, 0.18] } },
  },
];
