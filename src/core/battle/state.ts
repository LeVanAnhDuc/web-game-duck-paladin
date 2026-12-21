import { BARRIER_OFFSET, BASE_HP, COOLDOWN_MIN_MUL, DIFFICULTY, ENERGY } from "../balance";
import { createPool, type EnergyPool } from "../energy";
import { createRng, type Rng } from "../rng";
import { rollMissions } from "./missions";
import { createAi, type AiState } from "./enemyAi";
import { initialHero, spawnHero, type HeroState } from "./hero";
import { resolveLevelSkill, roleOf, type ResolvedSkill } from "../levelSkills";
import { enemyLevelFor, enemyLevelMultiplier, enemyPowerFor, resolveStats, sumPct } from "../stats";
import type {
  CombatStats,
  ContentIndex,
  Difficulty,
  HeroDef,
  ModTarget,
  Modifier,
  SkillDef,
  MissionKind,
  SpecialBonus,
  StageDef,
  UnitAbility,
  UnitClass,
  UnitDef,
  UnitRole,
} from "../types";

export type Side = "player" | "enemy";

export interface Combatant {
  id: number;
  side: Side;
  unitId: string;
  x: number;
  hp: number;
  maxHp: number;
  stats: CombatStats;
  unitClass: UnitClass;
  atkTimerMs: number;
  ability?: UnitAbility;
  /** true until the first hit of a unit with a `charge` ability lands */
  chargeReady: boolean;
  isHero?: boolean;
  /** temporary absorb pool, depleted before hp; cleared when `shieldMs` runs out */
  shield: number;
  shieldMs: number;
  /** speed bonus (fraction) while `hasteMs` > 0 */
  hasteMs: number;
  hastePct: number;
  /** attack bonus (fraction) from a `rally` skill while `rallyMs` > 0; absent = none */
  rallyMs?: number;
  rallyPct?: number;
  /** walk speed cut (fraction) from a damage skill's `slow` while `slowMs` > 0 */
  slowPct: number;
  slowMs: number;
  /** cut (fraction) of every hit this unit deals, from a `weaken` skill while `weakenMs` > 0 */
  weakenPct: number;
  weakenMs: number;
  /** max hp an `inspire` skill added, taken back when `inspireMs` runs out */
  inspireAdd: number;
  /** max hp before the `inspire`, restored exactly at expiry (subtracting the add leaves float residue) */
  inspireBase: number;
  inspireMs: number;
  /** never moves or attacks (a wall) but still blocks and can be destroyed */
  stationary: boolean;
  /** remaining lifetime for a temporary combatant (a wall); undefined = permanent */
  lifeMs?: number;
  /** unit level (player: roster level, hero: hero level, enemy: the battle's enemy level) */
  level: number;
  role: UnitRole;
  /** own damage reduction share (UnitDef.defense) */
  defense: number;
  /** extra damage reduction while blocking (UnitDef.block) */
  block: number;
  /** a guard with a foe in range: its shield is up (recomputed every tick) */
  blocking: boolean;
  /** shares from allied auras this tick: attack, walk speed, damage reduction, attack speed */
  auraAtk: number;
  auraSpeed: number;
  auraDef: number;
  auraTempo: number;
  /** the unlocked level skill at this unit's level, null while locked */
  skill: ResolvedSkill | null;
  /** attacks landed so far (volley counts them) */
  shots: number;
  /** time left until a `surge` heal is ready */
  skillTimerMs: number;
  /** while > 0 the unit neither moves nor attacks */
  stunMs: number;
  /** while > 0 the unit walks back towards its own base and does not attack */
  routMs: number;
}

/** Defaults for the status fields every combatant carries. */
export function statusDefaults(): Pick<
  Combatant,
  | "shield"
  | "shieldMs"
  | "hasteMs"
  | "hastePct"
  | "slowPct"
  | "slowMs"
  | "weakenPct"
  | "weakenMs"
  | "inspireAdd"
  | "inspireBase"
  | "inspireMs"
  | "stationary"
  | "level"
  | "role"
  | "defense"
  | "block"
  | "blocking"
  | "auraAtk"
  | "auraSpeed"
  | "auraDef"
  | "auraTempo"
  | "skill"
  | "shots"
  | "skillTimerMs"
  | "stunMs"
  | "routMs"
> {
  return {
    shield: 0,
    shieldMs: 0,
    hasteMs: 0,
    hastePct: 0,
    slowPct: 0,
    slowMs: 0,
    weakenPct: 0,
    weakenMs: 0,
    inspireAdd: 0,
    inspireBase: 0,
    inspireMs: 0,
    stationary: false,
    level: 1,
    role: "melee",
    defense: 0,
    block: 0,
    blocking: false,
    auraAtk: 0,
    auraSpeed: 0,
    auraDef: 0,
    auraTempo: 0,
    skill: null,
    shots: 0,
    skillTimerMs: 0,
    stunMs: 0,
    routMs: 0,
  };
}

export interface BaseState {
  hp: number;
  maxHp: number;
  x: number;
}

export interface MissionState {
  kind: MissionKind;
  /** kill/summon/cast: how many; holdBase: the base hp percent to keep at each round end */
  target: number;
  progress: number;
  done: boolean;
}

export type BattlePhase = "fighting" | "roundPause" | "won" | "lost";

export interface RosterEntry {
  def: UnitDef;
  level: number;
}

export interface BattleConfig {
  content: ContentIndex;
  stage: StageDef;
  difficulty: Difficulty;
  hero: { def: HeroDef; level: number };
  roster: RosterEntry[];
  skills: { signature: SkillDef; slots: ({ def: SkillDef; plus: number } | null)[] };
  mods: Modifier[];
  specials: SpecialBonus[];
  seed: number;
}

export type Command =
  | { type: "move"; dir: -1 | 0 | 1 }
  | { type: "summon"; rosterIndex: number }
  | { type: "cast"; slot: 0 | 1 | 2 | "sig" };

export type BattleEvent =
  | { type: "spawned"; id: number; side: Side; unitId: string }
  | { type: "died"; id: number; side: Side; unitId: string }
  | { type: "baseHit"; side: Side }
  /** a skill restored `amount` hp (the hp actually gained) to the player base */
  | { type: "baseHealed"; side: "player"; amount: number }
  | { type: "roundStarted"; round: number }
  | { type: "barrierDown" }
  | { type: "skillCast"; skillId: string; x: number }
  | { type: "missionComplete"; index: number }
  | { type: "heroDied" }
  | { type: "heroRespawned" }
  /**
   * A level skill fired (unit-roles design §2), for the battle effects: `id` is the unit
   * whose skill it is, `targets` the combatants it touched (reflect: the attacker; surge:
   * the healed ally).
   */
  | { type: "unitSkill"; skill: UnitSkillKind; id: number; targets: number[] }
  | { type: "ended"; result: "won" | "lost" };

/** The level skills that announce themselves (the passive ones never do). */
export type UnitSkillKind = "reflect" | "pierce" | "volley" | "surge" | "knockback" | "cleave" | "stun" | "rout";

export interface BattleState {
  cfg: BattleConfig;
  rng: Rng;
  nowMs: number;
  phase: BattlePhase;
  phaseTimerMs: number;
  round: number;
  roundsTotal: number;
  barrierUp: boolean;
  ai: AiState;
  nextId: number;
  units: Combatant[];
  hero: HeroState;
  bases: { player: BaseState; enemy: BaseState };
  energy: { unit: EnergyPool; skill: EnergyPool; enemy: EnergyPool };
  /**
   * Remaining cooldown ms, and the full length each one started with (cards can shorten
   * later cooldowns mid-battle; the HUD ring is measured against the length at start).
   */
  cooldowns: {
    units: number[];
    skills: Record<string, number>;
    unitTotals: number[];
    skillTotals: Record<string, number>;
  };
  missions: MissionState[];
  events: BattleEvent[];
  /** time handed to `advance` that has not yet filled a whole tick */
  accMs: number;
  /** commands from an `advance` call that ran zero steps; applied by the next step */
  pendingCommands: Command[];
  /** every monster's level this battle: the stage's enemyLevel at this difficulty (ADR-0012) */
  enemyLevel: number;
  /** the stage's enemy power (ADR-0018): multiplies every monster's hp/atk and the enemy base hp */
  enemyPower: number;
  /** the level monsters' skills resolve at: the stage's Normal level, whatever the difficulty */
  enemySkillLevel: number;
  /**
   * A `haste` with `summonCdPct` running (Than toc): while `ms` > 0 unit cooldowns count down
   * `1 + cdPct` times as fast and every player unit arriving gets `speedPct` haste for the time
   * left. All 0 when idle.
   */
  rush: { speedPct: number; cdPct: number; ms: number };
}

/**
 * A player unit's combat stats at `level`: base stats through the level curve, the terrain
 * buff (its own hero on the hero's affinity terrain) and the battle's modifiers.
 */
export function resolvePlayerUnitStats(cfg: BattleConfig, def: UnitDef, level: number): CombatStats {
  const { hero, stage, mods } = cfg;
  return resolveStats(def.stats, {
    level,
    buffed: def.heroId === hero.def.id && hero.def.affinity === stage.terrain,
    mods,
    match: unitMatch(def),
  });
}

/** Modifier target matcher for a unit: 'units', its class, or its id. */
export function unitMatch(def: { id: string; unitClass: UnitClass }): (t: ModTarget) => boolean {
  return (t) => {
    if (t === "units") return true;
    if (typeof t !== "object") return false;
    if ("unitClass" in t) return t.unitClass === def.unitClass;
    if ("unitId" in t) return t.unitId === def.id;
    return false;
  };
}

export const heroMatch = (t: ModTarget): boolean => t === "hero";
const economyMatch = (t: ModTarget): boolean => t === "economy";
const baseMatch = (t: ModTarget): boolean => t === "base";

/**
 * Enemy stats: def stats scaled by the enemy level (ADR-0012), then hp and atk by the stage's
 * enemy power (ADR-0018; 1 leaves them exact); enemies have no mods.
 */
export function enemyStats(def: UnitDef, level: number, power = 1): CombatStats {
  const m = enemyLevelMultiplier(level);
  return {
    ...def.stats,
    hp: def.stats.hp * m.hpAtk * power,
    atk: def.stats.atk * m.hpAtk * power,
    speed: def.stats.speed * m.speed,
    size: def.stats.size * m.size,
  };
}

/** The barrier stands BARRIER_OFFSET in front of the enemy base. */
export function barrierX(s: BattleState): number {
  return s.bases.enemy.x - BARRIER_OFFSET;
}

/**

 * Puts a combatant on the field at x with full hp and emits `spawned`. `level` sets its heal /
 * aura strength; `skill` says at which level its level skill resolves (locked below
 * SKILL_LEVELS.unlock) and whether counts ramp smoothly. Monsters pass the stage's Normal
 * level there (s.enemySkillLevel), so difficulty moves their stats, not their skills.
 */
export function addCombatant(
  s: BattleState,
  side: Side,
  def: UnitDef,
  stats: CombatStats,
  x: number,
  level = 1,
  skillAt: { level: number; smooth: boolean } = { level, smooth: false },
): Combatant {
  const skill = resolveLevelSkill(def.levelSkill, skillAt.level, skillAt.smooth);
  const c: Combatant = {
    id: s.nextId++,
    side,
    unitId: def.id,
    x,
    hp: stats.hp,
    maxHp: stats.hp,
    stats,
    unitClass: def.unitClass,
    atkTimerMs: 0,
    chargeReady: def.ability?.kind === "charge",
    ...statusDefaults(),
    level,
    role: roleOf(def),
    defense: def.defense ?? 0,
    block: def.block ?? 0,
    skill,
    // the first surge comes one full wait after the healer arrives
    skillTimerMs: skill?.kind === "surge" ? skill.everyMs : 0,
  };
  if (def.ability) c.ability = def.ability;
  s.units.push(c);
  s.events.push({ type: "spawned", id: c.id, side, unitId: def.id });
  return c;
}

/** Unit energy regen per second after economy modifiers. */
export function unitRegenPerSec(mods: Modifier[]): number {
  return ENERGY.unitRegenPerSec * (1 + sumPct(mods, "unitEnergyRegen", economyMatch));
}

/** Skill energy regen per second after economy modifiers. */
export function skillRegenPerSec(mods: Modifier[]): number {
  return ENERGY.skillRegenPerSec * (1 + sumPct(mods, "skillEnergyRegen", economyMatch));
}

/**
 * Cooldown multiplier from the economy modifiers of one stat: 1 + their summed (negative)
 * pct, floored at COOLDOWN_MIN_MUL (ADR-0008).
 */
function cooldownMul(mods: Modifier[], stat: "unitCooldown" | "skillCooldown"): number {
  return Math.max(COOLDOWN_MIN_MUL, 1 + sumPct(mods, stat, economyMatch));
}

/** The cooldown a summon of `def` starts under `mods`. */
export function summonCooldownMs(def: UnitDef, mods: Modifier[]): number {
  return def.cooldownMs * cooldownMul(mods, "unitCooldown");
}

/** The cooldown a cast of `def` starts under `mods`. */
export function skillCooldownMs(def: SkillDef, mods: Modifier[]): number {
  return def.cooldownMs * cooldownMul(mods, "skillCooldown");
}

/** Player base max hp after `baseHp` modifiers. */
export function playerBaseMaxHp(mods: Modifier[]): number {
  return BASE_HP * (1 + sumPct(mods, "baseHp", baseMatch));
}

export function createBattle(cfg: BattleConfig): BattleState {
  const rng = createRng(cfg.seed);
  const { stage, mods } = cfg;
  const playerBaseHp = playerBaseMaxHp(mods);
  const enemyLevel = enemyLevelFor(stage, cfg.difficulty);
  const enemyPower = enemyPowerFor(stage);
  const enemyBaseHp = BASE_HP * enemyLevelMultiplier(enemyLevel).hpAtk * enemyPower;
  const s: BattleState = {
    cfg,
    rng,
    nowMs: 0,
    phase: "fighting",
    phaseTimerMs: 0,
    round: 1,
    roundsTotal: rng.int(stage.rounds[0], stage.rounds[1]),
    barrierUp: true,
    ai: createAi(stage.quotaPerRound),
    nextId: 1,
    units: [],
    hero: initialHero(),
    bases: {
      player: { hp: playerBaseHp, maxHp: playerBaseHp, x: 0 },
      enemy: { hp: enemyBaseHp, maxHp: enemyBaseHp, x: stage.length },
    },
    energy: {
      unit: createPool(ENERGY.unitMax, unitRegenPerSec(mods)),
      skill: createPool(ENERGY.skillMax, skillRegenPerSec(mods)),
      enemy: createPool(
        ENERGY.enemyMax,
        ENERGY.enemyRegenPerSec * DIFFICULTY[cfg.difficulty].enemyRegen,
      ),
    },
    cooldowns: { units: cfg.roster.map(() => 0), skills: {}, unitTotals: cfg.roster.map(() => 0), skillTotals: {} },
    missions: rollMissions(rng, cfg.content, stage.missions),
    events: [],
    accMs: 0,
    pendingCommands: [],
    enemyLevel,
    enemyPower,
    enemySkillLevel: enemyLevelFor(stage, "normal"),
    rush: { speedPct: 0, cdPct: 0, ms: 0 },
  };
  spawnHero(s);
  return s;
}
