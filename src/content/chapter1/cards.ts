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

/**
 * Level-20 cards with diminishing returns (ADR-0008, docs/specs/cards-wave/design.md):
 * `step` a level to 10, half of it from 11 to 20. "+%" cards use +3% (30% at 10, 45% at 20),
 * cooldown cards -2% (-20% at 10, -30% at 20).
 */
const LONG_MAX = 20;
const KNEE = 10;
const longCard = (
  id: string,
  perLevel: Modifier,
  maxBonus: CardDef["maxBonus"],
): CardDef => ({
  id,
  maxLevel: LONG_MAX,
  perLevel,
  curve: { kneeLevel: KNEE, pctAfterKnee: perLevel.pct / 2 },
  maxBonus,
});
const economy = (stat: Modifier["stat"], pct: number): Modifier => ({ target: "economy", stat, pct });
const PCT_STEP = 0.03;
const COOLDOWN_STEP = -0.02;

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
  // card_unit_energy / card_skill_energy (level 5) were folded into card_unit_regen /
  // card_skill_regen in cards-wave; save v3 moves their levels (core/save.ts)
  // level 20 since cards-wave (was 4 × +5%); save v3 maps old levels, see core/save.ts
  longCard("card_gold", economy("goldGain", PCT_STEP), economy("goldGain", 0.1)),
  {
    id: "card_respawn",
    maxLevel: 3,
    perLevel: { target: "hero", stat: "respawnMs", pct: -0.1 },
    maxBonus: { target: "hero", stat: "hp", pct: 0.1 },
  },
  // cards-wave: one card per bar and per cooldown. No max bonus touches a bar or a cooldown,
  // so cards alone cap each bar at +45% and each cooldown at -30%.
  longCard("card_unit_regen", economy("unitEnergyRegen", PCT_STEP), { kind: "killEnergy", amount: 2 }),
  longCard("card_skill_regen", economy("skillEnergyRegen", PCT_STEP), heroMod("hp", 0.1)),
  longCard("card_unit_cooldown", economy("unitCooldown", COOLDOWN_STEP), { target: "units", stat: "hp", pct: 0.05 }),
  longCard("card_skill_cooldown", economy("skillCooldown", COOLDOWN_STEP), heroMod("atk", 0.08)),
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
