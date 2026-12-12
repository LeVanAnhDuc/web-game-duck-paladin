import type { SkillDef } from "../../core/types";

export const skills: SkillDef[] = [
  // signature skills (come with the hero, never sold)
  {
    // Hich Me Linh: the call to arms, every unit on the field hits harder for a while
    id: "hich_me_linh",
    cost: 40,
    cooldownMs: 14000,
    effect: { kind: "rally", pct: 0.25, durationMs: 6000, shout: { amount: 120, radius: 90, offset: 60 } },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  {
    // Voi xung tran: the elephant charges down the lane and throws the line back
    id: "voi_xung_tran",
    cost: 45,
    cooldownMs: 12000,
    effect: { kind: "trample", amount: 140, length: 220, knockback: 80 },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  // common skills
  {
    id: "hoa_cong",
    cost: 50,
    cooldownMs: 14000,
    effect: { kind: "damage", amount: 160, radius: 120, offset: 260 },
    plusPct: 0.05,
    price: 700,
    signature: false,
  },
  {
    id: "khi_the",
    cost: 35,
    cooldownMs: 14000,
    effect: { kind: "rally", pct: 0.15, durationMs: 6000 },
    plusPct: 0.05,
    price: 650,
    signature: false,
  },
];
