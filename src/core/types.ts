export type TerrainId = "village" | "plain" | "bamboo" | "mountain" | "river" | "citadel";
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
  /** heals `amount` × the unit's level multiplier on the weakest hurt ally within `radius` */
  | { kind: "heal"; amount: number; radius: number }
  /**
   * allies within `radius` get +`pct` of `stat`, and +`defPct` damage reduction; both grow by
   * `perLevel` for every level of the source above 1 (unit-roles design §1)
   */
  | { kind: "aura"; stat: "atk" | "speed"; pct: number; radius: number; defPct?: number; perLevel?: number }
  | { kind: "splash"; radius: number }
  | { kind: "charge"; bonusPct: number };

/**
 * How a unit fights (unit-roles design §1). `healer` and `drummer` are supports: they never
 * walk past the frontmost own melee / reach / guard unit. A `guard` has no attack: with a
 * foe in range it raises its shield (`UnitDef.block`).
 */
export type UnitRole = "melee" | "reach" | "ranged" | "healer" | "drummer" | "guard";

/**
 * A level skill's value at the unlock level and at the strong level (SKILL_LEVELS). Shares
 * and timings in between are interpolated by level; counts step up at the strong level.
 */
export type SkillPair = readonly [number, number];

export type LevelSkillEffect =
  /** a share of the damage melee attackers deal to this unit is dealt back to them */
  | { kind: "reflect"; pct: SkillPair }
  /** each hit also strikes up to `extra` foes within `depth` behind the target, at `pct` */
  | { kind: "pierce"; extra: SkillPair; pct: number; depth: number }
  /** every `every`-th shot looses `arrows` arrows at `pct` each, nearest foes in range first */
  | { kind: "volley"; every: SkillPair; arrows: number; pct: number }
  /** +`perAlly` atk for each living same-kind ally within `radius`, at most `max` */
  | { kind: "crowd"; perAlly: SkillPair; max: SkillPair; radius: number }
  /** every `everyMs` the heal is `mul` times as strong and goes to the weakest ally in range */
  | { kind: "surge"; everyMs: SkillPair; mul: number }
  /** the unit's aura also makes allies attack `pct` faster */
  | { kind: "tempo"; pct: SkillPair }
  /** the charge's first hit shoves the target `distance` back */
  | { kind: "knockback"; distance: SkillPair }
  /** each hit strikes the `targets` nearest foes in range at full damage */
  | { kind: "cleave"; targets: SkillPair }
  /** the charge's first hit stuns the target for `ms` */
  | { kind: "stun"; ms: SkillPair }
  /** takes `pct` less damage */
  | { kind: "stoneskin"; pct: SkillPair };

/** A unit's level skill: off below SKILL_LEVELS.unlock, stronger from SKILL_LEVELS.strong. */
export interface LevelSkillDef {
  /** i18n key of the skill's name. */
  id: string;
  effect: LevelSkillEffect;
}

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
  /** Absent: derived from class and ability (core roles.ts roleOf). */
  role?: UnitRole;
  /** Share of every hit it takes that is ignored (0..1). */
  defense?: number;
  /** Extra damage reduction while a guard holds its shield up. */
  block?: number;
  levelSkill?: LevelSkillDef;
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
  /**
   * `slow`: every living foe hit walks `pct` slower for `durationMs` (attack interval untouched);
   * a running slow keeps the stronger pct and the longer time. `stun`: every foe hit and still
   * alive stands still and does not attack for `ms` (a boss for `ms / 2`; walls and the hero
   * never); a running stun keeps the longer time. `rout`: every foe hit and still alive turns
   * and walks back towards its own base for `ms` without attacking (a boss for `ms / 2`; walls
   * and the hero never); a running rout keeps the longer time. `power` scales the damage only.
   */
  | {
      kind: "damage";
      amount: number;
      radius: number;
      offset: number;
      slow?: { pct: number; durationMs: number };
      stun?: { ms: number };
      rout?: { ms: number };
    }
  /**
   * every living foe within `radius` of `heroX + offset` deals `pct` less damage with all its
   * hits for `durationMs` (the damage it takes is unchanged); a running weaken keeps the
   * stronger pct and the longer time. `power` scales nothing.
   */
  | { kind: "weaken"; pct: number; radius: number; offset: number; durationMs: number }
  | { kind: "heal"; amount: number }
  | { kind: "shield"; amount: number; durationMs: number }
  | { kind: "unitEnergy"; amount: number }
  /**
   * every living ally unit (not the hero, not walls) walks `pct` (× power) faster for `durationMs`.
   * With `summonCdPct`, the battle also rushes (`BattleState.rush`): unit summon cooldowns count
   * down `1 + summonCdPct` times as fast and every unit arriving meanwhile gets the haste for the
   * time left. `power` never scales `summonCdPct`.
   */
  | { kind: "haste"; pct: number; durationMs: number; summonCdPct?: number }
  /** `baseHeal` (× power) is also restored to the player base, never past its max hp */
  | { kind: "wall"; hp: number; damage: number; radius: number; durationMs: number; baseHeal?: number }
  /**
   * `count` temporary allies of `unitId`, `spacing` px apart from `heroX + offset` (default 0),
   * clamped to the lane, vanishing after `lifeMs` (× power). Costs no unit energy and does not
   * count for "summon N units" missions.
   */
  | { kind: "summon"; unitId: string; count: number; lifeMs: number; spacing: number; offset?: number }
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
  | { kind: "trample"; amount: number; length: number; knockback: number }
  /**
   * every living ally unit (not the hero, not walls) gains `hpPct` of its current max hp for
   * `durationMs`, then heals `healPct` × max hp × power. A recast only refreshes the time; on
   * expiry the added max hp goes away and hp is capped, never killing.
   */
  | { kind: "inspire"; hpPct: number; healPct: number; durationMs: number };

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
  /**
   * The monsters' level on this stage at Normal, rising across the whole campaign. It drives
   * their hp/atk/speed/size and unlocks their level skills (ADR-0012); Easy and Hard shift
   * it by DIFFICULTY[d].enemyLevelOffset. Absent: level 1.
   */
  enemyLevel?: number;
  /**
   * Past the level cap (ADR-0018): multiplies the hp and atk of every monster spawned on this
   * stage and the enemy base hp, at every difficulty, after the level multiplier. Absent: 1.
   * Read it through `enemyPowerFor`.
   */
  enemyPower?: number;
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
  /**
   * The skills and items this chapter adds to the drop pool (ADR-0016). Kind comes from whether
   * the id is in `ContentIndex.skills` or `.items`; stages of chapter N draw from chapters <= N.
   */
  dropIds: string[];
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
