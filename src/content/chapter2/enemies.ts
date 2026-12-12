import type { UnitDef } from "../../core/types";

/**
 * Chapter 2 monsters: the Han army (chapters-2-5 design §2). STAGE_SCALING restarts at
 * each chapter's stage 1 and CHAPTER_SCALING adds x1.25 (ADR-0009), so these base stats
 * carry the rest of the step up: per energy point they hit about as hard as chapter 1's
 * monsters at its last stages. Costs follow the chapter 1 rule, sqrt(hp * dps) with range
 * priced in; the per-stage pools are tuned with `pnpm sim` (docs/specs/chapter-1/balance-sim.md).
 */
export const enemyUnits: UnitDef[] = [
  {
    id: "han_kich",
    side: "enemy",
    unitClass: "spear",
    cost: 18,
    cooldownMs: 0,
    stats: { hp: 120, atk: 11, atkIntervalMs: 1000, range: 45, speed: 72, size: 1 },
  },
  {
    id: "han_no",
    side: "enemy",
    unitClass: "archer",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 55, atk: 16, atkIntervalMs: 1100, range: 170, speed: 64, size: 1 },
  },
  {
    id: "han_khien",
    side: "enemy",
    unitClass: "shield",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 260, atk: 7, atkIntervalMs: 1000, range: 30, speed: 54, size: 1.15 },
  },
  {
    id: "han_ky",
    side: "enemy",
    unitClass: "cavalry",
    cost: 28,
    cooldownMs: 0,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 180, atk: 12, atkIntervalMs: 800, range: 35, speed: 140, size: 1.3 },
  },
  {
    // the river tower ship: slow, a wall of hp
    id: "han_thuy",
    side: "enemy",
    unitClass: "infantry",
    cost: 34,
    cooldownMs: 0,
    stats: { hp: 420, atk: 14, atkIntervalMs: 1400, range: 40, speed: 40, size: 1.5 },
  },
  {
    // the officer: hits little, makes the troops around him hit harder
    id: "han_quansai",
    side: "enemy",
    unitClass: "support",
    cost: 22,
    cooldownMs: 0,
    ability: { kind: "aura", stat: "atk", pct: 0.2, radius: 150 },
    stats: { hp: 100, atk: 7, atkIntervalMs: 1000, range: 60, speed: 62, size: 1 },
  },
  {
    id: "han_hieuuy",
    side: "enemy",
    unitClass: "shield",
    cost: 70,
    cooldownMs: 0,
    elite: true,
    stats: { hp: 650, atk: 22, atkIntervalMs: 1000, range: 35, speed: 64, size: 1.6 },
  },
  {
    id: "han_thaithu",
    side: "enemy",
    unitClass: "infantry",
    cost: 100,
    cooldownMs: 0,
    boss: true,
    stats: { hp: 2800, atk: 55, atkIntervalMs: 1200, range: 50, speed: 56, size: 2.4 },
  },
];
