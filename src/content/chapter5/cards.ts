import type { CardDef } from "../../core/types";

/**
 * Chapter 5's four cards, gated on the hero as chapter 4's. Than toc cast twice changes nothing
 * (a running rush keeps the larger of each value, design §5.3a), so its max level adds power
 * instead of repeatSkill; Lam Son tu nghia's repeat brings six ambushers.
 */
export const cards: CardDef[] = [
  {
    id: "card_than_toc",
    maxLevel: 4,
    perLevel: { target: { skillId: "than_toc" }, stat: "power", pct: 0.05 },
    maxBonus: { target: { skillId: "than_toc" }, stat: "power", pct: 0.1 },
    requires: { heroId: "quangtrung" },
  },
  {
    id: "card_lam_son_tu_nghia",
    maxLevel: 4,
    perLevel: { target: { skillId: "lam_son_tu_nghia" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "lam_son_tu_nghia" },
    requires: { heroId: "leloi" },
  },
  {
    id: "card_voi_tayson",
    maxLevel: 4,
    perLevel: { target: { unitId: "voi_tayson" }, stat: "power", pct: 0.04 },
    maxBonus: { target: { unitId: "voi_tayson" }, stat: "hp", pct: 0.15 },
    requires: { heroId: "quangtrung" },
  },
  {
    id: "card_hoa_ho",
    maxLevel: 4,
    perLevel: { target: { unitId: "hoa_ho" }, stat: "power", pct: 0.04 },
    maxBonus: { kind: "pierce", pct: 0.15 },
    requires: { heroId: "leloi" },
  },
];
