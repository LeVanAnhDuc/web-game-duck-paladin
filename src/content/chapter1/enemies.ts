import type { UnitDef } from "../../core/types";

/**
 * Monsters. Their cost is what the enemy AI pays from its own energy pool. Costs follow
 * sqrt(hp * dps) (massed fights reward cheap bodies), with an_cung's range priced in; see
 * docs/specs/chapter-1/balance-sim.md. Stats are at enemy level 1: the stage's enemy level
 * scales them like a unit's level (ADR-0012), and from level 8 each one fights with its
 * role's skill (docs/specs/unit-roles/design.md §3).
 */
export const enemyUnits: UnitDef[] = [
  {
    id: "an_giao",
    side: "enemy",
    unitClass: "infantry",
    cost: 15,
    cooldownMs: 0,
    stats: { hp: 84, atk: 8.4, atkIntervalMs: 1000, range: 30, speed: 72, size: 1 },
    levelSkill: { id: "bay_dan", effect: { kind: "crowd", perAlly: [0.03, 0.04], max: [0.15, 0.2], radius: 90 } },
  },
  {
    id: "an_cung",
    side: "enemy",
    unitClass: "archer",
    cost: 20,
    cooldownMs: 0,
    stats: { hp: 47, atk: 12.6, atkIntervalMs: 1000, range: 150, speed: 64, size: 1 },
    levelSkill: { id: "ten_loan", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    id: "an_khien",
    side: "enemy",
    unitClass: "shield",
    cost: 21,
    cooldownMs: 0,
    stats: { hp: 211, atk: 6.3, atkIntervalMs: 1000, range: 30, speed: 56, size: 1.1 },
    levelSkill: { id: "giap_da", effect: { kind: "stoneskin", pct: [0.1, 0.2] } },
  },
  {
    id: "an_chienxa",
    side: "enemy",
    unitClass: "cavalry",
    cost: 26,
    cooldownMs: 0,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 158, atk: 10.5, atkIntervalMs: 800, range: 35, speed: 136, size: 1.3 },
    levelSkill: { id: "xe_huc", effect: { kind: "knockback", distance: [40, 70] } },
  },
  {
    id: "an_phuthuy",
    side: "enemy",
    unitClass: "support",
    cost: 20,
    cooldownMs: 0,
    ability: { kind: "aura", stat: "atk", pct: 0.15, radius: 140 },
    stats: { hp: 95, atk: 6.3, atkIntervalMs: 1000, range: 60, speed: 64, size: 1 },
    levelSkill: { id: "bua_thuc", effect: { kind: "tempo", pct: [0.1, 0.15] } },
  },
  {
    id: "an_thuchien",
    side: "enemy",
    unitClass: "spear",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 116, atk: 13.7, atkIntervalMs: 1000, range: 45, speed: 72, size: 1 },
    levelSkill: { id: "vuot_cao", effect: { kind: "cleave", targets: [2, 3] } },
  },
  {
    id: "an_tinhnhue",
    side: "enemy",
    unitClass: "shield",
    cost: 60,
    cooldownMs: 0,
    elite: true,
    stats: { hp: 527, atk: 19, atkIntervalMs: 1000, range: 35, speed: 64, size: 1.6 },
    levelSkill: { id: "khien_gai", effect: { kind: "reflect", pct: [0.15, 0.25] } },
  },
  {
    id: "an_tuong",
    side: "enemy",
    unitClass: "infantry",
    cost: 90,
    cooldownMs: 0,
    boss: true,
    stats: { hp: 2320, atk: 47.4, atkIntervalMs: 1200, range: 45, speed: 56, size: 2.4 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
];
