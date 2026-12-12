import type { UnitDef } from "../../core/types";

/**
 * Chapter 2 monsters: the Han army (chapters-2-5 design §2). Base stats are chapter-neutral,
 * at enemy level 1 like chapter 1's: the stage's enemy level (13 and up) carries the step up
 * from chapter 1 (ADR-0012, replacing ADR-0009's ×1.25 per chapter). Costs follow the
 * chapter 1 rule, sqrt(hp * dps) with range priced in; the per-stage pools and levels are
 * tuned with `pnpm sim` (docs/specs/chapter-1/balance-sim.md). Level skills by role:
 * docs/specs/unit-roles/design.md §3.
 */
export const enemyUnits: UnitDef[] = [
  {
    id: "han_kich",
    side: "enemy",
    unitClass: "spear",
    cost: 18,
    cooldownMs: 0,
    stats: { hp: 105, atk: 9.6, atkIntervalMs: 1000, range: 45, speed: 72, size: 1 },
    levelSkill: { id: "kich_xuyen", effect: { kind: "pierce", extra: [1, 2], pct: 0.5, depth: 50 } },
  },
  {
    id: "han_no",
    side: "enemy",
    unitClass: "archer",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 48, atk: 14, atkIntervalMs: 1100, range: 170, speed: 64, size: 1 },
    levelSkill: { id: "no_ban_loat", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    id: "han_khien",
    side: "enemy",
    unitClass: "shield",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 227, atk: 6.1, atkIntervalMs: 1000, range: 30, speed: 54, size: 1.15 },
    // a common shield gets stoneskin, not reflect: reflect on a swarm of shields shredded the
    // cheap spear stream a normal player fields (0% at 2-1 in the first sim)
    levelSkill: { id: "giap_da", effect: { kind: "stoneskin", pct: [0.1, 0.2] } },
  },
  {
    id: "han_ky",
    side: "enemy",
    unitClass: "cavalry",
    cost: 28,
    cooldownMs: 0,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 157, atk: 10.5, atkIntervalMs: 800, range: 35, speed: 140, size: 1.3 },
    levelSkill: { id: "ky_xung", effect: { kind: "knockback", distance: [40, 70] } },
  },
  {
    // the river tower ship: slow, a wall of hp
    id: "han_thuy",
    side: "enemy",
    unitClass: "infantry",
    cost: 34,
    cooldownMs: 0,
    stats: { hp: 367, atk: 12.2, atkIntervalMs: 1400, range: 40, speed: 40, size: 1.5 },
    levelSkill: { id: "may_bac_da", effect: { kind: "cleave", targets: [2, 3] } },
  },
  {
    // the officer: hits little, makes the troops around him hit harder
    id: "han_quansai",
    side: "enemy",
    unitClass: "support",
    cost: 22,
    cooldownMs: 0,
    ability: { kind: "aura", stat: "atk", pct: 0.2, radius: 150 },
    stats: { hp: 87, atk: 6.1, atkIntervalMs: 1000, range: 60, speed: 62, size: 1 },
    levelSkill: { id: "hieu_lenh", effect: { kind: "tempo", pct: [0.1, 0.15] } },
  },
  {
    id: "han_hieuuy",
    side: "enemy",
    unitClass: "shield",
    cost: 70,
    cooldownMs: 0,
    elite: true,
    stats: { hp: 567, atk: 19.2, atkIntervalMs: 1000, range: 35, speed: 64, size: 1.6 },
    levelSkill: { id: "khien_gai", effect: { kind: "reflect", pct: [0.15, 0.25] } },
  },
  {
    id: "han_thaithu",
    side: "enemy",
    unitClass: "infantry",
    cost: 100,
    cooldownMs: 0,
    boss: true,
    stats: { hp: 2444, atk: 48, atkIntervalMs: 1200, range: 50, speed: 56, size: 2.4 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
];
