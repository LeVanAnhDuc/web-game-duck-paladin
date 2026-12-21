import type { UnitDef } from "../../core/types";

/**
 * Chapter 4 monsters: the Southern Han first (938), the Yuan later (1288), chapters-4-5
 * design §4.5. Base stats are chapter-neutral, at enemy level 1 (ADR-0012, ADR-0015): the
 * stage's enemy level carries the step up. A troop "as X" takes X's stats and cost exactly
 * and changes only what has a reason (chapter3/enemies.ts: base stats nudged up hide a
 * chapter step). Costs follow the chapter 1 rule, sqrt(hp * dps) with range priced in.
 */
export const enemyUnits: UnitDef[] = [
  // the Southern Han: olive and brass
  {
    // as luong_giao: the hook spear
    id: "namhan_thuy",
    side: "enemy",
    unitClass: "spear",
    cost: 18,
    cooldownMs: 0,
    stats: { hp: 105, atk: 9.6, atkIntervalMs: 1000, range: 45, speed: 72, size: 1 },
    levelSkill: { id: "giao_moc", effect: { kind: "pierce", extra: [1, 2], pct: 0.5, depth: 50 } },
  },
  {
    // as han_thuy (chapter 2's tower ship): slow, a wall of hp; a shield because it soaks
    id: "namhan_thuyen",
    side: "enemy",
    unitClass: "shield",
    cost: 34,
    cooldownMs: 0,
    stats: { hp: 367, atk: 12.2, atkIntervalMs: 1400, range: 40, speed: 40, size: 1.5 },
    levelSkill: { id: "dam_man", effect: { kind: "cleave", targets: [2, 3] } },
  },
  {
    // as han_quansai: the war drummer hits little, the troops around him hit harder and hold
    id: "namhan_trong",
    side: "enemy",
    unitClass: "support",
    cost: 22,
    cooldownMs: 0,
    ability: { kind: "aura", stat: "atk", pct: 0.2, defPct: 0.05, radius: 150 },
    stats: { hp: 87, atk: 6.1, atkIntervalMs: 1000, range: 60, speed: 62, size: 1 },
    levelSkill: { id: "hoi_trong", effect: { kind: "tempo", pct: [0.1, 0.15] } },
  },
  // the Yuan: grey fur, brown leather
  {
    // a horse archer: a shorter bow than luong_cung, on a fast horse
    id: "nguyen_kycung",
    side: "enemy",
    unitClass: "cavalry",
    role: "ranged",
    cost: 24,
    cooldownMs: 0,
    stats: { hp: 60, atk: 12, atkIntervalMs: 1100, range: 140, speed: 110, size: 1.3 },
    levelSkill: { id: "cung_ngua", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    // heavier and slower than duong_ky
    id: "nguyen_thietky",
    side: "enemy",
    unitClass: "cavalry",
    cost: 32,
    cooldownMs: 0,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 200, atk: 11, atkIntervalMs: 850, range: 35, speed: 120, size: 1.35 },
    levelSkill: { id: "vo_sat", effect: { kind: "stun", ms: [1000, 1500] } },
  },
  {
    // as duong_khien
    id: "nguyen_khien",
    side: "enemy",
    unitClass: "shield",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 227, atk: 6.1, atkIntervalMs: 1000, range: 30, speed: 54, size: 1.15 },
    levelSkill: { id: "giap_da", effect: { kind: "stoneskin", pct: [0.1, 0.2] } },
  },
  {
    // as duong_douy
    id: "nguyen_vanho",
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
    id: "nguyen_nguyensoai",
    side: "enemy",
    unitClass: "infantry",
    cost: 100,
    cooldownMs: 0,
    boss: true,
    stats: { hp: 2600, atk: 50, atkIntervalMs: 1200, range: 50, speed: 56, size: 2.4 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
];
