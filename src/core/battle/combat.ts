import { COUNTER, COUNTER_DAMAGE_MUL, ROLES } from "../balance";
import { auraAt, healAt, isFrontRole, isSupportRole } from "../levelSkills";
import { barrierX, type BaseState, type BattleState, type Combatant, type Side, type UnitSkillKind } from "./state";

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
  /** damage reduction */
  def: number;
  /** attack speed (a `tempo` level skill on the aura's source) */
  tempo: number;
}

const NO_AURA: AuraBonus = { atk: 0, speed: 0, def: 0, tempo: 0 };

/**
 * Aura bonus per unit, recomputed every tick: for each aura unitId in radius take the
 * strongest one, then sum across different unitIds. A source buffs itself too. Shares grow
 * with the source's level (levelSkills auraAt); a `tempo` skill on the source adds attack speed.
 */
function computeAuras(units: readonly Combatant[]): Map<Combatant, AuraBonus> {
  const out = new Map<Combatant, AuraBonus>();
  const sources = units.filter((u) => u.ability?.kind === "aura" && u.hp > 0);
  for (const u of units) {
    if (sources.length === 0) {
      out.set(u, NO_AURA);
      continue;
    }
    const best = {
      atk: new Map<string, number>(),
      speed: new Map<string, number>(),
      def: new Map<string, number>(),
      tempo: new Map<string, number>(),
    };
    const keep = (m: Map<string, number>, id: string, v: number): void => {
      if (v > 0) m.set(id, Math.max(m.get(id) ?? 0, v));
    };
    for (const src of sources) {
      const a = src.ability;
      if (a?.kind !== "aura" || src.side !== u.side) continue;
      if (Math.abs(src.x - u.x) > a.radius) continue;
      const v = auraAt(a, src.level);
      keep(best[a.stat], src.unitId, v.pct);
      keep(best.def, src.unitId, v.defPct);
      if (src.skill?.kind === "tempo") keep(best.tempo, src.unitId, src.skill.pct);
    }
    const sum = (m: Map<string, number>): number => [...m.values()].reduce((a, b) => a + b, 0);
    out.set(u, { atk: sum(best.atk), speed: sum(best.speed), def: sum(best.def), tempo: sum(best.tempo) });
  }
  return out;
}

/** Living foes ahead of u (in its walking direction) within range, nearest first. */
function foesInRange(s: BattleState, u: Combatant): Combatant[] {
  const dir = dirOf(u.side);
  const out: Combatant[] = [];
  for (const o of s.units) {
    if (o.side === u.side || o.hp <= 0) continue;
    const dist = (o.x - u.x) * dir;
    if (dist < 0 || dist > u.stats.range) continue;
    out.push(o);
  }
  // stable: equal distances keep field order, as findTarget's strict < did
  return out.sort((a, b) => (a.x - u.x) * dir - (b.x - u.x) * dir);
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

/** `crowd` skill: +perAlly atk per living same-kind ally within radius, capped. */
function crowdBonus(s: BattleState, u: Combatant): number {
  const k = u.skill;
  if (k?.kind !== "crowd") return 0;
  let n = 0;
  for (const o of s.units) {
    if (o === u || o.side !== u.side || o.unitId !== u.unitId || o.hp <= 0) continue;
    if (Math.abs(o.x - u.x) <= k.radius) n++;
  }
  return Math.min(k.max, n * k.perAlly);
}

/** Raw hit damage before the class counter: atk with aura, rally, crowd and a pending charge. */
function hitDamage(s: BattleState, u: Combatant, aura: AuraBonus): number {
  const rally = (u.rallyMs ?? 0) > 0 ? (u.rallyPct ?? 0) : 0;
  let dmg = u.stats.atk * (1 + aura.atk + rally + crowdBonus(s, u));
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

/**
 * The share of a hit a combatant ignores: its own defense, allied auras, a raised shield and
 * a `stoneskin` skill, together capped at ROLES.defenseCap.
 */
export function damageReduction(c: Combatant): number {
  const stone = c.skill?.kind === "stoneskin" ? c.skill.pct : 0;
  const total = c.defense + c.auraDef + (c.blocking ? c.block : 0) + stone;
  return Math.min(ROLES.defenseCap, Math.max(0, total));
}

/**
 * Applies damage to a combatant: the damage reduction first, then the shield absorbs, the
 * rest hits hp. Returns the damage after reduction.
 */
export function dealDamage(c: Combatant, amount: number): number {
  const taken = amount * (1 - damageReduction(c));
  const absorbed = Math.min(c.shield, taken);
  c.shield -= absorbed;
  c.hp -= taken - absorbed;
  return taken;
}

function announce(s: BattleState, skill: UnitSkillKind, id: number, targets: number[]): void {
  s.events.push({ type: "unitSkill", skill, id, targets });
}

/** One blow from `u` on a foe; a `reflect` victim sends a share of a melee blow back. */
function hitFoe(s: BattleState, u: Combatant, victim: Combatant, amount: number): void {
  const taken = dealDamage(victim, amount);
  const r = victim.skill;
  if (r?.kind === "reflect" && taken > 0 && u.stats.range <= ROLES.meleeMaxRange && !u.stationary) {
    dealDamage(u, taken * r.pct);
    announce(s, "reflect", victim.id, [u.id]);
  }
}

/** A charge's first blow: the `knockback` or `stun` skill acts on the target. */
function chargeImpact(s: BattleState, u: Combatant, target: Combatant): void {
  const k = u.skill;
  if (!u.chargeReady || !k) return;
  if (k.kind === "knockback") {
    // shoved towards its own side, never past a base
    const x = target.x + dirOf(u.side) * k.distance;
    target.x = Math.min(s.bases.enemy.x, Math.max(s.bases.player.x, x));
    announce(s, "knockback", u.id, [target.id]);
  } else if (k.kind === "stun") {
    target.stunMs = Math.max(target.stunMs, k.ms);
    announce(s, "stun", u.id, [target.id]);
  }
}

/** Foes within `depth` behind `target` (further along u's direction), nearest first. */
function behind(s: BattleState, u: Combatant, target: Combatant, depth: number, n: number): Combatant[] {
  const dir = dirOf(u.side);
  const out: Combatant[] = [];
  for (const o of s.units) {
    if (o === target || o.side === u.side || o.hp <= 0) continue;
    const d = (o.x - target.x) * dir;
    if (d >= 0 && d <= depth) out.push(o);
  }
  return out.sort((a, b) => (a.x - target.x) * dir - (b.x - target.x) * dir).slice(0, n);
}

function strike(s: BattleState, u: Combatant, target: Combatant, raw: number): void {
  hitFoe(s, u, target, raw * hitMul(s, u, target));
  if (u.ability?.kind === "splash") {
    const r = u.ability.radius;
    for (const o of s.units) {
      if (o === target || o.side === u.side || o.hp <= 0) continue;
      if (Math.abs(o.x - target.x) <= r) hitFoe(s, u, o, raw * hitMul(s, u, o));
    }
  }
  const k = u.skill;
  if (k?.kind === "pierce" && k.extra > 0) {
    const extra = behind(s, u, target, k.depth, k.extra);
    for (const o of extra) hitFoe(s, u, o, raw * k.pct * hitMul(s, u, o));
    if (extra.length > 0) announce(s, "pierce", u.id, extra.map((o) => o.id));
  }
  // after the blow: the struck foe is shoved or stunned where it stood
  chargeImpact(s, u, target);
}

/**
 * u's attack on the foes in range (nearest first): a `volley` turn looses its arrows over the
 * nearest foes, a `cleave` hits several, anything else strikes the nearest.
 */
function attack(s: BattleState, u: Combatant, foes: Combatant[], raw: number): void {
  const target = foes[0] as Combatant;
  u.shots += 1;
  const k = u.skill;
  if (k?.kind === "volley" && u.shots % k.every === 0) {
    const hit: number[] = [];
    for (let i = 0; i < k.arrows; i++) {
      const o = foes[i % foes.length] as Combatant;
      hitFoe(s, u, o, raw * k.pct * hitMul(s, u, o));
      hit.push(o.id);
    }
    announce(s, "volley", u.id, hit);
    return;
  }
  if (k?.kind === "cleave" && foes.length > 1) {
    const hit = foes.slice(0, k.targets);
    for (const o of hit) strike(s, u, o, raw);
    announce(s, "cleave", u.id, hit.map((o) => o.id));
    return;
  }
  strike(s, u, target, raw);
}

/** Counts down shield, haste, stun and lifetime timers; an expired lifetime kills the combatant. */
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
  if (u.stunMs > 0) u.stunMs = countdown(u.stunMs, dtMs);
  if (u.skillTimerMs > 0) u.skillTimerMs = countdown(u.skillTimerMs, dtMs);
  if (u.lifeMs !== undefined) {
    u.lifeMs = countdown(u.lifeMs, dtMs);
    if (u.lifeMs === 0) u.hp = 0;
  }
}

/**
 * Heals the living ally within radius (self included) with the lowest share of its hp.
 * Walls (stationary) are skipped, as heal skills skip them. The healed ally, or undefined if
 * none is hurt.
 */
function heal(s: BattleState, u: Combatant, amount: number, radius: number): Combatant | undefined {
  let best: Combatant | undefined;
  for (const o of s.units) {
    if (o.side !== u.side || o.stationary || o.hp <= 0 || o.hp >= o.maxHp) continue;
    if (Math.abs(o.x - u.x) > radius) continue;
    if (!best || o.hp / o.maxHp < best.hp / best.maxHp) best = o;
  }
  if (!best) return undefined;
  best.hp = Math.min(best.maxHp, best.hp + amount);
  return best;
}

/**
 * The x of each side's front line: its frontmost living melee / reach / guard unit (the
 * hero included), or null when it has none. Supports hold behind it.
 */
function frontLines(units: readonly Combatant[]): Record<Side, number | null> {
  const out: Record<Side, number | null> = { player: null, enemy: null };
  for (const u of units) {
    if (u.hp <= 0 || u.stationary || !isFrontRole(u.role)) continue;
    const cur = out[u.side];
    if (cur === null || (u.x - cur) * dirOf(u.side) > 0) out[u.side] = u.x;
  }
  return out;
}

/**
 * How far u may walk: up to the barrier (player, while up) or the foe base; a support no
 * further than ROLES.supportHoldOffset behind its front line, or near its own gate without one.
 */
function walkLimit(s: BattleState, u: Combatant, front: number | null): number {
  const dir = dirOf(u.side);
  const lane = u.side === "enemy" ? s.bases.player.x : s.barrierUp ? barrierX(s) : s.bases.enemy.x;
  if (!isSupportRole(u.role)) return lane;
  const home = s.bases[u.side].x + dir * ROLES.supportHomeOffset;
  const hold = front === null ? home : front - dir * ROLES.supportHoldOffset;
  return dir === 1 ? Math.min(lane, hold) : Math.max(lane, hold);
}

function move(s: BattleState, u: Combatant, limit: number, speedBonus: number, dtMs: number): void {
  const dir = dirOf(u.side);
  if ((limit - u.x) * dir <= 0) return; // already at (or past) the limit: hold position
  const step = (u.stats.speed * (1 + speedBonus) * dtMs) / 1000;
  u.x = dir === 1 ? Math.min(limit, u.x + step) : Math.max(limit, u.x - step);
}

/** The attack timer after an action: the unit's interval, shortened by attack-speed auras. */
const interval = (u: Combatant, aura: AuraBonus): number => u.stats.atkIntervalMs / (1 + aura.tempo);

/**
 * One tick of the field. Every unit alive at the start of the tick acts once (so a unit
 * killed earlier in the same tick still lands its hit — simultaneous resolution), then
 * the dead are removed with a `died` event.
 */
export function updateField(s: BattleState, dtMs: number): void {
  const actors = s.units.filter((u) => u.hp > 0);
  const auras = computeAuras(actors);
  const front = frontLines(actors);
  for (const u of actors) u.auraDef = (auras.get(u) ?? NO_AURA).def;

  for (const u of actors) {
    tickStatus(u, dtMs);
    u.blocking = false;
    if (u.stationary) continue; // a wall neither moves nor attacks
    if (u.stunMs > 0) continue; // stunned: stands still, does nothing
    const aura = auras.get(u) ?? NO_AURA;
    u.atkTimerMs = countdown(u.atkTimerMs, dtMs);
    const ready = u.atkTimerMs === 0;

    const target = findTarget(s, u);
    const base = foeBase(s, u.side);
    const atBase = !target && baseInRange(u, base);
    const engaged = target !== undefined || (atBase && baseHittable(s, u.side));

    if (u.ability?.kind === "heal") {
      const surge = u.skill?.kind === "surge" && u.skillTimerMs === 0 ? u.skill : null;
      const amount = healAt(u.ability, u.level) * (surge ? surge.mul : 1);
      const healed = ready ? heal(s, u, amount, u.ability.radius) : undefined;
      if (healed) {
        u.atkTimerMs = interval(u, aura);
        if (surge) {
          u.skillTimerMs = surge.everyMs;
          announce(s, "surge", u.id, [healed.id]);
        }
      }
    } else if (u.role === "guard") {
      // no blow of its own: with a foe in range the shield goes up
      u.blocking = target !== undefined;
    } else if (u.stats.atk <= 0) {
      // nothing to hit with
    } else if (ready && target) {
      attack(s, u, foesInRange(s, u), hitDamage(s, u, aura));
      u.chargeReady = false;
      u.atkTimerMs = interval(u, aura);
    } else if (ready && engaged) {
      base.hp = Math.max(0, base.hp - hitDamage(s, u, aura));
      u.chargeReady = false;
      u.atkTimerMs = interval(u, aura);
      s.events.push({ type: "baseHit", side: foeSide(u.side) });
    }

    if (!engaged && !u.isHero) {
      move(s, u, walkLimit(s, u, front[u.side]), aura.speed + (u.hasteMs > 0 ? u.hastePct : 0), dtMs);
    }
  }

  const alive: Combatant[] = [];
  for (const u of s.units) {
    if (u.hp > 0) alive.push(u);
    else if (!u.isHero) s.events.push({ type: "died", id: u.id, side: u.side, unitId: u.unitId });
  }
  s.units = alive;
}
