import type { CardDef } from "../../core/types";

/**
 * Chapter 2's four cards (chapters-2-5 design §1: the cards of the new skills and units).
 * Same shapes as chapter 1's signature-skill and star-unit cards, gated on the hero, so a
 * player who has not met Hai Ba Trung or bought Ba Trieu is never offered them.
 */
export const cards: CardDef[] = [
  {
    id: "card_hich_me_linh",
    maxLevel: 4,
    perLevel: { target: { skillId: "hich_me_linh" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "hich_me_linh" },
    requires: { heroId: "haibatrung" },
  },
  {
    id: "card_voi_xung_tran",
    maxLevel: 4,
    perLevel: { target: { skillId: "voi_xung_tran" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "voi_xung_tran" },
    requires: { heroId: "batrieu" },
  },
  {
    id: "card_voi_me_linh",
    maxLevel: 4,
    perLevel: { target: { unitId: "voi_me_linh" }, stat: "power", pct: 0.04 },
    maxBonus: { target: { unitId: "voi_me_linh" }, stat: "hp", pct: 0.15 },
    requires: { heroId: "haibatrung" },
  },
  {
    id: "card_cung_no_nui",
    maxLevel: 4,
    perLevel: { target: { unitId: "cung_no_nui" }, stat: "power", pct: 0.04 },
    maxBonus: { kind: "pierce", pct: 0.15 },
    requires: { heroId: "batrieu" },
  },
];
