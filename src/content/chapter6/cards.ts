import type { CardDef } from "../../core/types";

/**
 * Chapter 6's four cards, gated on the hero as chapter 5's. Nam quoc son ha gets none: a weaken
 * has no power to scale and a second cast keeps the same pct and time, so a power card or a
 * repeat would be dead. Ly Thuong Kiet's two cards go to his star units instead. Phuc kich
 * Chi Lang's repeat lands a second blow; the stun keeps the longer time, it never stacks.
 */
export const cards: CardDef[] = [
  {
    id: "card_quan_nhu_nguyet",
    maxLevel: 4,
    perLevel: { target: { unitId: "quan_nhu_nguyet" }, stat: "power", pct: 0.04 },
    maxBonus: { target: { unitId: "quan_nhu_nguyet" }, stat: "hp", pct: 0.15 },
    requires: { heroId: "lythuongkiet" },
  },
  {
    id: "card_no_song_cau",
    maxLevel: 4,
    perLevel: { target: { unitId: "no_song_cau" }, stat: "power", pct: 0.04 },
    maxBonus: { kind: "pierce", pct: 0.15 },
    requires: { heroId: "lythuongkiet" },
  },
  {
    id: "card_phuc_kich_chi_lang",
    maxLevel: 4,
    perLevel: { target: { skillId: "phuc_kich_chi_lang" }, stat: "power", pct: 0.05 },
    maxBonus: { kind: "repeatSkill", skillId: "phuc_kich_chi_lang" },
    requires: { heroId: "lehoan" },
  },
  {
    id: "card_ky_hoa_lu",
    maxLevel: 4,
    perLevel: { target: { unitId: "ky_hoa_lu" }, stat: "power", pct: 0.04 },
    maxBonus: { target: { unitId: "ky_hoa_lu" }, stat: "atk", pct: 0.15 },
    requires: { heroId: "lehoan" },
  },
];
