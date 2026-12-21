import { ROUND_PAUSE_MS } from "../balance";
import { trySpend } from "../energy";
import { recordRoundEnd } from "./missions";
import { addCombatant, enemyStats, type BattleState } from "./state";
import type { UnitDef } from "../types";

export interface AiState {
  spentThisRound: number;
  quota: number;
  /** enemy chosen but not yet paid for; kept until the pool can afford it */
  pendingSpawnId: string | null;
  /** false until the first step has announced round 1 */
  started: boolean;
  /** test switch: a disabled AI never announces rounds or spawns */
  enabled: boolean;
}

export function createAi(quota: number): AiState {
  return { spentThisRound: 0, quota, pendingSpawnId: null, started: false, enabled: true };
}

/** Picks a random monster from the stage pool using the battle rng. */
export function pickEnemy(s: BattleState): UnitDef {
  const id = s.rng.pick(s.cfg.stage.enemyPool);
  return s.cfg.content.units[id] as UnitDef;
}

const isFinalRound = (s: BattleState): boolean => s.round >= s.roundsTotal;

function spawnEnemy(s: BattleState, def: UnitDef): void {
  addCombatant(s, "enemy", def, enemyStats(def, s.enemyLevel, s.enemyPower), s.bases.enemy.x, s.enemyLevel, {
    level: s.enemySkillLevel,
    smooth: true,
  });
}

function startRound(s: BattleState): void {
  s.events.push({ type: "roundStarted", round: s.round });
  s.ai.spentThisRound = 0;
  if (!isFinalRound(s)) return;
  s.barrierUp = false;
  s.events.push({ type: "barrierDown" });
  const { stage, content } = s.cfg;
  const id = stage.boss && stage.bossId ? stage.bossId : stage.eliteId;
  spawnEnemy(s, content.units[id] as UnitDef); // free: no energy is spent
}

/** Enemy decision for one tick. The world keeps running during a round pause; only spawning stops. */
export function tickAi(s: BattleState, dtMs: number): void {
  const ai = s.ai;
  if (!ai.enabled) return;
  if (!ai.started) {
    ai.started = true;
    startRound(s);
  }

  if (s.phase === "roundPause") {
    s.phaseTimerMs -= dtMs;
    if (s.phaseTimerMs > 0) return;
    s.phaseTimerMs = 0;
    s.phase = "fighting";
    s.round += 1;
    startRound(s);
  }
  if (s.phase !== "fighting") return;

  const final = isFinalRound(s);
  if (!final && ai.spentThisRound >= ai.quota) {
    s.phase = "roundPause";
    s.phaseTimerMs = ROUND_PAUSE_MS;
    recordRoundEnd(s);
    return;
  }

  const def = ai.pendingSpawnId
    ? (s.cfg.content.units[ai.pendingSpawnId] as UnitDef)
    : pickEnemy(s);
  ai.pendingSpawnId = def.id;
  if (!trySpend(s.energy.enemy, def.cost)) return;
  ai.pendingSpawnId = null;
  ai.spentThisRound += def.cost;
  spawnEnemy(s, def);
}
