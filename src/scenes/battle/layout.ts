import type { Combatant } from "../../core/battle/state";
import type { ContentIndex } from "../../core/types";
import { GAME_H } from "../../platform/device";

/** World pixels per core x unit: a 2400-3200 stage is 2-2.5 screens of 1280. */
export const PX_PER_UNIT = 1;
/** Height of the bottom control panel (Task 6 HUD). */
export const PANEL_H = 173;
/** The line every unit stands on. */
export const GROUND_Y = GAME_H - PANEL_H - 8;
/** Extra world shown past each base so the bases are not cut at the screen edge. */
export const WORLD_MARGIN = 230;
/** Parallax factor of the far layer (the ground scrolls at 1). */
export const FAR_FACTOR = 0.3;

export const worldX = (x: number): number => x * PX_PER_UNIT;

/** How a unit's trimmed art is sized on screen: by its height or, for mounts, its width. */
export interface Fit {
  by: "height" | "width";
  px: number;
}

const SOLDIER_H = 120;
const HERO_H = 150;
const BOSS_H = 190;
const MOUNT_W = 170;
const MOUNT_REF_SIZE = 1.3;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * On-screen size of a combatant. Soldiers ~120 px tall, a little more for bulky shield
 * troops and elites (sqrt of the def's size), heroes ~150, bosses ~190; cavalry and
 * beasts fit by width (~170 px, more for the elephant). Enemies additionally grow with
 * the stage size multiplier (current size / def size); player units do not.
 */
export function unitFit(c: Combatant, content: ContentIndex): Fit {
  if (c.isHero) return { by: "height", px: HERO_H };
  const def = content.units[c.unitId];
  const defSize = def?.stats.size ?? 1;
  const growth = c.side === "enemy" && defSize > 0 ? c.stats.size / defSize : 1;
  let fit: Fit;
  if (def?.boss) fit = { by: "height", px: BOSS_H };
  else if (c.unitClass === "cavalry") {
    fit = { by: "width", px: MOUNT_W * Math.sqrt(clamp(defSize / MOUNT_REF_SIZE, 0.8, 1.6)) };
  } else fit = { by: "height", px: SOLDIER_H * Math.sqrt(clamp(defSize, 0.85, 1.7)) };
  return { by: fit.by, px: fit.px * growth };
}

/** Scale that makes a frame of w x h match `fit`. 1 for an empty frame. */
export function fitScale(fit: Fit, w: number, h: number): number {
  const side = fit.by === "height" ? h : w;
  return side > 0 ? fit.px / side : 1;
}

/** Small stable vertical offset per unit id so a crowd reads as a crowd, not one sprite. */
export function laneOffset(id: number): number {
  return ((id * 7) % 5) * 3 - 6;
}

/** What `engagedNow` reads of the battle (a subset of BattleState). */
export interface EngageView {
  units: readonly Combatant[];
  bases: { player: { x: number }; enemy: { x: number } };
  barrierUp: boolean;
}

/**
 * Whether `u` has something to strike right now: a living foe ahead within its range, or the
 * foe base in range (the enemy base only once the barrier is down). Read-only mirror of core
 * targeting, so a unit that has merely stopped does not wind up at nothing. Healers strike
 * only when core says they healed: never "engaged" here.
 */
export function engagedNow(u: Combatant, s: EngageView): boolean {
  if (u.stationary || u.ability?.kind === "heal") return false;
  const dir = u.side === "player" ? 1 : -1;
  for (const o of s.units) {
    if (o.side === u.side || o.hp <= 0) continue;
    const d = (o.x - u.x) * dir;
    if (d >= 0 && d <= u.stats.range) return true;
  }
  const base = u.side === "player" ? s.bases.enemy : s.bases.player;
  const d = (base.x - u.x) * dir;
  return d >= 0 && d <= u.stats.range && (u.side === "enemy" || !s.barrierUp);
}

/**
 * What `u` just struck (its attack timer reset this frame): the nearest foe ahead within range,
 * as core's findTarget picks it, or "base", or null. Core removes a unit the moment it dies, so
 * foes that died this frame (`fallen`, their last state) are candidates too — usually the very
 * shot that killed them. Read-only and allocation-free; the visuals aim with it, core is not told.
 */
export function strikeTarget(u: Combatant, s: EngageView, fallen: readonly Combatant[]): Combatant | "base" | null {
  const dir = u.side === "player" ? 1 : -1;
  let best: Combatant | null = null;
  let bestDist = Infinity;
  for (const o of s.units) {
    if (o.side === u.side || o.hp <= 0) continue;
    const d = (o.x - u.x) * dir;
    if (d >= 0 && d <= u.stats.range && d < bestDist) {
      best = o;
      bestDist = d;
    }
  }
  for (const o of fallen) {
    if (o.side === u.side) continue;
    const d = (o.x - u.x) * dir;
    if (d >= 0 && d <= u.stats.range && d < bestDist) {
      best = o;
      bestDist = d;
    }
  }
  if (best) return best;
  const base = u.side === "player" ? s.bases.enemy : s.bases.player;
  const d = (base.x - u.x) * dir;
  return d >= 0 && d <= u.stats.range && (u.side === "enemy" || !s.barrierUp) ? "base" : null;
}

export interface UnitSnapshot {
  hp: number;
  atkTimerMs: number;
  x: number;
}

export interface UnitChange {
  /** The attack timer was reset upwards: the unit struck (or healed) this frame. */
  attacked: boolean;
  /** hp went down this frame. */
  hurt: boolean;
  /** Distance walked this frame (core units). */
  dx: number;
  /** First frame the unit is seen. */
  isNew: boolean;
}

export function snapshotUnits(units: readonly Combatant[]): Map<number, UnitSnapshot> {
  return new Map(units.map((u) => [u.id, { hp: u.hp, atkTimerMs: u.atkTimerMs, x: u.x }]));
}

/**
 * What happened to each living unit between two frames, read only from state: core
 * reports no per-hit events, so an attack is a reset of `atkTimerMs` and a hit is an hp
 * drop. With MAX_ELAPSED_MS (250) below every attack interval a reset is never missed.
 */
export function diffUnits(
  prev: ReadonlyMap<number, UnitSnapshot>,
  units: readonly Combatant[],
): Map<number, UnitChange> {
  const out = new Map<number, UnitChange>();
  for (const u of units) {
    const p = prev.get(u.id);
    if (!p) {
      out.set(u.id, { attacked: false, hurt: false, dx: 0, isNew: true });
      continue;
    }
    out.set(u.id, {
      attacked: u.atkTimerMs > p.atkTimerMs + 1e-6,
      hurt: u.hp < p.hp - 1e-6,
      dx: u.x - p.x,
      isNew: false,
    });
  }
  return out;
}

export interface FarTile {
  x: number;
  flip: boolean;
}

/**
 * Copies of a far-layer tile (positions in the layer's own coordinates) that cover what a
 * camera of width viewW sees while scrolling over [worldX0, worldX0 + worldW] with this
 * scroll factor. With `mirror` every second copy is flipped so non-seamless art meets
 * itself at mirrored edges instead of a visible seam.
 */
export function farTiles(opts: {
  tileW: number;
  viewW: number;
  worldW: number;
  factor: number;
  worldX0?: number;
  mirror?: boolean;
}): FarTile[] {
  const { tileW, viewW, worldW, factor, worldX0 = 0, mirror = true } = opts;
  if (tileW <= 0) return [];
  const minScroll = worldX0;
  const maxScroll = worldX0 + Math.max(0, worldW - viewW);
  const from = Math.floor((minScroll * factor) / tileW) * tileW;
  const to = maxScroll * factor + viewW;
  const tiles: FarTile[] = [];
  for (let x = from, i = 0; x < to; x += tileW, i++) tiles.push({ x, flip: mirror && i % 2 === 1 });
  return tiles;
}
