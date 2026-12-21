import type { HeroDef } from "../../core/types";

/**
 * Chapter 6 heroes (docs/specs/chapter-6/design.md §2): Ly Thuong Kiet is gifted when the
 * chapter opens and favours the river of the Nhu Nguyet line; Le Hoan is sold (the bought
 * hero's price climbs 500 a chapter, Le Loi 4000) and favours the mountains of Chi Lang.
 * One step sturdier than the chapter 5 heroes, as chapter 5 was over chapter 4; the numbers
 * are starting points for the Task 5 balance pass.
 */
export const heroes: HeroDef[] = [
  {
    id: "lythuongkiet",
    affinity: "river",
    signatureSkillId: "nam_quoc_son_ha",
    uniqueUnitIds: ["quan_nhu_nguyet", "no_song_cau"],
    price: 0,
    levelPriceBase: 170,
    stats: { hp: 880, atk: 34, atkIntervalMs: 900, range: 50, speed: 108, size: 1.25 },
  },
  {
    id: "lehoan",
    affinity: "mountain",
    signatureSkillId: "phuc_kich_chi_lang",
    uniqueUnitIds: ["quan_thap_dao", "ky_hoa_lu"],
    price: 4500,
    levelPriceBase: 180,
    stats: { hp: 940, atk: 35, atkIntervalMs: 900, range: 50, speed: 104, size: 1.25 },
  },
];
