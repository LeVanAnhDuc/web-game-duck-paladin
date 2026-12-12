import { RESPAWN_MS } from "../balance";
import { resolveStats, sumPct } from "../stats";
import type { CombatStats } from "../types";
import { barrierX, heroMatch, statusDefaults, type BattleState, type Combatant } from "./state";
import { countdown } from "./combat";

export interface HeroState {
  /** id of the hero's Combatant while alive, null while waiting to respawn */
  combatantId: number | null;
  x: number;
  moveDir: -1 | 0 | 1;
  respawnMs: number;
}

export function initialHero(): HeroState {
  return { combatantId: null, x: 0, moveDir: 0, respawnMs: 0 };
}

/** Respawn delay: RESPAWN_MS scaled by `respawnMs` hero modifiers, never below 0. */
export function respawnDelay(s: BattleState): number {
  return Math.max(0, RESPAWN_MS * (1 + sumPct(s.cfg.mods, "respawnMs", heroMatch)));
}

/** The hero's stats from level, terrain buff and the current modifiers. */
export function heroStats(s: BattleState): CombatStats {
  const { hero, stage, mods } = s.cfg;
  return resolveStats(hero.def.stats, {
    level: hero.level,
    buffed: hero.def.affinity === stage.terrain,
    mods,
    match: heroMatch,
  });
}

/** Puts the hero on the field at x = 0 with full hp. Does not emit events. */
export function spawnHero(s: BattleState): Combatant {
  const stats = heroStats(s);
  const c: Combatant = {
    id: s.nextId++,
    side: "player",
    unitId: s.cfg.hero.def.id,
    x: 0,
    hp: stats.hp,
    maxHp: stats.hp,
    stats,
    unitClass: "infantry",
    atkTimerMs: 0,
    chargeReady: false,
    isHero: true,
    ...statusDefaults(),
    level: s.cfg.hero.level,
  };
  s.units.push(c);
  s.hero.combatantId = c.id;
  s.hero.x = 0;
  return c;
}

/** The hero walks only by `moveDir`, inside [0, barrierX] (barrier up) or [0, length]. */
export function moveHero(s: BattleState, dtMs: number): void {
  const h = s.hero;
  if (h.combatantId === null || h.moveDir === 0) return;
  const c = s.units.find((u) => u.id === h.combatantId);
  if (!c) return;
  const max = s.barrierUp ? barrierX(s) : s.bases.enemy.x;
  const next = c.x + (h.moveDir * c.stats.speed * dtMs) / 1000;
  c.x = Math.min(max, Math.max(0, next));
  h.x = c.x;
}

/** Runs after the field update: detects death, counts the respawn down, respawns. */
export function tickHero(s: BattleState, dtMs: number): void {
  const h = s.hero;
  if (h.combatantId !== null) {
    const c = s.units.find((u) => u.id === h.combatantId);
    if (c) {
      h.x = c.x;
      return;
    }
    h.combatantId = null;
    h.respawnMs = respawnDelay(s);
    s.events.push({ type: "heroDied" });
    return;
  }
  h.respawnMs = countdown(h.respawnMs, dtMs);
  if (h.respawnMs === 0) {
    spawnHero(s);
    s.events.push({ type: "heroRespawned" });
  }
}
