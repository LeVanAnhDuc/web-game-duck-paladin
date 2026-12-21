import type { UnitDef } from "../../core/types";

/**
 * Chapter 5 star units (chapters-4-5 design §5.4), on chapter 1's price yardstick (hp * dps
 * near 50 per energy cost, range and splash priced in). Roles and level skills map onto
 * existing units by analogy (docs/specs/unit-roles/design.md): the hammock bearers are a cheap,
 * fast stream that takes turns carrying and so wears hits well, the Tay Son elephant is a
 * heavier voi_me_linh, the Lam Son levies fight like the Hoan Chau ones (also what Lam Son tu
 * nghia summons), and the fire lance is a short-ranged splash. voi_tayson and hoa_ho are each
 * hero's dearest, so the bot saves for them (design §2.3); their costs start the balance pass.
 */
export const playerUnits: UnitDef[] = [
  // Quang Trung: the Tay Son army
  {
    // two carry one in a hammock and take turns: the forced march's cheap stream. They fight
    // with the carrying poles, so a pole's reach (60). Range must be at least BARRIER_OFFSET
    // (60): player units stop at the barrier, 60 px short of the enemy gate where monsters
    // spawn, so a shorter reach never hits the gate's archers and guns. At 59 Quang Trung's
    // floor read 0% at 5-5, at 60 98% (balance-sim.md, lần 8; plan Task 9 floor clause)
    id: "tayson_vong",
    side: "player",
    unitClass: "infantry",
    role: "melee",
    cost: 15,
    cooldownMs: 1500,
    heroId: "quangtrung",
    levelPriceBase: 25,
    stats: { hp: 75, atk: 10, atkIntervalMs: 900, range: 60, speed: 112, size: 0.95 },
    levelSkill: { id: "thay_vong", effect: { kind: "stoneskin", pct: [0.1, 0.2] } },
  },
  {
    // the Tay Son war elephant: heavier than Hai Ba Trung's, it opens with a charge
    id: "voi_tayson",
    side: "player",
    unitClass: "cavalry",
    role: "melee",
    cost: 85,
    cooldownMs: 7500,
    heroId: "quangtrung",
    levelPriceBase: 95,
    ability: { kind: "charge", bonusPct: 0.4 },
    stats: { hp: 420, atk: 16, atkIntervalMs: 1500, range: 40, speed: 100, size: 1.8 },
    levelSkill: { id: "voi_dap", effect: { kind: "stun", ms: [1000, 1500] } },
  },
  // Le Loi: the Lam Son insurgents
  {
    // long spears, cheap, stronger in a crowd
    id: "nghia_quan_lamson",
    side: "player",
    unitClass: "spear",
    role: "reach",
    cost: 15,
    cooldownMs: 1500,
    heroId: "leloi",
    levelPriceBase: 25,
    stats: { hp: 62, atk: 9, atkIntervalMs: 800, range: 70, speed: 96, size: 0.95 },
    levelSkill: { id: "dong_long_lam_son", effect: { kind: "crowd", perAlly: [0.03, 0.04], max: [0.15, 0.2], radius: 90 } },
  },
  {
    // the fire lance: shorter than a bow, its flame spreads over the crowd
    id: "hoa_ho",
    side: "player",
    unitClass: "infantry",
    role: "ranged",
    cost: 40,
    cooldownMs: 4000,
    heroId: "leloi",
    levelPriceBase: 45,
    ability: { kind: "splash", radius: 55 },
    stats: { hp: 90, atk: 24, atkIntervalMs: 1300, range: 130, speed: 70, size: 1 },
    levelSkill: { id: "lua_xuyen", effect: { kind: "pierce", extra: [1, 2], pct: 0.6, depth: 50 } },
  },
];
