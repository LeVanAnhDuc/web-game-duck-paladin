import type { UnitDef } from "../../core/types";

/**
 * Chapter 3 monsters: the Liang army first, the Tang arriving later (chapter-3 design §4.5).
 * Base stats are chapter-neutral, at enemy level 1 like chapters 1 and 2: the stage's enemy
 * level carries the step up (ADR-0012, ADR-0015). Costs follow the chapter 1 rule,
 * sqrt(hp * dps) with range priced in. Level skills by role (unit-roles design §3).
 * The spear, bow, strategist, horse and shield carry chapter 2's Han stats exactly (han_kich,
 * han_no, han_quansai, han_ky, han_khien) at the same costs: a first draft 2-6% stronger at
 * the same cost would have hidden a chapter step in the base stats (balance-sim.md lần 6).
 * The catapult is a deliberate exception to the price rule: at atk 12 sqrt(hp * dps) alone says
 * about 30, but its 260 range and splash on the crowd the bot packs behind its front unit make
 * it the heaviest unit of the chapter (one copy moves a stage 15-30 points). Its cost of 40
 * also sets how many arrive per round, which the tuned chapter 3 pools rely on.
 */
export const enemyUnits: UnitDef[] = [
  // the Liang: black armour, dark red cloth
  {
    id: "luong_giao",
    side: "enemy",
    unitClass: "spear",
    cost: 18,
    cooldownMs: 0,
    stats: { hp: 105, atk: 9.6, atkIntervalMs: 1000, range: 45, speed: 72, size: 1 },
    levelSkill: { id: "kich_xuyen", effect: { kind: "pierce", extra: [1, 2], pct: 0.5, depth: 50 } },
  },
  {
    id: "luong_cung",
    side: "enemy",
    unitClass: "archer",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 48, atk: 14, atkIntervalMs: 1100, range: 170, speed: 64, size: 1 },
    levelSkill: { id: "ten_loan", effect: { kind: "volley", every: [5, 4], arrows: 3, pct: 0.5 } },
  },
  {
    // the catapult: slow, out-ranges every archer, its stone lands on a crowd. No cleave: the
    // bot keeps its hero on the front unit, so each cleave target's splash struck the hero
    // again (3-2 at 0% Normal, balance-sim.md lần 6); its stone shoves instead
    id: "luong_mayda",
    side: "enemy",
    unitClass: "archer",
    cost: 40,
    cooldownMs: 0,
    ability: { kind: "splash", radius: 60 },
    stats: { hp: 180, atk: 12, atkIntervalMs: 2400, range: 260, speed: 36, size: 1.4 },
    levelSkill: { id: "da_vang", effect: { kind: "knockback", distance: [30, 50] } },
  },
  {
    // the strategist: hits little, hurries the troops around him
    id: "luong_thaytuong",
    side: "enemy",
    unitClass: "support",
    cost: 22,
    cooldownMs: 0,
    ability: { kind: "aura", stat: "speed", pct: 0.2, radius: 150 },
    stats: { hp: 87, atk: 6.1, atkIntervalMs: 1000, range: 60, speed: 62, size: 1 },
    levelSkill: { id: "hieu_lenh", effect: { kind: "tempo", pct: [0.1, 0.15] } },
  },
  // the Tang: steel armour, blue-grey cloth
  {
    id: "duong_ky",
    side: "enemy",
    unitClass: "cavalry",
    cost: 28,
    cooldownMs: 0,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 157, atk: 10.5, atkIntervalMs: 800, range: 35, speed: 140, size: 1.3 },
    levelSkill: { id: "ky_xung", effect: { kind: "knockback", distance: [40, 70] } },
  },
  {
    id: "duong_khien",
    side: "enemy",
    unitClass: "shield",
    cost: 22,
    cooldownMs: 0,
    stats: { hp: 227, atk: 6.1, atkIntervalMs: 1000, range: 30, speed: 54, size: 1.15 },
    levelSkill: { id: "giap_da", effect: { kind: "stoneskin", pct: [0.1, 0.2] } },
  },
  {
    id: "duong_douy",
    side: "enemy",
    unitClass: "infantry",
    cost: 75,
    cooldownMs: 0,
    elite: true,
    stats: { hp: 600, atk: 20, atkIntervalMs: 1000, range: 40, speed: 64, size: 1.6 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
  {
    id: "duong_doho",
    side: "enemy",
    unitClass: "infantry",
    cost: 100,
    cooldownMs: 0,
    boss: true,
    stats: { hp: 2600, atk: 50, atkIntervalMs: 1200, range: 50, speed: 56, size: 2.4 },
    levelSkill: { id: "dao_lon", effect: { kind: "cleave", targets: [2, 3] } },
  },
];
