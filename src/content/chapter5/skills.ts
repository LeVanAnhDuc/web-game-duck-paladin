import type { SkillDef } from "../../core/types";

export const skills: SkillDef[] = [
  // signature skills (come with the hero, never sold)
  {
    // Than toc: the forced march, every unit runs faster and the summons come back twice as
    // fast for a while (chapters-4-5 design §5.3a). Cost and cooldown kept by the balance pass:
    // Quang Trung's floor did not move with the skill (balance-sim.md lần 8).
    id: "than_toc",
    cost: 40,
    cooldownMs: 14000,
    effect: { kind: "haste", pct: 0.6, durationMs: 6000, summonCdPct: 1 },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  {
    // Lam Son tu nghia: the Lam Son ambush rises ahead of the hero, in or behind the enemy
    // front line (§5.3b)
    id: "lam_son_tu_nghia",
    cost: 45,
    cooldownMs: 14000,
    effect: { kind: "summon", unitId: "nghia_quan_lamson", count: 3, lifeMs: 10000, spacing: 30, offset: 160 },
    plusPct: 0.06,
    price: 0,
    signature: true,
  },
  // common skills
  {
    // Hoa phao: a gun shot lands far ahead, a narrower Sam set thrown further
    id: "hoa_phao",
    cost: 50,
    cooldownMs: 14000,
    effect: { kind: "damage", amount: 200, radius: 80, offset: 280 },
    plusPct: 0.05,
    price: 900,
    signature: false,
  },
  {
    // An Tet som: the army keeps Tet early before the march, every unit heals, more than Hoi mau
    id: "an_tet_som",
    cost: 40,
    cooldownMs: 12000,
    effect: { kind: "heal", amount: 250 },
    plusPct: 0.05,
    price: 950,
    signature: false,
  },
];
