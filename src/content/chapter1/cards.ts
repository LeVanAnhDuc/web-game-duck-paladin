import type { CardDef, Modifier, UnitClass } from "../../core/types";

const CLASSES: UnitClass[] = ["infantry", "spear", "cavalry", "archer", "shield", "support"];

const unitClassCards = (): CardDef[] =>
  CLASSES.flatMap((c): CardDef[] => [
    {
      id: `card_${c}_atk`,
      maxLevel: 5,
      perLevel: { target: { unitClass: c }, stat: "atk", pct: 0.04 },
      maxBonus: { target: { unitClass: c }, stat: "hp", pct: 0.08 },
      requires: { unitClass: c },
    },
    {
      id: `card_${c}_hp`,
      maxLevel: 5,
      perLevel: { target: { unitClass: c }, stat: "hp", pct: 0.04 },
      maxBonus: { target: { unitClass: c }, stat: "atk", pct: 0.08 },
      requires: { unitClass: c },
    },
  ]);

/** Common skills need the skill owned; signature skills need their hero. */
const skillCard = (
  id: string,
  skillId: string,
  maxLevel: number,
  requires: CardDef["requires"] = { skillId },
): CardDef => ({
  id,
  maxLevel,
  perLevel: { target: { skillId }, stat: "power", pct: 0.05 },
  maxBonus: { kind: "repeatSkill", skillId },
  requires,
});

const starCard = (
  id: string,
  unitId: string,
  heroId: string,
  maxBonus: CardDef["maxBonus"],
): CardDef => ({
  id,
  maxLevel: 4,
  perLevel: { target: { unitId }, stat: "power", pct: 0.04 },
  maxBonus,
  requires: { heroId },
});

const heroMod = (stat: Modifier["stat"], pct: number): Modifier => ({
  target: "hero",
  stat,
  pct,
});

const list: CardDef[] = [
  ...unitClassCards(),
  // hero
  {
    id: "card_hero_atk",
    maxLevel: 5,
    perLevel: heroMod("atk", 0.04),
    maxBonus: { kind: "pierce", pct: 0.1 },
  },
  {
    id: "card_hero_hp",
    maxLevel: 5,
    perLevel: heroMod("hp", 0.04),
    maxBonus: heroMod("atk", 0.08),
  },
  {
    id: "card_hero_speed",
    maxLevel: 3,
    perLevel: heroMod("speed", 0.05),
    maxBonus: heroMod("hp", 0.1),
  },
  // economy and base
  {
    id: "card_base_hp",
    maxLevel: 5,
    perLevel: { target: "base", stat: "baseHp", pct: 0.06 },
    maxBonus: { target: "hero", stat: "respawnMs", pct: -0.2 },
  },
  {
    id: "card_unit_energy",
    maxLevel: 5,
    perLevel: { target: "economy", stat: "unitEnergyRegen", pct: 0.04 },
    maxBonus: { kind: "killEnergy", amount: 2 },
  },
  {
    id: "card_skill_energy",
    maxLevel: 5,
    perLevel: { target: "economy", stat: "skillEnergyRegen", pct: 0.04 },
    maxBonus: { target: "economy", stat: "unitEnergyRegen", pct: 0.08 },
  },
  {
    id: "card_gold",
    maxLevel: 4,
    perLevel: { target: "economy", stat: "goldGain", pct: 0.05 },
    maxBonus: { target: "economy", stat: "goldGain", pct: 0.1 },
  },
  {
    id: "card_respawn",
    maxLevel: 3,
    perLevel: { target: "hero", stat: "respawnMs", pct: -0.1 },
    maxBonus: { target: "hero", stat: "hp", pct: 0.1 },
  },
  // common skills
  skillCard("card_hoi_mau", "hoi_mau", 4),
  skillCard("card_mua_ten", "mua_ten", 4),
  skillCard("card_khien", "khien", 4),
  skillCard("card_com_nam", "com_nam", 3),
  skillCard("card_sam_set", "sam_set", 4),
  skillCard("card_trong_tran", "trong_tran", 4),
  // signature skills
  skillCard("card_nho_tre", "nho_tre", 4, { heroId: "giong" }),
  skillCard("card_doi_non", "doi_non", 4, { heroId: "sontinh" }),
  // star units
  starCard("card_ngua_sat", "ngua_sat", "giong", { kind: "pierce", pct: 0.15 }),
  starCard("card_voi_chin_nga", "voi_chin_nga", "sontinh", {
    target: { unitId: "voi_chin_nga" },
    stat: "hp",
    pct: 0.15,
  }),
];

export const cards: CardDef[] = list;
