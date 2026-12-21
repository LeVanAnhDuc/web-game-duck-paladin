import type { SkillDef } from "../../core/types";

export const skills: SkillDef[] = [
  // signature skills (come with the hero, never sold)
  {
    // Danh ho vat trau: the legend says Phung Hung could fight a tiger and wrestle a buffalo.
    // A heavy blow ahead; every foe it hits and leaves alive turns and runs (rout, chapter-7
    // design §4). Starting numbers for the balance pass.
    id: "danh_ho_vat_trau",
    cost: 45,
    cooldownMs: 14000,
    effect: { kind: "damage", amount: 260, radius: 100, offset: 160, rout: { ms: 2500 } },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  {
    // Dung quyen tu chu: the Hong Chau chief raises his levies, three of them for a while
    // ahead of the hero. Reuses summon on purpose: the chapter has one new mechanic only (§2).
    id: "tu_chu",
    cost: 50,
    cooldownMs: 16000,
    effect: { kind: "summon", unitId: "quan_hong_chau", count: 3, lifeMs: 10000, spacing: 30, offset: 160 },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  // common skills
  {
    // Trong hoi Duong Lam: the village drums, the troops march faster. Unlike Than toc it does
    // not hurry the summons (no summonCdPct, design §8)
    id: "trong_hoi_duong_lam",
    cost: 40,
    cooldownMs: 14000,
    effect: { kind: "haste", pct: 0.4, durationMs: 6000 },
    plusPct: 0.05,
    price: 1100,
    signature: false,
  },
  {
    // Luy tre lang: the village's bamboo hedge covers the whole troop, a step over Hoi nghi
    // Dien Hong's shield
    id: "luy_tre_lang",
    cost: 40,
    cooldownMs: 13000,
    effect: { kind: "shield", amount: 350, durationMs: 7000 },
    plusPct: 0.05,
    price: 1150,
    signature: false,
  },
];
