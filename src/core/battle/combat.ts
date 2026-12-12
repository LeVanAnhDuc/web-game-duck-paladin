import { COUNTER, COUNTER_DAMAGE_MUL } from "../balance";
import { barrierX, type BaseState, type BattleState, type Combatant, type Side } from "./state";

/** Float slack for timers that count down by a non-integer TICK_MS. */
const TIMER_EPS = 1e-6;

/** Subtracts dt from a countdown, snapping to 0 once it is (numerically) done. */
export function countdown(ms: number, dt: number): number {
  const left = ms - dt;
  return left <= TIMER_EPS ? 0 : left;
}

const dirOf = (side: Side): 1 | -1 => (side === "player" ? 1 : -1);
const foeSide = (side: Side): Side => (side === "player" ? "enemy" : "player");

interface AuraBonus {
  atk: number;
  speed: number;
}

/**
 * Aura bonus per unit, recomputed every tick: for each aura unitId in radius take the
 * strongest one, then sum across different unitIds. A source buffs itself too.
 */
function computeAuras(units: readonly Combatant[]): Map<Combatant, AuraBonus> {
  const out = new Map<Combatant, AuraBonus>();
  for (const u of units) {
    const best = { atk: new Map<string, number>(), speed: new Map<string, number>() };
    for (const src of units) {
      const a = src.ability;
      if (a?.kind !== "aura" || src.side !== u.side || src.hp <= 0) continue;
      if (Math.abs(src.x - u.x) > a.radius) continue;
      const m = best[a.stat];
      m.set(src.unitId, Math.max(m.get(src.unitId) ?? 0, a.pct));
    }
    const sum = (m: Map<string, number>): number => [...m.values()].reduce((a, b) => a + b, 0);
    out.set(u, { atk: sum(best.atk), speed: sum(best.speed) });
  }
  return out;
}

/** Nearest living foe ahead of u (in its walking direction) within range. */
function findTarget(s: BattleState, u: Combatant): Combatant | undefined {
  const dir = dirOf(u.side);
  let best: Combatant | undefined;
  let bestDist = Infinity;
  for (const o of s.units) {
    if (o.side === u.side || o.hp <= 0) continue;
    const dist = (o.x - u.x) * dir;
    if (dist < 0 || dist > u.stats.range) continue;
    if (dist < bestDist) {
      best = o;
      bestDist = dist;
    }
  }
  return best;
}

function foeBase(s: BattleState, side: Side): BaseState {
  return s.bases[foeSide(side)];
}

function baseInRange(u: Combatant, base: BaseState): boolean {
  const dist = (base.x - u.x) * dirOf(u.side);
  return dist >= 0 && dist <= u.stats.range;
}

/** The player base can always be hit; the enemy base only once the barrier is down. */
function baseHittable(s: BattleState, side: Side): boolean {
  return side === "enemy" || !s.barrierUp;
}

/** Raw hit damage before the class counter: atk with aura and a pending charge. */
function hitDamage(u: Combatant, aura: AuraBonus): number {
  const rally = (u.rallyMs ?? 0) > 0 ? (u.rallyPct ?? 0) : 0;
  let dmg = u.stats.atk * (1 + aura.atk + rally);
  if (u.chargeReady && u.ability?.kind === "charge") dmg *= 1 + u.ability.bonusPct;
  return dmg;
}

function counterMul(attacker: Combatant, victim: Combatant): number {
  return COUNTER[attacker.unitClass] === victim.unitClass ? COUNTER_DAMAGE_MUL : 1;
}

/** Class counter, plus the `pierce` specials when the player hits a shield-class defender. */
function hitMul(s: BattleState, attacker: Combatant, victim: Combatant): number {
  let mul = counterMul(attacker, victim);
  if (attacker.side === "player" && victim.unitClass === "shield") {
    for (const b of s.cfg.specials) if (b.kind === "pierce") mul *= 1 + b.pct;
  }
  return mul;
}

/** Applies damage to a combatant: the shield absorbs first, the rest hits hp. */
export function dealDamage(c: Combatant, amount: number): void {
  const absorbed = Math.min(c.shield, amount);
  c.shield -= absorbed;
  c.hp -= amount - absorbed;
}

function strike(s: BattleState, u: Combatant, target: Combatant, raw: number): void {
  dealDamage(target, raw * hitMul(s, u, target));
  if (u.ability?.kind === "splash") {
    const r = u.ability.radius;
    for (const o of s.units) {
      if (o === target || o.side === u.side || o.hp <= 0) continue;
      if (Math.abs(o.x - target.x) <= r) dealDamage(o, raw * hitMul(s, u, o));
    }
  }
}

/** Counts down shield, haste and lifetime timers; an expired lifetime kills the combatant. */
function tickStatus(u: Combatant, dtMs: number): void {
  if (u.shieldMs > 0) {
    u.shieldMs = countdown(u.shieldMs, dtMs);
    if (u.shieldMs === 0) u.shield = 0;
  }
  if (u.hasteMs > 0) {
    u.hasteMs = countdown(u.hasteMs, dtMs);
    if (u.hasteMs === 0) u.hastePct = 0;
  }
  if (u.rallyMs !== undefined && u.rallyMs > 0) {
    u.rallyMs = countdown(u.rallyMs, dtMs);
    if (u.rallyMs === 0) u.rallyPct = 0;
  }
  if (u.lifeMs !== undefined) {
    u.lifeMs = countdown(u.lifeMs, dtMs);
    if (u.lifeMs === 0) u.hp = 0;
  }
}

/**
 * Heals the most-damaged living ally within radius (self included). Walls (stationary)
 * are skipped, as heal skills skip them. False if none is hurt.
 */
function heal(s: BattleState, u: Combatant, amount: number, radius: number): boolean {
  let best: Combatant | undefined;
  for (const o of s.units) {
    if (o.side !== u.side || o.stationary || o.hp <= 0 || o.hp >= o.maxHp) continue;
    if (Math.abs(o.x - u.x) > radius) continue;
    if (!best || o.maxHp - o.hp > best.maxHp - best.hp) best = o;
  }
  if (!best) return false;
  best.hp = Math.min(best.maxHp, best.hp + amount);
  return true;
}

/** How far u may walk: up to the barrier (player, while up) or the foe base. */
function walkLimit(s: BattleState, u: Combatant): number {
  if (u.side === "enemy") return s.bases.player.x;
  return s.barrierUp ? barrierX(s) : s.bases.enemy.x;
}

function move(s: BattleState, u: Combatant, speedBonus: number, dtMs: number): void {
  const dir = dirOf(u.side);
  const limit = walkLimit(s, u);
  if ((limit - u.x) * dir <= 0) return; // already at (or past) the limit: hold position
  const step = (u.stats.speed * (1 + speedBonus) * dtMs) / 1000;
  u.x = dir === 1 ? Math.min(limit, u.x + step) : Math.max(limit, u.x - step);
}

/**
 * One tick of the field. Every unit alive at the start of the tick acts once (so a unit
 * killed earlier in the same tick still lands its hit — simultaneous resolution), then
 * the dead are removed with a `died` event.
 */
export function updateField(s: BattleState, dtMs: number): void {
  const actors = s.units.filter((u) => u.hp > 0);
  const auras = computeAuras(actors);

  for (const u of actors) {
    tickStatus(u, dtMs);
    if (u.stationary) continue; // a wall neither moves nor attacks
    const aura = auras.get(u) ?? { atk: 0, speed: 0 };
    u.atkTimerMs = countdown(u.atkTimerMs, dtMs);
    const ready = u.atkTimerMs === 0;

    const target = findTarget(s, u);
    const base = foeBase(s, u.side);
    const atBase = !target && baseInRange(u, base);
    const engaged = target !== undefined || (atBase && baseHittable(s, u.side));

    if (u.ability?.kind === "heal") {
      if (ready && heal(s, u, u.ability.amount, u.ability.radius)) {
        u.atkTimerMs = u.stats.atkIntervalMs;
      }
    } else if (ready && target) {
      strike(s, u, target, hitDamage(u, aura));
      u.chargeReady = false;
      u.atkTimerMs = u.stats.atkIntervalMs;
    } else if (ready && engaged) {
      base.hp = Math.max(0, base.hp - hitDamage(u, aura));
      u.chargeReady = false;
      u.atkTimerMs = u.stats.atkIntervalMs;
      s.events.push({ type: "baseHit", side: foeSide(u.side) });
    }

    if (!engaged && !u.isHero) move(s, u, aura.speed + (u.hasteMs > 0 ? u.hastePct : 0), dtMs);
  }

  const alive: Combatant[] = [];
  for (const u of s.units) {
    if (u.hp > 0) alive.push(u);
    else if (!u.isHero) s.events.push({ type: "died", id: u.id, side: u.side, unitId: u.unitId });
  }
  s.units = alive;
}
