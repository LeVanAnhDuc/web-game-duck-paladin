import type { CardDef } from "../../core/types";

/**
 * Chapter 3's four cards, the same shapes as chapter 2's signature-skill and star-unit cards,
 * gated on the hero so a player who has not met Ly Bi or bought Mai Thuc Loan never sees them.
 */
export const cards: CardDef[] = [
  {
    id: "card_van_xuan",
    maxLevel: 4,
    perLevel: { target: { skillId: "van_xuan" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "van_xuan" },
    requires: { heroId: "lybi" },
  },
  {
    id: "card_nghia_quan_hoan_chau",
    maxLevel: 4,
    perLevel: { target: { skillId: "nghia_quan_hoan_chau" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "nghia_quan_hoan_chau" },
    requires: { heroId: "maithucloan" },
  },
  {
    id: "card_no_thanh",
    maxLevel: 4,
    perLevel: { target: { unitId: "no_thanh" }, stat: "power", pct: 0.04 },
    maxBonus: { kind: "pierce", pct: 0.15 },
    requires: { heroId: "lybi" },
  },
  {
    id: "card_dan_phu_da",
    maxLevel: 4,
    perLevel: { target: { unitId: "dan_phu_da" }, stat: "power", pct: 0.04 },
    maxBonus: { target: { unitId: "dan_phu_da" }, stat: "hp", pct: 0.15 },
    requires: { heroId: "maithucloan" },
  },
];
