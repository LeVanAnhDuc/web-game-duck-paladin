import { MAX_ELAPSED_MS, TICK_MS } from "../balance";
import { tickPool, trySpend } from "../energy";
import { countdown, updateField } from "./combat";
import { tickAi } from "./enemyAi";
import { advanceMissions, countKills, recordRoundEnd } from "./missions";
import { moveHero, tickHero } from "./hero";
import { applyRushHaste, castSkill } from "./skills";
import { addCombatant, resolvePlayerUnitStats, summonCooldownMs, type BattleEvent, type BattleState, type Command } from "./state";

function summon(s: BattleState, rosterIndex: number): void {
  const entry = s.cfg.roster[rosterIndex];
  if (!entry || (s.cooldowns.units[rosterIndex] ?? 0) > 0) return;
  if (!trySpend(s.energy.unit, entry.def.cost)) return;
  const { mods } = s.cfg;
  const stats = resolvePlayerUnitStats(s.cfg, entry.def, entry.level);
  applyRushHaste(s, addCombatant(s, "player", entry.def, stats, s.bases.player.x, entry.level));
  const cooldown = summonCooldownMs(entry.def, mods);
  s.cooldowns.units[rosterIndex] = cooldown;
  s.cooldowns.unitTotals[rosterIndex] = cooldown;
  advanceMissions(s, "summon");
}

function applyCommand(s: BattleState, c: Command): void {
  switch (c.type) {
    case "summon":
      summon(s, c.rosterIndex);
      return;
    case "move":
      s.hero.moveDir = c.dir;
      return;
    case "cast":
      castSkill(s, c.slot);
      return;
  }
}

const isOver = (s: BattleState): boolean => s.phase === "won" || s.phase === "lost";

function checkEnd(s: BattleState): void {
  // a simultaneous double knockout counts as a loss
  const result = s.bases.player.hp <= 0 ? "lost" : s.bases.enemy.hp <= 0 ? "won" : null;
  if (!result) return;
  s.phase = result;
  if (result === "won") recordRoundEnd(s);
  s.events.push({ type: "ended", result });
}

/**
 * Advances the battle by exactly one TICK_MS. Once the battle has ended it changes
 * nothing except emptying `events`, so `ended` is reported exactly once.
 */
export function step(s: BattleState, commands: readonly Command[]): void {
  s.events = [];
  if (isOver(s)) return;
  s.nowMs += TICK_MS;

  tickPool(s.energy.unit, TICK_MS);
  tickPool(s.energy.skill, TICK_MS);
  tickPool(s.energy.enemy, TICK_MS);
  // a rush (Than toc) speeds the countdown only; the totals the HUD ring measures stay
  const unitDt = s.rush.ms > 0 ? TICK_MS * (1 + s.rush.cdPct) : TICK_MS;
  s.cooldowns.units = s.cooldowns.units.map((ms) => countdown(ms, unitDt));
  if (s.rush.ms > 0) {
    s.rush.ms = countdown(s.rush.ms, TICK_MS);
    if (s.rush.ms === 0) s.rush = { speedPct: 0, cdPct: 0, ms: 0 };
  }
  for (const id of Object.keys(s.cooldowns.skills)) {
    s.cooldowns.skills[id] = countdown(s.cooldowns.skills[id] ?? 0, TICK_MS);
  }

  const queued = s.pendingCommands;
  s.pendingCommands = [];
  const all = [...queued, ...commands];
  let lastMove = -1;
  all.forEach((c, i) => {
    if (c.type === "move") lastMove = i;
  });
  all.forEach((c, i) => {
    if (c.type !== "move" || i === lastMove) applyCommand(s, c);
  });

  tickAi(s, TICK_MS);
  moveHero(s, TICK_MS);
  updateField(s, TICK_MS);
  countKills(s);
  tickHero(s, TICK_MS);
  checkEnd(s);
}

/**
 * Runs as many whole ticks as the elapsed time covers, clamped to MAX_ELAPSED_MS per
 * call; the remainder carries over. Commands go to the first sub-step (or wait for the
 * next step if none runs). `s.events` ends up holding the events of every sub-step.
 * A sub-step that emits `missionComplete` is the last one of the call — the leftover
 * time stays in `accMs` — so the caller can pause on the card offer before more runs.
 */
export function advance(s: BattleState, elapsedMs: number, commands: readonly Command[]): void {
  if (isOver(s)) {
    s.events = [];
    return;
  }
  s.accMs = Math.min(MAX_ELAPSED_MS, s.accMs + Math.max(0, elapsedMs));
  const all: BattleEvent[] = [];
  let pending: readonly Command[] = commands;
  let ran = false;
  while (s.accMs >= TICK_MS && !isOver(s)) {
    s.accMs -= TICK_MS;
    step(s, pending);
    pending = [];
    ran = true;
    all.push(...s.events);
    if (s.events.some((e) => e.type === "missionComplete")) break;
  }
  if (!ran) s.pendingCommands.push(...commands);
  s.events = all;
}
