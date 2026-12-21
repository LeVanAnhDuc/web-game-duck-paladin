import type { SkillDef } from "../../core/types";

export const skills: SkillDef[] = [
  // signature skills (come with the hero, never sold)
  {
    // Van Xuan: a timber rampart in front and the home walls mended (chapter-3 design §4.3).
    // Its blow is the Ly Bi floor (balance-sim.md lần 6): without Giong's bamboo spearmen the
    // bot fields only dan binh, and at 40 damage in 60 px Ly Bi won 0-5% at 3-1/3-5/3-10. The
    // radius also decides when the bot casts (3 monsters inside it). At 3-10 the floor steps
    // from 27.5% (360) to 67.5% (400, and 450 alike), about where one blow breaks a level-21
    // catapult (180 hp x 2.2).
    id: "van_xuan",
    cost: 40,
    cooldownMs: 9000,
    effect: { kind: "wall", hp: 500, damage: 400, radius: 120, durationMs: 8000, baseHeal: 150 },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  {
    // Nghia quan Hoan Chau: three levies rise in front of the hero for a while
    id: "nghia_quan_hoan_chau",
    cost: 45,
    cooldownMs: 14000,
    effect: { kind: "summon", unitId: "nghia_binh_hoan_chau", count: 3, lifeMs: 10000, spacing: 30 },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  // common skills
  {
    // Da lan: a boulder rolled down the lane, a lighter Voi xung tran
    id: "da_lan",
    cost: 40,
    cooldownMs: 13000,
    effect: { kind: "trample", amount: 100, length: 180, knockback: 50 },
    plusPct: 0.05,
    price: 750,
    signature: false,
  },
  {
    // Phong hoa dai: the beacon tower lit, reinforcements come at once
    id: "phong_hoa_dai",
    cost: 25,
    cooldownMs: 15000,
    effect: { kind: "unitEnergy", amount: 55 },
    plusPct: 0.05,
    price: 700,
    signature: false,
  },
];
