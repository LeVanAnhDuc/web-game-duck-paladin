import type { BattleState, Command } from "../core/battle/state";
import type { SkillDef } from "../core/types";

/** Bot tuning. These describe the simulated player, not the game, so they live here. */
export const BOT = {
  /** cast a skill once at least this many monsters stand in its area */
  skillMinTargets: 3,
  /** area used for skills that have no radius of their own (heal, shield, haste, energy) */
  defaultSkillRadius: 150,
  /** the hero walks back to base below this share of its max hp */
  retreatHpPct: 0.3,
  /** the hero stops once it is this close to the unit it follows */
  followSlack: 10,
  /** a living monster this close to the player base (px) makes the bot stop saving for a ★ unit */
  dangerRange: 400,
};

/** How a run's bot plays. */
export interface BotOptions {
  /**
   * Save energy for the playing hero's dearest ★ unit (see summonCommand). Off for the stage
   * tables, which play Gióng: his ★ horse stays level 1 in the expected profile, so saving for
   * it only weakens the army. On for the hero floors, whose ★ units are what the hero is for.
   */
  saveForStar?: boolean;
}

type CastSlot = Extract<Command, { type: "cast" }>["slot"];

function monstersNear(s: BattleState, centre: number, radius: number): number {
  let n = 0;
  for (const u of s.units) {
    if (u.side === "enemy" && u.hp > 0 && Math.abs(u.x - centre) <= radius) n++;
  }
  return n;
}

/** Monsters in the area the skill would hit (or around the hero for non-area skills). */
function targetsFor(s: BattleState, def: SkillDef): number {
  const e = def.effect;
  const x = s.hero.x;
  if (e.kind === "damage" || e.kind === "weaken") return monstersNear(s, x + e.offset, e.radius);
  if (e.kind === "wall") return monstersNear(s, x, e.radius);
  if (e.kind === "trample") return monstersNear(s, x + e.length / 2, e.length / 2);
  // an ambush (Lam Son tu nghia) lands ahead of the hero: count the monsters it lands among
  if (e.kind === "summon" && e.offset !== undefined) return monstersNear(s, x + e.offset, BOT.defaultSkillRadius);
  return monstersNear(s, x, BOT.defaultSkillRadius);
}

/**
 * The playing hero's dearest ★ unit in the roster (tie: earlier in the hero's uniqueUnitIds),
 * as a roster index, or -1 when the roster has none.
 */
function starIndex(s: BattleState): number {
  const hero = s.cfg.hero.def;
  const order = (id: string): number => {
    const i = hero.uniqueUnitIds.indexOf(id);
    return i < 0 ? Infinity : i;
  };
  let best = -1;
  s.cfg.roster.forEach((r, i) => {
    if (r.def.heroId !== hero.id) return;
    const cur = s.cfg.roster[best]?.def;
    if (!cur || r.def.cost > cur.cost || (r.def.cost === cur.cost && order(r.def.id) < order(cur.id))) {
      best = i;
    }
  });
  return best;
}

function foeNearBase(s: BattleState): boolean {
  const gate = s.bases.player.x;
  return s.units.some((u) => u.side === "enemy" && u.hp > 0 && Math.abs(u.x - gate) <= BOT.dangerRange);
}

function summonCommand(s: BattleState, saveForStar: boolean): Command | null {
  const star = saveForStar ? starIndex(s) : -1;
  if (star >= 0 && (s.cooldowns.units[star] ?? 0) <= 0 && !foeNearBase(s)) {
    const cost = s.cfg.roster[star]?.def.cost ?? Infinity;
    return cost <= s.energy.unit.value ? { type: "summon", rosterIndex: star } : null;
  }
  let best = -1;
  let bestCost = -1;
  s.cfg.roster.forEach((r, i) => {
    if ((s.cooldowns.units[i] ?? 0) > 0) return;
    if (r.def.cost > s.energy.unit.value) return;
    if (r.def.cost > bestCost) {
      best = i;
      bestCost = r.def.cost;
    }
  });
  return best >= 0 ? { type: "summon", rosterIndex: best } : null;
}

function castCommand(s: BattleState): Command | null {
  const { signature, slots } = s.cfg.skills;
  const options: { slot: CastSlot; def: SkillDef }[] = [{ slot: "sig", def: signature }];
  slots.forEach((entry, i) => {
    if (entry) options.push({ slot: i as 0 | 1 | 2, def: entry.def });
  });
  for (const { slot, def } of options) {
    if ((s.cooldowns.skills[def.id] ?? 0) > 0) continue;
    if (def.cost > s.energy.skill.value) continue;
    if (targetsFor(s, def) >= BOT.skillMinTargets) return { type: "cast", slot };
  }
  return null;
}

function moveCommand(s: BattleState): Command {
  const hero = s.units.find((u) => u.id === s.hero.combatantId);
  if (!hero) return { type: "move", dir: 0 };
  if (hero.hp < hero.maxHp * BOT.retreatHpPct) return { type: "move", dir: -1 };
  let lead: number | null = null;
  for (const u of s.units) {
    if (u.side !== "player" || u.isHero || u.stationary || u.hp <= 0) continue;
    if (lead === null || u.x > lead) lead = u.x;
  }
  const target = lead ?? s.bases.player.x;
  if (hero.x < target - BOT.followSlack) return { type: "move", dir: 1 };
  if (hero.x > target + BOT.followSlack) return { type: "move", dir: -1 };
  return { type: "move", dir: 0 };
}

/**
 * A simple player, using only the commands and on-screen information a person has:
 * with `saveForStar`, save energy for the hero's dearest ★ unit while it is off cooldown and
 * no monster is within BOT.dangerRange of the player base; otherwise summon the dearest unit
 * it can afford; cast a skill when at least 3 monsters are in
 * its area, walk the hero with the front unit and pull it back below 30% hp.
 */
export function botCommands(s: BattleState, opts: BotOptions = {}): Command[] {
  const out: Command[] = [];
  const summon = summonCommand(s, opts.saveForStar ?? false);
  if (summon) out.push(summon);
  const cast = castCommand(s);
  if (cast) out.push(cast);
  out.push(moveCommand(s));
  return out;
}
