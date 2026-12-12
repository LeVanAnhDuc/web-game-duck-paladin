import { BARRIER_OFFSET, BASE_HP, COOLDOWN_MIN_MUL, DIFFICULTY, ENERGY } from "../balance";
import { createPool, type EnergyPool } from "../energy";
import { createRng, type Rng } from "../rng";
import { rollMissions } from "./missions";
import { createAi, type AiState } from "./enemyAi";
import { initialHero, spawnHero, type HeroState } from "./hero";
import { stageMultiplier, sumPct } from "../stats";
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
  /** never moves or attacks (a wall) but still blocks and can be destroyed */
  stationary: boolean;
  /** remaining lifetime for a temporary combatant (a wall); undefined = permanent */
  lifeMs?: number;
}

/** Defaults for the status fields every combatant carries. */
export function statusDefaults(): Pick<
  Combatant,
  "shield" | "shieldMs" | "hasteMs" | "hastePct" | "stationary"
> {
  return { shield: 0, shieldMs: 0, hasteMs: 0, hastePct: 0, stationary: false };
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
  | { type: "roundStarted"; round: number }
  | { type: "barrierDown" }
  | { type: "skillCast"; skillId: string; x: number }
  | { type: "missionComplete"; index: number }
  | { type: "heroDied" }
  | { type: "heroRespawned" }
  | { type: "ended"; result: "won" | "lost" };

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

/** Enemy stats: def stats scaled by the stage multipliers (enemies have no level or mods). */
export function enemyStats(def: UnitDef, stage: StageDef): CombatStats {
  const m = stageMultiplier(stage);
  return {
    ...def.stats,
    hp: def.stats.hp * m.hpAtk,
    atk: def.stats.atk * m.hpAtk,
    speed: def.stats.speed * m.speed,
    size: def.stats.size * m.size,
  };
}

/** The barrier stands BARRIER_OFFSET in front of the enemy base. */
export function barrierX(s: BattleState): number {
  return s.bases.enemy.x - BARRIER_OFFSET;
}

/** Puts a combatant on the field at x with full hp and emits `spawned`. */
export function addCombatant(
  s: BattleState,
  side: Side,
  def: UnitDef,
  stats: CombatStats,
  x: number,
): Combatant {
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
  const enemyBaseHp = BASE_HP * stageMultiplier(stage).hpAtk;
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
  };
  spawnHero(s);
  return s;
}
