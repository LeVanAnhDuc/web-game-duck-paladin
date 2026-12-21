import type { CardDef } from "../../core/types";

/**
 * Chapter 4's four cards, the same shapes as chapter 3's signature-skill and star-unit cards,
 * gated on the hero so a player who has not met Ngo Quyen or bought Tran Hung Dao never sees
 * them. Hich tuong si cast twice only heals again (an inspire never stacks max hp, §4.3b).
 */
export const cards: CardDef[] = [
  {
    id: "card_coc_bach_dang",
    maxLevel: 4,
    perLevel: { target: { skillId: "coc_bach_dang" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "coc_bach_dang" },
    requires: { heroId: "ngoquyen" },
  },
  {
    id: "card_hich_tuong_si",
    maxLevel: 4,
    perLevel: { target: { skillId: "hich_tuong_si" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "hich_tuong_si" },
    requires: { heroId: "tranhungdao" },
  },
  {
    id: "card_linh_dong_coc",
    maxLevel: 4,
    perLevel: { target: { unitId: "linh_dong_coc" }, stat: "power", pct: 0.04 },
    maxBonus: { target: { unitId: "linh_dong_coc" }, stat: "hp", pct: 0.15 },
    requires: { heroId: "ngoquyen" },
  },
  {
    id: "card_sat_that",
    maxLevel: 4,
    perLevel: { target: { unitId: "sat_that" }, stat: "power", pct: 0.04 },
    maxBonus: { target: { unitId: "sat_that" }, stat: "atk", pct: 0.15 },
    requires: { heroId: "tranhungdao" },
  },
];
