import type { HeroDef } from "../../core/types";

/**
 * Chapter 2 heroes (docs/specs/chapters-2-5/design.md §2): Hai Ba Trung is gifted when the
 * chapter opens, Ba Trieu is sold. Both ride war elephants, hence the size and the slower
 * swing than Giong's.
 */
export const heroes: HeroDef[] = [
  {
    id: "haibatrung",
    affinity: "plain",
    signatureSkillId: "hich_me_linh",
    uniqueUnitIds: ["nu_binh", "voi_me_linh"],
    price: 0,
    levelPriceBase: 90,
    stats: { hp: 700, atk: 28, atkIntervalMs: 850, range: 50, speed: 110, size: 1.5 },
  },
  {
    id: "batrieu",
    affinity: "mountain",
    signatureSkillId: "voi_xung_tran",
    uniqueUnitIds: ["nghia_binh_cuu_chan", "cung_no_nui"],
    price: 2500,
    levelPriceBase: 110,
    stats: { hp: 800, atk: 26, atkIntervalMs: 900, range: 55, speed: 100, size: 1.5 },
  },
];
