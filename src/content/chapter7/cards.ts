import type { CardDef } from "../../core/types";

/**
 * Chapter 7's four cards, gated on the hero as chapters 5-6's (design §8). Danh ho vat trau's
 * power scales the damage only; its repeat lands a second blow, and the rout keeps the longer
 * time, it never stacks. Tu chu's power lengthens the levies' life; its repeat raises six.
 */
export const cards: CardDef[] = [
  {
    id: "card_danh_ho_vat_trau",
    maxLevel: 4,
    perLevel: { target: { skillId: "danh_ho_vat_trau" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "danh_ho_vat_trau" },
    requires: { heroId: "phunghung" },
  },
  {
    id: "card_trang_si_duong_lam",
    maxLevel: 4,
    perLevel: { target: { unitId: "trang_si_duong_lam" }, stat: "power", pct: 0.04 },
    maxBonus: { target: { unitId: "trang_si_duong_lam" }, stat: "hp", pct: 0.15 },
    requires: { heroId: "phunghung" },
  },
  {
    id: "card_tu_chu",
    maxLevel: 4,
    perLevel: { target: { skillId: "tu_chu" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "tu_chu" },
    requires: { heroId: "khucthuadu" },
  },
  {
    id: "card_quan_hong_chau",
    maxLevel: 4,
    perLevel: { target: { unitId: "quan_hong_chau" }, stat: "power", pct: 0.04 },
    maxBonus: { target: { unitId: "quan_hong_chau" }, stat: "atk", pct: 0.15 },
    requires: { heroId: "khucthuadu" },
  },
];
