import { BOSS_SKILL_ROUT_SHARE, BOSS_SKILL_STUN_SHARE } from "../balance";
import { trySpend, addEnergy } from "../energy";
import type { Modifier, SkillDef, SkillEffect, UnitDef } from "../types";
import { dealDamage } from "./combat";
import { advanceMissions } from "./missions";
import { addCombatant, resolvePlayerUnitStats, skillCooldownMs, type BattleState, type Combatant } from "./state";

export type SkillSlot = 0 | 1 | 2 | "sig";

/** Power multiplier: 1 + plus * plusPct + every `power` modifier targeting this skill. */
export function skillPower(def: SkillDef, plus: number, mods: Modifier[]): number {
  let bonus = 0;
  for (const m of mods) {
    if (m.stat !== "power" || typeof m.target !== "object") continue;
    if ("skillId" in m.target && m.target.skillId === def.id) bonus += m.pct;
  }
  return 1 + plus * def.plusPct + bonus;
}

type Slow = { pct: number; durationMs: number };
type Stun = { ms: number };
type Rout = { ms: number };

/**
 * Hits every living foe within radius of centre. With `slow`, each foe hit (checked alive
 * before the blow, bosses and elites too) also walks slower: a running slow keeps the
 * stronger pct and the longer time, as haste does. With `stun`, each foe hit that survives
 * the blow stands still for `ms` (a boss for its share, BOSS_SKILL_STUN_SHARE); a running
 * stun keeps the longer time. `rout` works the same way (BOSS_SKILL_ROUT_SHARE): the foe
 * walks home without attacking (combat updateField). Only enemy-side units are ever hit, so
 * walls and the hero (both player-side) are never stunned or routed. The stunned and the
 * routed foes are each announced in one event from the hero (id -1 while the hero is down),
 * so the stun stars and the sweat drops show.
 */
function damageFoes(s: BattleState, centre: number, radius: number, amount: number, slow?: Slow, stun?: Stun, rout?: Rout): void {
  const stunned: number[] = [];
  const routed: number[] = [];
  for (const u of s.units) {
    if (u.side !== "enemy" || u.hp <= 0) continue;
    if (Math.abs(u.x - centre) > radius) continue;
    dealDamage(u, amount);
    if (slow) {
      u.slowPct = u.slowMs > 0 ? Math.max(u.slowPct, slow.pct) : slow.pct;
      u.slowMs = Math.max(u.slowMs, slow.durationMs);
    }
    if (u.hp <= 0) continue;
    const boss = s.cfg.content.units[u.unitId]?.boss === true;
    if (stun) {
      u.stunMs = Math.max(u.stunMs, boss ? stun.ms * BOSS_SKILL_STUN_SHARE : stun.ms);
      stunned.push(u.id);
    }
    if (rout) {
      u.routMs = Math.max(u.routMs, boss ? rout.ms * BOSS_SKILL_ROUT_SHARE : rout.ms);
      routed.push(u.id);
    }
  }
  const from = s.hero.combatantId ?? -1;
  if (stunned.length > 0) s.events.push({ type: "unitSkill", skill: "stun", id: from, targets: stunned });
  if (routed.length > 0) s.events.push({ type: "unitSkill", skill: "rout", id: from, targets: routed });
}

/**
 * While a rush runs, a newly arrived player unit (not the hero, not a wall) gets the rush's
 * haste for the time left, kept stronger and longer as `haste` does. `inspire` has no such
 * hook: only units on the field when it is cast are inspired.
 */
export function applyRushHaste(s: BattleState, u: Combatant): void {
  const { rush } = s;
  if (rush.ms <= 0 || u.side !== "player" || u.isHero || u.stationary) return;
  u.hastePct = u.hasteMs > 0 ? Math.max(u.hastePct, rush.speedPct) : rush.speedPct;
  u.hasteMs = Math.max(u.hasteMs, rush.ms);
}

function applyEffect(s: BattleState, skillId: string, e: SkillEffect, power: number): void {
  const heroX = s.hero.x;
  // walls are stationary blockers: buffs and heals go to units, not to them
  const allies = s.units.filter((u) => u.side === "player" && u.hp > 0 && !u.stationary);
  switch (e.kind) {
    case "damage":
      // power scales the damage only: a slow compounding with +N would break balance
      damageFoes(s, heroX + e.offset, e.radius, e.amount * power, e.slow, e.stun, e.rout);
      return;
    case "weaken": {
      // power scales nothing: the pct and the time are the skill's own, as a slow's are
      const centre = heroX + e.offset;
      for (const u of s.units) {
        if (u.side !== "enemy" || u.hp <= 0) continue;
        if (Math.abs(u.x - centre) > e.radius) continue;
        u.weakenPct = u.weakenMs > 0 ? Math.max(u.weakenPct, e.pct) : e.pct;
        u.weakenMs = Math.max(u.weakenMs, e.durationMs);
      }
      return;
    }
    case "inspire":
      for (const u of allies) {
        if (u.isHero) continue;
        // the first call borrows max hp off the current max; a recast only refreshes the time
        if (u.inspireMs === 0) {
          const add = u.maxHp * e.hpPct;
          u.inspireBase = u.maxHp;
          u.maxHp += add;
          u.hp += add;
          u.inspireAdd = add;
        }
        u.inspireMs = Math.max(u.inspireMs, e.durationMs);
        u.hp = Math.min(u.maxHp, u.hp + u.maxHp * e.healPct * power);
      }
      return;
    case "heal":
      for (const u of allies) u.hp = Math.min(u.maxHp, u.hp + e.amount * power);
      return;
    case "shield":
      for (const u of allies) {
        u.shield = e.amount * power;
        u.shieldMs = e.durationMs;
      }
      return;
    case "unitEnergy":
      addEnergy(s.energy.unit, e.amount * power);
      return;
    case "haste":
      for (const u of allies) {
        if (u.isHero) continue;
        // a second buff never weakens a running one: the stronger bonus, the longer time
        u.hastePct = u.hasteMs > 0 ? Math.max(u.hastePct, e.pct * power) : e.pct * power;
        u.hasteMs = Math.max(u.hasteMs, e.durationMs);
      }
      if (e.summonCdPct !== undefined) {
        // power scales the speed only; a stopped rush (all 0) is simply replaced
        const r = s.rush;
        s.rush = {
          speedPct: Math.max(r.speedPct, e.pct * power),
          cdPct: Math.max(r.cdPct, e.summonCdPct),
          ms: Math.max(r.ms, e.durationMs),
        };
      }
      return;
    case "rally":
      for (const u of allies) {
        if (u.isHero) continue;
        const running = (u.rallyMs ?? 0) > 0;
        u.rallyPct = running ? Math.max(u.rallyPct ?? 0, e.pct * power) : e.pct * power;
        u.rallyMs = Math.max(u.rallyMs ?? 0, e.durationMs);
      }
      if (e.shout) damageFoes(s, heroX + e.shout.offset, e.shout.radius, e.shout.amount * power);
      return;
    case "trample": {
      // a shoved foe lands no further back than its own base
      const limit = s.bases.enemy.x;
      for (const u of s.units) {
        if (u.side !== "enemy" || u.hp <= 0) continue;
        const ahead = u.x - heroX;
        if (ahead < 0 || ahead > e.length) continue;
        dealDamage(u, e.amount * power);
        u.x = Math.min(limit, u.x + e.knockback);
      }
      return;
    }
    case "wall": {
      const hp = e.hp * power;
      // a synthetic unit definition: the wall is not content, only a blocker
      const def: UnitDef = {
        id: skillId,
        side: "player",
        unitClass: "shield",
        cost: 0,
        cooldownMs: 0,
        stats: { hp, atk: 0, atkIntervalMs: 1000, range: 0, speed: 0, size: 1 },
      };
      const wall = addCombatant(s, "player", def, def.stats, heroX);
      wall.stationary = true;
      wall.lifeMs = e.durationMs;
      damageFoes(s, heroX, e.radius, e.damage * power);
      if (e.baseHeal) {
        const base = s.bases.player;
        const healed = Math.min(base.maxHp, base.hp + e.baseHeal * power) - base.hp;
        base.hp += healed;
        s.events.push({ type: "baseHealed", side: "player", amount: healed });
      }
      return;
    }
    case "summon": {
      const def = s.cfg.content.units[e.unitId];
      if (!def) return;
      const { hero, roster } = s.cfg;
      const level = roster.find((r) => r.def.id === e.unitId)?.level ?? hero.level;
      const stats = resolvePlayerUnitStats(s.cfg, def, level);
      for (let i = 0; i < e.count; i++) {
        const at = heroX + (e.offset ?? 0) + i * e.spacing;
        const x = Math.min(s.bases.enemy.x, Math.max(s.bases.player.x, at));
        const u = addCombatant(s, "player", def, stats, x, level);
        u.lifeMs = e.lifeMs * power;
        applyRushHaste(s, u);
      }
      return;
    }
  }
}

/**
 * Casts the skill in a slot (or the signature) at the hero's current x. Costs skill energy
 * and starts the skill's own cooldown. False if the slot is empty, cooling down or unaffordable.
 */
export function castSkill(s: BattleState, slot: SkillSlot): boolean {
  const entry =
    slot === "sig" ? { def: s.cfg.skills.signature, plus: 0 } : s.cfg.skills.slots[slot];
  if (!entry) return false;
  const { def, plus } = entry;
  if ((s.cooldowns.skills[def.id] ?? 0) > 0) return false;
  if (!trySpend(s.energy.skill, def.cost)) return false;
  const cooldown = skillCooldownMs(def, s.cfg.mods);
  s.cooldowns.skills[def.id] = cooldown;
  s.cooldowns.skillTotals[def.id] = cooldown;

  const power = skillPower(def, plus, s.cfg.mods);
  const repeats = s.cfg.specials.some((b) => b.kind === "repeatSkill" && b.skillId === def.id)
    ? 2
    : 1;
  for (let i = 0; i < repeats; i++) applyEffect(s, def.id, def.effect, power);
  s.events.push({ type: "skillCast", skillId: def.id, x: s.hero.x });
  advanceMissions(s, "cast");
  return true;
}
