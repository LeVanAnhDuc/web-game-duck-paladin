import type { UnitDef } from "../../core/types";

/**
 * Monsters. Their cost is what the enemy AI pays from its own energy pool. Costs follow
 * sqrt(hp * dps) (massed fights reward cheap bodies), with an_cung's range priced in; see
 * docs/specs/chapter-1/balance-sim.md.
 */
export const enemyUnits: UnitDef[] = [
  {
    id: "an_giao",
    side: "enemy",
    unitClass: "infantry",
    cost: 15,
    cooldownMs: 0,
    stats: { hp: 80, atk: 8, atkIntervalMs: 1000, range: 30, speed: 72, size: 1 },
  },
  {
    id: "an_cung",
    side: "enemy",
    unitClass: "archer",
    cost: 20,
    cooldownMs: 0,
    stats: { hp: 45, atk: 12, atkIntervalMs: 1000, range: 150, speed: 64, size: 1 },
  },
  {
    id: "an_khien",
    side: "enemy",
    unitClass: "shield",
    cost: 21,
    cooldownMs: 0,
    stats: { hp: 200, atk: 6, atkIntervalMs: 1000, range: 30, speed: 56, size: 1.1 },
  },
  {
    id: "an_chienxa",
    side: "enemy",
    unitClass: "cavalry",
    cost: 26,
    cooldownMs: 0,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 150, atk: 10, atkIntervalMs: 800, range: 35, speed: 136, size: 1.3 },
  },
  {
    id: "an_phuthuy",
    side: "enemy",
    unitClass: "support",
    cost: 20,
    cooldownMs: 0,
    ability: { kind: "aura", stat: "atk", pct: 0.15, radius: 140 },
    stats: { hp: 90, atk: 6, atkIntervalMs: 1000, range: 60, speed: 64, size: 1 },
  },
  {
    id: "an_thuchien",
    side: "enemy",
    unitClass: "spear",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 110, atk: 13, atkIntervalMs: 1000, range: 45, speed: 72, size: 1 },
  },
  {
    id: "an_tinhnhue",
    side: "enemy",
    unitClass: "shield",
    cost: 60,
    cooldownMs: 0,
    elite: true,
    stats: { hp: 500, atk: 18, atkIntervalMs: 1000, range: 35, speed: 64, size: 1.6 },
  },
  {
    id: "an_tuong",
    side: "enemy",
    unitClass: "infantry",
    cost: 90,
    cooldownMs: 0,
    boss: true,
    stats: { hp: 2200, atk: 45, atkIntervalMs: 1200, range: 45, speed: 56, size: 2.4 },
  },
];
