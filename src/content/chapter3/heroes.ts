import type { HeroDef } from "../../core/types";

/**
 * Chapter 3 heroes (docs/specs/chapter-3/design.md §4.2): Ly Bi is gifted when the chapter
 * opens and favours the citadel he raised; Mai Thuc Loan is sold and favours the plain his
 * Hoan Chau levies marched over. Both fight on foot, a little sturdier than the chapter 2
 * riders; numbers are placeholders until the chapter 3 balance pass (plan Task 8).
 */
export const heroes: HeroDef[] = [
  {
    id: "lybi",
    affinity: "citadel",
    signatureSkillId: "van_xuan",
    uniqueUnitIds: ["quan_van_xuan", "no_thanh"],
    price: 0,
    levelPriceBase: 100,
    stats: { hp: 760, atk: 28, atkIntervalMs: 900, range: 50, speed: 100, size: 1.2 },
  },
  {
    id: "maithucloan",
    affinity: "plain",
    signatureSkillId: "nghia_quan_hoan_chau",
    uniqueUnitIds: ["nghia_binh_hoan_chau", "dan_phu_da"],
    price: 3000,
    levelPriceBase: 120,
    stats: { hp: 820, atk: 30, atkIntervalMs: 900, range: 50, speed: 104, size: 1.2 },
  },
];
