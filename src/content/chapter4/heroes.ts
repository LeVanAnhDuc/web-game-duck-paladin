import type { HeroDef } from "../../core/types";

/**
 * Chapter 4 heroes (docs/specs/chapters-4-5/design.md §4.2): Ngo Quyen is gifted when the
 * chapter opens, Tran Hung Dao is sold. Both favour the river where their stakes and fleets
 * won; Tran Hung Dao keeps a single affinity because `HeroDef.affinity` is one terrain (design
 * §4.2). A little sturdier than the chapter 3 heroes, as chapter 3 was over chapter 2; numbers
 * are placeholders until the chapter 4 balance pass (plan Task 9).
 */
export const heroes: HeroDef[] = [
  {
    id: "ngoquyen",
    affinity: "river",
    signatureSkillId: "coc_bach_dang",
    uniqueUnitIds: ["thuy_binh_thuyen_nhe", "linh_dong_coc"],
    price: 0,
    levelPriceBase: 130,
    stats: { hp: 800, atk: 30, atkIntervalMs: 900, range: 50, speed: 104, size: 1.2 },
  },
  {
    id: "tranhungdao",
    affinity: "river",
    signatureSkillId: "hich_tuong_si",
    uniqueUnitIds: ["sat_that", "thuy_binh_tran"],
    price: 3500,
    levelPriceBase: 140,
    stats: { hp: 860, atk: 32, atkIntervalMs: 900, range: 50, speed: 104, size: 1.25 },
  },
];
