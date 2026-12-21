import { COUNTER, COUNTER_DAMAGE_MUL, ROLES } from "../balance";
import { healAt, isFrontRole, isSupportRole } from "../levelSkills";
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

/**
 * Per-id strongest aura shares around one unit. Reused every tick (no per-tick allocation):
 * `n` slots are live, each the max share of one aura unitId.
 */
interface AuraSlot {
  id: string;
  atk: number;
  speed: number;
  def: number;
  tempo: number;
}
const slots: AuraSlot[] = [];
const sources: Combatant[] = [];

/**
 * Aura bonus per unit, recomputed every tick into its aura fields: for each aura unitId in
 * radius take the strongest one, then sum across different unitIds. A source buffs itself
 * too. Shares grow with the source's level (levelSkills auraAt); a `tempo` skill on the source
 * adds attack speed. Allocation-free: the buffers above are reused.
 */
function computeAuras(units: readonly Combatant[]): void {
  sources.length = 0;
  for (const u of units) if (u.ability?.kind === "aura" && u.hp > 0) sources.push(u);
  for (const u of units) {
    u.auraAtk = 0;
    u.auraSpeed = 0;
    u.auraDef = 0;
    u.auraTempo = 0;
    if (sources.length === 0) continue;
    let n = 0;
    for (const src of sources) {
      const a = src.ability;
      if (a?.kind !== "aura" || src.side !== u.side) continue;
      if (Math.abs(src.x - u.x) > a.radius) continue;
      const grow = (a.perLevel ?? 0) * (Math.max(1, Math.floor(src.level)) - 1);
      const pct = a.pct + grow;
      const def = a.defPct === undefined ? 0 : a.defPct + grow;
      const tempo = src.skill?.kind === "tempo" ? src.skill.pct : 0;
      let slot: AuraSlot | undefined;
      for (let i = 0; i < n; i++) if (slots[i]!.id === src.unitId) slot = slots[i];
      if (!slot) {
        slot = slots[n] ?? (slots[n] = { id: "", atk: 0, speed: 0, def: 0, tempo: 0 });
        slot.id = src.unitId;
        slot.atk = 0;
        slot.speed = 0;
        slot.def = 0;
        slot.tempo = 0;
        n++;
      }
      if (a.stat === "atk") slot.atk = Math.max(slot.atk, pct);
      else slot.speed = Math.max(slot.speed, pct);
      slot.def = Math.max(slot.def, def);
      slot.tempo = Math.max(slot.tempo, tempo);
    }
    for (let i = 0; i < n; i++) {
      const sl = slots[i]!;
      u.auraAtk += sl.atk;
      u.auraSpeed += sl.speed;
      u.auraDef += sl.def;
      u.auraTempo += sl.tempo;
    }
  }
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

/**
 * Raw hit damage before the class counter: atk with aura, rally, crowd and a pending charge,
 * then cut by a running weaken. Every blow a unit deals (base hits, splash, pierce, volley,
 * cleave) is derived from this value, so a weaken reaches all of them.
 */
export function hitDamage(s: BattleState, u: Combatant): number {
  const rally = (u.rallyMs ?? 0) > 0 ? (u.rallyPct ?? 0) : 0;
  let dmg = u.stats.atk * (1 + u.auraAtk + rally + crowdBonus(s, u));
  if (u.chargeReady && u.ability?.kind === "charge") dmg *= 1 + u.ability.bonusPct;
  // only while running: unweakened damage is never multiplied, so expiry restores it exactly
  if (u.weakenMs > 0) dmg *= 1 - u.weakenPct;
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
  // a wall is rooted and the hero is the player's to move: neither is shoved or stunned
  if (target.stationary || target.isHero) return;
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
    // a fractional count (monsters ramp smoothly, ADR-0012): the last foe takes its share
    const extra = behind(s, u, target, k.depth, Math.ceil(k.extra));
    extra.forEach((o, i) => hitFoe(s, u, o, raw * k.pct * Math.min(1, k.extra - i) * hitMul(s, u, o)));
    if (extra.length > 0) announce(s, "pierce", u.id, extra.map((o) => o.id));
  }
  // after the blow: the struck foe is shoved or stunned where it stood
  chargeImpact(s, u, target);
}

/**
 * u's attack on the foes in range (nearest first): a `volley` turn looses one arrow per
 * distinct foe (up to `arrows`, needs two foes; with one foe the shot is plain and the volley
 * waits), a `cleave` hits several, anything else strikes the nearest. Counts may be fractional
 * for monsters: the volley counter accumulates, the last cleave target takes its share.
 */
function attack(s: BattleState, u: Combatant, foes: Combatant[], raw: number): void {
  const target = foes[0] as Combatant;
  u.shots += 1;
  const k = u.skill;
  if (k?.kind === "volley" && u.shots >= k.every && foes.length >= 2) {
    u.shots -= k.every;
    const n = Math.min(k.arrows, foes.length);
    const hit: number[] = [];
    for (let i = 0; i < n; i++) {
      const o = foes[i] as Combatant;
      hitFoe(s, u, o, raw * k.pct * hitMul(s, u, o));
      hit.push(o.id);
    }
    announce(s, "volley", u.id, hit);
    return;
  }
  if (k?.kind === "cleave" && foes.length > 1) {
    const hit = foes.slice(0, Math.ceil(k.targets));
    hit.forEach((o, i) => strike(s, u, o, raw * Math.min(1, k.targets - i)));
    announce(s, "cleave", u.id, hit.map((o) => o.id));
    return;
  }
  strike(s, u, target, raw);
}
/**
 * Counts down shield, haste, rally, slow, weaken, inspire, stun, rout and lifetime timers; an expired
 * lifetime kills the combatant.
 */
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
  if (u.slowMs > 0) {
    u.slowMs = countdown(u.slowMs, dtMs);
    if (u.slowMs === 0) u.slowPct = 0;
  }
  if (u.weakenMs > 0) {
    u.weakenMs = countdown(u.weakenMs, dtMs);
    if (u.weakenMs === 0) u.weakenPct = 0;
  }
  if (u.inspireMs > 0) {
    u.inspireMs = countdown(u.inspireMs, dtMs);
    if (u.inspireMs === 0) {
      // the borrowed max hp goes back (restored, not subtracted: no float residue);
      // hp is only capped, so expiry never kills
      u.maxHp = u.inspireBase;
      u.hp = Math.min(u.hp, u.maxHp);
      u.inspireAdd = 0;
      u.inspireBase = 0;
    }
  }
  if (u.stunMs > 0) u.stunMs = countdown(u.stunMs, dtMs);
  if (u.routMs > 0) u.routMs = countdown(u.routMs, dtMs);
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
 * Where a support holds: ROLES.supportHoldOffset behind its front line, never nearer its own
 * gate than ROLES.supportHomeOffset (so a front line at the gate does not pull it inside);
 * at that home spot when it has no front line. Null for everyone else.
 */
function holdLine(s: BattleState, u: Combatant, front: number | null): number | null {
  if (!isSupportRole(u.role)) return null;
  const dir = dirOf(u.side);
  const home = s.bases[u.side].x + dir * ROLES.supportHomeOffset;
  if (front === null) return home;
  const hold = front - dir * ROLES.supportHoldOffset;
  return dir === 1 ? Math.max(home, hold) : Math.min(home, hold);
}

/** How far u may walk forward: the barrier (player, while up) or the foe base, and a support's hold line. */
function walkLimit(s: BattleState, u: Combatant, hold: number | null): number {
  const lane = u.side === "enemy" ? s.bases.player.x : s.barrierUp ? barrierX(s) : s.bases.enemy.x;
  if (hold === null) return lane;
  return u.side === "player" ? Math.min(lane, hold) : Math.max(lane, hold);
}

/** Walk distance this tick: speed bonuses add up, then a running slow cuts the total. */
const stepOf = (u: Combatant, speedBonus: number, dtMs: number): number =>
  (u.stats.speed * (1 + speedBonus) * (1 - u.slowPct) * dtMs) / 1000;

function move(u: Combatant, limit: number, speedBonus: number, dtMs: number): void {
  const dir = dirOf(u.side);
  if ((limit - u.x) * dir <= 0) return; // already at (or past) the limit: hold position
  const step = stepOf(u, speedBonus, dtMs);
  u.x = dir === 1 ? Math.min(limit, u.x + step) : Math.max(limit, u.x - step);
}

/** A support caught in front of its hold line (the front fell back or died) walks back to it. */
function retreat(u: Combatant, hold: number, speedBonus: number, dtMs: number): boolean {
  const dir = dirOf(u.side);
  if ((u.x - hold) * dir <= 0) return false;
  const step = stepOf(u, speedBonus, dtMs);
  u.x = dir === 1 ? Math.max(hold, u.x - step) : Math.min(hold, u.x + step);
  return true;
}

/** A routed unit walks back towards its own base at its walking speed, never past it. */
function flee(s: BattleState, u: Combatant, speedBonus: number, dtMs: number): void {
  const home = s.bases[u.side].x;
  const step = stepOf(u, speedBonus, dtMs);
  u.x = home > u.x ? Math.min(home, u.x + step) : Math.max(home, u.x - step);
}

/** The attack timer after an action: the unit's interval, shortened by attack-speed auras. */
const interval = (u: Combatant): number => u.stats.atkIntervalMs / (1 + u.auraTempo);
/**
 * One tick of the field. Every unit alive at the start of the tick acts once (so a unit
 * killed earlier in the same tick still lands its hit — simultaneous resolution), then
 * the dead are removed with a `died` event.
 */
export function updateField(s: BattleState, dtMs: number): void {
  const actors = s.units.filter((u) => u.hp > 0);
  computeAuras(actors);
  const front = frontLines(actors);

  for (const u of actors) {
    tickStatus(u, dtMs);
    u.blocking = false;
    if (u.stationary) continue; // a wall neither moves nor attacks
    if (u.stunMs > 0) continue; // stunned: stands still, does nothing
    const bonus = u.auraSpeed + (u.hasteMs > 0 ? u.hastePct : 0);
    if (u.routMs > 0) {
      // routed: walks home, no blow and no attack-timer countdown (a stun above wins). A routed
      // healer heals nobody either: the heal branch below is never reached (design §4)
      flee(s, u, bonus, dtMs);
      continue;
    }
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
        u.atkTimerMs = interval(u);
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
      attack(s, u, foesInRange(s, u), hitDamage(s, u));
      u.chargeReady = false;
      u.atkTimerMs = interval(u);
    } else if (ready && engaged) {
      base.hp = Math.max(0, base.hp - hitDamage(s, u));
      u.chargeReady = false;
      u.atkTimerMs = interval(u);
      s.events.push({ type: "baseHit", side: foeSide(u.side) });
    }

    if (u.isHero) continue;
    const hold = holdLine(s, u, front[u.side]);
    // a support ahead of its line falls back even mid-fight; otherwise walk while unengaged
    if (hold !== null && retreat(u, hold, bonus, dtMs)) continue;
    if (!engaged) move(u, walkLimit(s, u, hold), bonus, dtMs);
  }

  const alive: Combatant[] = [];
  for (const u of s.units) {
    if (u.hp > 0) alive.push(u);
    else if (!u.isHero) s.events.push({ type: "died", id: u.id, side: u.side, unitId: u.unitId });
  }
  s.units = alive;
}
