import type { SkillDef } from "../../core/types";

export const skills: SkillDef[] = [
  // signature skills (come with the hero, never sold)
  {
    // Nam quoc son ha: the poem rings over the river and the Song ahead lose heart, hitting
    // softer for a while (chapter-6 design §4.1). Starting numbers for the balance pass.
    id: "nam_quoc_son_ha",
    cost: 40,
    cooldownMs: 14000,
    effect: { kind: "weaken", pct: 0.3, radius: 200, offset: 160, durationMs: 5000 },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  {
    // Phuc kich Chi Lang: the ambush falls on a stretch ahead, wounds and stuns (§4.2)
    id: "phuc_kich_chi_lang",
    cost: 45,
    cooldownMs: 13000,
    effect: { kind: "damage", amount: 250, radius: 100, offset: 180, stun: { ms: 1500 } },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  // common skills
  {
    // Tien phat che nhan: strike first to break the enemy's preparation, a charge down the
    // lane that shoves the front back, longer and harder than Da lan
    id: "tien_phat_che_nhan",
    cost: 45,
    cooldownMs: 13000,
    effect: { kind: "trample", amount: 180, length: 240, knockback: 60 },
    plusPct: 0.05,
    price: 1000,
    signature: false,
  },
  {
    // Chien luy Nhu Nguyet: a palisade rises across the lane and the base is mended behind it
    id: "chien_luy_nhu_nguyet",
    cost: 40,
    cooldownMs: 12000,
    effect: { kind: "wall", hp: 600, damage: 40, radius: 60, durationMs: 8000, baseHeal: 100 },
    plusPct: 0.05,
    price: 1050,
    signature: false,
  },
];
