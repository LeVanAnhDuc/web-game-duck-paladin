import type { HeroDef } from "../../core/types";

/**
 * Chapter 5 heroes (docs/specs/chapters-4-5/design.md §5.2): Quang Trung is gifted when the
 * chapter opens and favours the plain his forced march crossed; Le Loi is sold and favours the
 * mountains of Lam Son. A little sturdier than the chapter 4 heroes, as chapter 4 was over
 * chapter 3; the balance pass kept them and moved tayson_vong's reach instead (units.ts).
 */
export const heroes: HeroDef[] = [
  {
    id: "quangtrung",
    affinity: "plain",
    signatureSkillId: "than_toc",
    uniqueUnitIds: ["tayson_vong", "voi_tayson"],
    price: 0,
    levelPriceBase: 150,
    stats: { hp: 840, atk: 32, atkIntervalMs: 900, range: 50, speed: 108, size: 1.25 },
  },
  {
    id: "leloi",
    affinity: "mountain",
    signatureSkillId: "lam_son_tu_nghia",
    uniqueUnitIds: ["nghia_quan_lamson", "hoa_ho"],
    price: 4000,
    levelPriceBase: 160,
    stats: { hp: 900, atk: 33, atkIntervalMs: 900, range: 50, speed: 104, size: 1.25 },
  },
];
