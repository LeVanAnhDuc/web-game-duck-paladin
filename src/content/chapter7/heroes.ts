import type { HeroDef } from "../../core/types";

/**
 * Chapter 7 heroes (docs/specs/chapter-7/design.md §2): Phung Hung is gifted when the chapter
 * opens and favours the village of Duong Lam, his home; Khuc Thua Du is sold (the bought hero's
 * price climbs 500 a chapter, Le Hoan 4500) and favours the plain of Hong Chau. One step above
 * the chapter 6 heroes: Phung Hung leans on attack (the strength of the legend), Khuc Thua Du on
 * hp. The numbers are starting points for the Task 5 balance pass.
 */
export const heroes: HeroDef[] = [
  {
    id: "phunghung",
    affinity: "village",
    signatureSkillId: "danh_ho_vat_trau",
    uniqueUnitIds: ["trang_si_duong_lam", "cung_phong_chau"],
    price: 0,
    levelPriceBase: 190,
    stats: { hp: 920, atk: 37, atkIntervalMs: 900, range: 50, speed: 106, size: 1.25 },
  },
  {
    id: "khucthuadu",
    affinity: "plain",
    signatureSkillId: "tu_chu",
    uniqueUnitIds: ["quan_hong_chau", "trong_hong_chau"],
    price: 5000,
    levelPriceBase: 200,
    stats: { hp: 980, atk: 35, atkIntervalMs: 900, range: 50, speed: 104, size: 1.25 },
  },
];
