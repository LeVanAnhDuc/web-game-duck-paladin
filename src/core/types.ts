export type TerrainId = "village" | "plain" | "bamboo" | "mountain" | "river";
export type Difficulty = "easy" | "normal" | "hard";
export type UnitClass =
  | "infantry"
  | "spear"
  | "cavalry"
  | "archer"
  | "shield"
  | "support";

export interface CombatStats {
  hp: number;
  atk: number;
  atkIntervalMs: number;
  range: number;
  speed: number;
  size: number;
}

export type UnitAbility =
  | { kind: "heal"; amount: number; radius: number }
  | { kind: "aura"; stat: "atk" | "speed"; pct: number; radius: number }
  | { kind: "splash"; radius: number }
  | { kind: "charge"; bonusPct: number };

export interface UnitDef {
  id: string;
  side: "player" | "enemy";
  unitClass: UnitClass;
  cost: number;
  cooldownMs: number;
  stats: CombatStats;
  heroId?: string;
  unlockPrice?: number;
  levelPriceBase?: number;
  ability?: UnitAbility;
  elite?: boolean;
  boss?: boolean;
}

export interface HeroDef {
  id: string;
  affinity: TerrainId;
  stats: CombatStats;
  signatureSkillId: string;
  uniqueUnitIds: string[];
  price: number;
  levelPriceBase: number;
}

export type SkillEffect =
  | { kind: "damage"; amount: number; radius: number; offset: number }
  | { kind: "heal"; amount: number }
  | { kind: "shield"; amount: number; durationMs: number }
  | { kind: "unitEnergy"; amount: number }
  | { kind: "haste"; pct: number; durationMs: number }
  | { kind: "wall"; hp: number; damage: number; radius: number; durationMs: number }
  /**
   * every living ally unit (not the hero, not walls) hits `pct` harder for `durationMs`;
   * with `shout`, the war cry also hits the foes in front (`offset`/`radius` as `damage`)
   */
  | {
      kind: "rally";
      pct: number;
      durationMs: number;
      shout?: { amount: number; radius: number; offset: number };
    }
  /**
   * a charge down the lane: every foe from the hero to `length` ahead takes `amount` and
   * is shoved `knockback` back towards its own side
   */
  | { kind: "trample"; amount: number; length: number; knockback: number };

export interface SkillDef {
  id: string;
  cost: number;
  cooldownMs: number;
  effect: SkillEffect;
  plusPct: number;
  price: number;
  signature: boolean;
}

export type StatKey =
  | keyof CombatStats
  | "unitEnergyRegen"
  | "skillEnergyRegen"
  | "baseHp"
  | "goldGain"
  | "respawnMs"
  /** summon cooldown, as a negative pct (economy target) */
  | "unitCooldown"
  /** skill cooldown, as a negative pct (economy target) */
  | "skillCooldown";

export type ModTarget =
  | "units"
  | "hero"
  | "base"
  | "economy"
  | { unitClass: UnitClass }
  | { unitId: string }
  | { skillId: string };

export interface Modifier {
  target: ModTarget;
  stat: StatKey | "power";
  pct: number;
}

export interface ItemDef {
  id: string;
  price: number;
  mods: Modifier[];
  plusPct: number;
}

export type SpecialBonus =
  | { kind: "pierce"; pct: number }
  | { kind: "repeatSkill"; skillId: string }
  | { kind: "killEnergy"; amount: number };

/**
 * Diminishing returns (ADR-0008): levels 1..kneeLevel add `perLevel.pct` each, every later
 * level adds `pctAfterKnee`.
 */
export interface CardCurve {
  kneeLevel: number;
  pctAfterKnee: number;
}

export interface CardDef {
  id: string;
  maxLevel: number;
  perLevel: Modifier;
  /** Absent: every level adds `perLevel.pct`. */
  curve?: CardCurve;
  maxBonus: Modifier | SpecialBonus;
  /** Spec 5.10: a card is only offered for things the player has. Every field must hold. */
  requires?: { heroId?: string; unitId?: string; skillId?: string; unitClass?: UnitClass };
}

export type MissionKind = "kill" | "summon" | "cast" | "holdBase";
export interface MissionTemplate {
  kind: MissionKind;
  target: number;
}

export interface DropEntry {
  kind: "skill" | "item";
  defId: string;
  plus: [number, number];
  weight: number;
}

export interface StageDef {
  id: string;
  chapter: number;
  index: number;
  terrain: TerrainId;
  length: number;
  rounds: [number, number];
  quotaPerRound: number;
  boss: boolean;
  enemyPool: string[];
  eliteId: string;
  bossId?: string;
  goldReward: number;
  missions: number;
  drops?: DropEntry[];
  /**
   * The monsters' level on this stage, rising across the whole campaign. Data only for now:
   * the next wave replaces STAGE_SCALING + CHAPTER_SCALING with per-level enemy stats
   * (ADR-0009 will be superseded). Not read by the core yet.
   */
  enemyLevel?: number;
}

/**
 * One chapter of the campaign. Chapter N opens when the last stage of chapter N-1 is won;
 * opening it gifts `giftHeroIds` and puts its other heroes on sale (chapters-2-5 design §1).
 */
export interface ChapterDef {
  id: number;
  /** Every hero this chapter introduces, gifted or sold. */
  heroIds: string[];
  /** Heroes granted for free the moment the chapter opens. */
  giftHeroIds: string[];
  /**
   * Level this chapter's heroes join at, gifted or bought, capped at the strongest owned
   * hero (src/core/campaign giftLevel). Absent: level 1.
   */
  giftLevel?: number;
}

export interface ContentIndex {
  units: Record<string, UnitDef>;
  heroes: Record<string, HeroDef>;
  skills: Record<string, SkillDef>;
  items: Record<string, ItemDef>;
  cards: Record<string, CardDef>;
  stages: StageDef[];
  missionTemplates: MissionTemplate[];
  giftHeroIds: string[];
  starterUnitIds: string[];
  /**
   * The campaign's chapters. Absent means a single chapter: no hero is chapter-gated and
   * every stage is chapter 1's (the shape test fixtures use).
   */
  chapters?: ChapterDef[];
}
