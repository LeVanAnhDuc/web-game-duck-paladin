import type { UnitDef } from "../../core/types";

/**
 * Chapter 7 monsters: the Tang army of the An Nam protectorate, a century after chapter 3's
 * (chapter-7 design §3), named only as "quân Đường" as the textbook does and never with a
 * chapter 3 `duong_*` name; the boss by rank and seat (Tong Binh), never by a real person's
 * name. Base stats are chapter-neutral, at enemy level 1 (ADR-0012, ADR-0015): the stage's
 * enemy level and power (ADR-0018) carry the step up. A troop "as X" takes X's stats and cost
 * exactly; Task 5 tunes them on these ids only, chapters 1-6 never move.
 */
export const enemyUnits: UnitDef[] = [
  {
    // as tong_giao
    id: "annam_giao",
    side: "enemy",
    unitClass: "spear",
    cost: 18,
    cooldownMs: 0,
    stats: { hp: 105, atk: 9.6, atkIntervalMs: 1000, range: 45, speed: 72, size: 1 },
    levelSkill: { id: "giao_tong", effect: { kind: "pierce", extra: [1, 2], pct: 0.5, depth: 50 } },
  },
  {
    // as tong_no: the ranged threat in every base pool from 7-1 (owner ruling)
    id: "annam_cung",
    side: "enemy",
    unitClass: "archer",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 90, atk: 18, atkIntervalMs: 1700, range: 170, speed: 64, size: 1 },
    levelSkill: { id: "ten_duong", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    // as tong_khien: steel-clad, shrugs off part of every blow
    id: "annam_giapsi",
    side: "enemy",
    unitClass: "shield",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 227, atk: 6.1, atkIntervalMs: 1000, range: 30, speed: 54, size: 1.15 },
    levelSkill: { id: "giap_duong", effect: { kind: "stoneskin", pct: [0.1, 0.2] } },
  },
  {
    // as luong_thaytuong: the first enemy support since chapter 3, hurries the troops around it
    id: "annam_trong",
    side: "enemy",
    unitClass: "support",
    cost: 22,
    cooldownMs: 0,
    ability: { kind: "aura", stat: "speed", pct: 0.2, radius: 150 },
    stats: { hp: 87, atk: 6.1, atkIntervalMs: 1000, range: 60, speed: 62, size: 1 },
    levelSkill: { id: "hieu_lenh", effect: { kind: "tempo", pct: [0.1, 0.15] } },
  },
  {
    // as tong_ky
    id: "annam_ky",
    side: "enemy",
    unitClass: "cavalry",
    cost: 28,
    cooldownMs: 0,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 157, atk: 10.5, atkIntervalMs: 800, range: 35, speed: 140, size: 1.3 },
    levelSkill: { id: "ky_xung", effect: { kind: "knockback", distance: [40, 70] } },
  },
  {
    // as tong_sangno, but hits harder (atk 12 -> 19, Task 5): an arrow tower rolled up to the
    // line, out-ranging every player unit. One copy per stage is the chapter's hard dial. 7-1
    // moved from Hard 6% at Normal 77% to 29.5% at 71% (200 seeds) through this atk change, the
    // spear-heavy pool and the one EXTRA tower together, not the atk change alone
    id: "annam_lauten",
    side: "enemy",
    unitClass: "archer",
    cost: 40,
    cooldownMs: 0,
    ability: { kind: "splash", radius: 60 },
    stats: { hp: 180, atk: 19, atkIntervalMs: 2400, range: 280, speed: 30, size: 1.4 },
    levelSkill: { id: "lau_ten_loat", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    // as tong_tuong
    id: "annam_tuong",
    side: "enemy",
    unitClass: "infantry",
    cost: 75,
    cooldownMs: 0,
    elite: true,
    stats: { hp: 600, atk: 20, atkIntervalMs: 1000, range: 40, speed: 64, size: 1.6 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
  {
    // as tong_chutuong
    id: "annam_doho",
    side: "enemy",
    unitClass: "infantry",
    cost: 100,
    cooldownMs: 0,
    boss: true,
    stats: { hp: 2600, atk: 50, atkIntervalMs: 1200, range: 50, speed: 56, size: 2.4 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
];
