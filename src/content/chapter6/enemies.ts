import type { UnitDef } from "../../core/types";

/**
 * Chapter 6 monsters: the Song army (1075-1077), chapter-6 design §3, named only as "quân Tống"
 * as the textbook does; the commander by rank, never by a real person's name. Base stats are
 * chapter-neutral, at enemy level 1 (ADR-0012, ADR-0015): the stage's enemy level carries the
 * step up. A troop "as X" takes X's stats and cost exactly and changes only what has a reason
 * (chapter3/enemies.ts).
 */
export const enemyUnits: UnitDef[] = [
  {
    // as luong_giao
    id: "tong_giao",
    side: "enemy",
    unitClass: "spear",
    cost: 18,
    cooldownMs: 0,
    stats: { hp: 105, atk: 9.6, atkIntervalMs: 1000, range: 45, speed: 72, size: 1 },
    levelSkill: { id: "giao_tong", effect: { kind: "pierce", extra: [1, 2], pct: 0.5, depth: 50 } },
  },
  {
    // as minh_hoathuong: luong_cung's reach in fewer, heavier bolts, the ranged threat from
    // the first stage (owner ruling 2026-12-21). Sturdier and softer-hitting than it (hp 48 ->
    // 90, atk 22 -> 18): with the fire lance's stats a crossbow pool swung from Normal 84% /
    // Hard 20% to 69% / 12% on one more crossbow (6-1), so no mix held both bands; the tougher
    // crossbow narrows that gap (balance-sim.md, lần 9).
    id: "tong_no",
    side: "enemy",
    unitClass: "archer",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 90, atk: 18, atkIntervalMs: 1700, range: 170, speed: 64, size: 1 },
    levelSkill: { id: "no_tong", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    // as namhan_thuyen: crossbowmen on a slow war boat, on river stages only
    id: "tong_thuyen",
    side: "enemy",
    unitClass: "archer",
    cost: 34,
    cooldownMs: 0,
    stats: { hp: 120, atk: 14, atkIntervalMs: 1100, range: 170, speed: 40, size: 1.5 },
    levelSkill: { id: "no_ban_loat", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    // as duong_khien
    id: "tong_khien",
    side: "enemy",
    unitClass: "shield",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 227, atk: 6.1, atkIntervalMs: 1000, range: 30, speed: 54, size: 1.15 },
    levelSkill: { id: "khien_lon", effect: { kind: "stoneskin", pct: [0.1, 0.2] } },
  },
  {
    // as duong_ky
    id: "tong_ky",
    side: "enemy",
    unitClass: "cavalry",
    cost: 28,
    cooldownMs: 0,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 157, atk: 10.5, atkIntervalMs: 800, range: 35, speed: 140, size: 1.3 },
    levelSkill: { id: "ky_xung", effect: { kind: "knockback", distance: [40, 70] } },
  },
  {
    // as thanh_phao: the bed crossbow, slow, out-ranging every player unit, its bolt splashes
    id: "tong_sangno",
    side: "enemy",
    unitClass: "archer",
    cost: 40,
    cooldownMs: 0,
    ability: { kind: "splash", radius: 60 },
    stats: { hp: 180, atk: 12, atkIntervalMs: 2400, range: 280, speed: 30, size: 1.4 },
    levelSkill: { id: "sang_no_loat", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    // as duong_douy
    id: "tong_tuong",
    side: "enemy",
    unitClass: "infantry",
    cost: 75,
    cooldownMs: 0,
    elite: true,
    stats: { hp: 600, atk: 20, atkIntervalMs: 1000, range: 40, speed: 64, size: 1.6 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
  {
    // as duong_doho
    id: "tong_chutuong",
    side: "enemy",
    unitClass: "infantry",
    cost: 100,
    cooldownMs: 0,
    boss: true,
    stats: { hp: 2600, atk: 50, atkIntervalMs: 1200, range: 50, speed: 56, size: 2.4 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
];
