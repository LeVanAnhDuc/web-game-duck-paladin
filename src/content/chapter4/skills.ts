import type { SkillDef } from "../../core/types";

export const skills: SkillDef[] = [
  // signature skills (come with the hero, never sold)
  {
    // Coc Bach Dang: stakes rise in front of the hero, wound and slow the foes on them
    // (chapters-4-5 design §4.3a). Blow and radius are placeholders for the balance pass.
    id: "coc_bach_dang",
    cost: 40,
    cooldownMs: 10000,
    effect: { kind: "damage", amount: 300, radius: 110, offset: 80, slow: { pct: 0.4, durationMs: 3000 } },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  {
    // Hich tuong si: the proclamation, every unit gains max hp for a while and heals (§4.3b)
    id: "hich_tuong_si",
    cost: 45,
    cooldownMs: 14000,
    effect: { kind: "inspire", hpPct: 0.2, healPct: 0.15, durationMs: 8000 },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  // common skills
  {
    // Thuyen moi: a decoy boat across the lane, a wall that does not mend the base
    id: "thuyen_moi",
    cost: 35,
    cooldownMs: 12000,
    effect: { kind: "wall", hp: 450, damage: 30, radius: 60, durationMs: 7000 },
    plusPct: 0.05,
    price: 800,
    signature: false,
  },
  {
    // Hoi nghi Dien Hong: the whole country of one mind, a shield on every unit
    id: "hoi_dien_hong",
    cost: 35,
    cooldownMs: 12000,
    effect: { kind: "shield", amount: 300, durationMs: 7000 },
    plusPct: 0.05,
    price: 850,
    signature: false,
  },
];
