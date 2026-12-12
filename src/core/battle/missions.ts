import type { Rng } from "../rng";
import { addEnergy } from "../energy";
import type { ContentIndex, MissionKind } from "../types";
import type { BattleState, MissionState } from "./state";

/** Picks `count` distinct templates with the battle rng (fewer if there are fewer templates). */
export function rollMissions(rng: Rng, content: ContentIndex, count: number): MissionState[] {
  const pool = [...content.missionTemplates];
  const out: MissionState[] = [];
  while (out.length < count && pool.length > 0) {
    const t = pool.splice(rng.int(0, pool.length - 1), 1)[0];
    if (t) out.push({ kind: t.kind, target: t.target, progress: 0, done: false });
  }
  return out;
}

function complete(s: BattleState, index: number): void {
  const m = s.missions[index];
  if (!m || m.done) return;
  m.done = true;
  s.events.push({ type: "missionComplete", index });
}

/** Adds to every open mission of this kind; reaching the target completes it exactly once. */
export function advanceMissions(s: BattleState, kind: Exclude<MissionKind, "holdBase">, n = 1): void {
  s.missions.forEach((m, i) => {
    if (m.kind !== kind || m.done) return;
    m.progress = Math.min(m.target, m.progress + n);
    if (m.progress >= m.target) complete(s, i);
  });
}

/**
 * Counts this tick's enemy deaths: kill missions advance and `killEnergy` specials pay
 * out. Reads `s.events`, so it runs right after the field update.
 */
export function countKills(s: BattleState): void {
  const kills = s.events.filter((e) => e.type === "died" && e.side === "enemy").length;
  if (kills === 0) return;
  advanceMissions(s, "kill", kills);
  let perKill = 0;
  for (const b of s.cfg.specials) if (b.kind === "killEnergy") perKill += b.amount;
  if (perKill > 0) addEnergy(s.energy.unit, perKill * kills);
}

/**
 * Called when a round's quota completes and when the battle is won. A holdBase mission
 * (target = base hp percent) scores a round when the player base still has at least that
 * share of its hp, and completes once every round of the stage has been held.
 */
export function recordRoundEnd(s: BattleState): void {
  const { hp, maxHp } = s.bases.player;
  const pct = maxHp > 0 ? (hp / maxHp) * 100 : 0;
  s.missions.forEach((m, i) => {
    if (m.kind !== "holdBase" || m.done) return;
    if (pct >= m.target) m.progress += 1;
    if (m.progress >= s.roundsTotal) complete(s, i);
  });
}