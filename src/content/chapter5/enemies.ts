import type { UnitDef } from "../../core/types";

/**
 * Chapter 5 monsters: the Ming first (1418-1427), the Qing later (1789), chapters-4-5 design
 * §5.5. Base stats are chapter-neutral, at enemy level 1 (ADR-0012, ADR-0015): the stage's
 * enemy level carries the step up. A troop "as X" takes X's stats and cost exactly and changes
 * only what has a reason (chapter3/enemies.ts). The gun takes volley, not knockback: knockback
 * fires only on a charge's first blow, so a unit that never charges would never use it.
 */
export const enemyUnits: UnitDef[] = [
  // the Ming: graphite, steel, dark teal
  {
    // as luong_giao
    id: "minh_giao",
    side: "enemy",
    unitClass: "spear",
    cost: 18,
    cooldownMs: 0,
    stats: { hp: 105, atk: 9.6, atkIntervalMs: 1000, range: 45, speed: 72, size: 1 },
    levelSkill: { id: "giao_minh", effect: { kind: "pierce", extra: [1, 2], pct: 0.5, depth: 50 } },
  },
  {
    // the fire lance: luong_cung's dps and reach in fewer, heavier shots (owner ruling
    // 2026-12-21: at 130 px the Ming had no threat on 5-1 to 5-3, balance-sim.md lần 8)
    id: "minh_hoathuong",
    side: "enemy",
    unitClass: "archer",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 48, atk: 22, atkIntervalMs: 1700, range: 170, speed: 64, size: 1 },
    levelSkill: { id: "hoa_mai", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    // as han_quansai, with chapter 4's drummer guard
    id: "minh_tuongtrong",
    side: "enemy",
    unitClass: "support",
    cost: 22,
    cooldownMs: 0,
    ability: { kind: "aura", stat: "atk", pct: 0.2, defPct: 0.05, radius: 150 },
    stats: { hp: 87, atk: 6.1, atkIntervalMs: 1000, range: 60, speed: 62, size: 1 },
    levelSkill: { id: "trong_minh", effect: { kind: "tempo", pct: [0.1, 0.15] } },
  },
  // the Qing: dark blue, brass
  {
    // as duong_ky
    id: "thanh_ky",
    side: "enemy",
    unitClass: "cavalry",
    cost: 28,
    cooldownMs: 0,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 157, atk: 10.5, atkIntervalMs: 800, range: 35, speed: 140, size: 1.3 },
    levelSkill: { id: "ky_xung", effect: { kind: "knockback", distance: [40, 70] } },
  },
  {
    // as duong_khien: a rattan shield that throws the blow back
    id: "thanh_khienmay",
    side: "enemy",
    unitClass: "shield",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 227, atk: 6.1, atkIntervalMs: 1000, range: 30, speed: 54, size: 1.15 },
    levelSkill: { id: "khien_may_thanh", effect: { kind: "reflect", pct: [0.2, 0.35] } },
  },
  {
    // as luong_mayda, slower and longer: it outranges every player unit (the heavy dial)
    id: "thanh_phao",
    side: "enemy",
    unitClass: "archer",
    cost: 40,
    cooldownMs: 0,
    ability: { kind: "splash", radius: 60 },
    stats: { hp: 180, atk: 12, atkIntervalMs: 2400, range: 280, speed: 30, size: 1.4 },
    levelSkill: { id: "phao_loat", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    // as duong_douy
    id: "thanh_dedoc",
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
    id: "thanh_tongdoc",
    side: "enemy",
    unitClass: "infantry",
    cost: 100,
    cooldownMs: 0,
    boss: true,
    stats: { hp: 2600, atk: 50, atkIntervalMs: 1200, range: 50, speed: 56, size: 2.4 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
];
