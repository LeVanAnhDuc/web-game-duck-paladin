import type Phaser from "phaser";
import { TOKENS } from "../../../art/tokens";
import type { UnitClass } from "../../../core/types";
import { Pool } from "./pool";

const { color, stroke } = TOKENS;

/** An arrow flies this share of its archer's attack interval, clamped to FLIGHT_MIN/MAX_MS. */
export const FLIGHT_SHARE = 0.2;
export const FLIGHT_MIN_MS = 120;
export const FLIGHT_MAX_MS = 260;
/** Most projectiles in the air at once (archers of both sides plus an arrow rain). */
export const MAX_PROJECTILES = 96;

export type ProjectileKind = "arrow" | "orb";

/** Flight time of a shot: short enough that the hit still reads as the archer's. */
export function flightMs(atkIntervalMs: number): number {
  return Math.min(FLIGHT_MAX_MS, Math.max(FLIGHT_MIN_MS, atkIntervalMs * FLIGHT_SHARE));
}

/** Height of the arc above the straight line, px: flatter for short shots, capped for long ones. */
export function arcApex(distPx: number): number {
  return Math.min(110, 34 + Math.abs(distPx) * 0.3);
}

export interface ArcPoint {
  x: number;
  y: number;
  /** Direction of travel, radians (screen space, y down). */
  angle: number;
}

/**
 * Point of a ballistic arc from (x0, y0) to (x1, y1) at t (0..1, clamped) that rises `apex`
 * px above the straight line at its middle — a parabola, the path of a thrown thing at
 * constant speed along x. Writes into `out` (no allocation) and returns it.
 */
export function arcPoint(x0: number, y0: number, x1: number, y1: number, apex: number, t: number, out: ArcPoint): ArcPoint {
  const k = Math.min(1, Math.max(0, t));
  out.x = x0 + (x1 - x0) * k;
  out.y = y0 + (y1 - y0) * k - 4 * apex * k * (1 - k);
  out.angle = Math.atan2(y1 - y0 - 4 * apex * (1 - 2 * k), x1 - x0);
  return out;
}

/**
 * What a unit shoots: archers (any side, any chapter) arrows; the sorcerer, and the drummers
 * striking from their 150 range (unit-roles design §1), a smoke orb.
 */
export function projectileKind(unitId: string, unitClass: UnitClass): ProjectileKind | null {
  if (unitClass === "archer") return "arrow";
  if (unitId === "an_phuthuy" || unitId === "trongdong" || unitId === "han_quansai") return "orb";
  return null;
}

export interface Projectile {
  kind: ProjectileKind;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  apex: number;
  born: number;
  dur: number;
  /** After landing an arrow stays stuck this long (ms), fading. */
  stickMs: number;
  /** Unit id whose hit flash waits for this shot, or -1. */
  victim: number;
  /** Travel direction on x, for the impact spark. */
  dir: number;
  side: "player" | "enemy";
  landed: boolean;
  /** Rain arrows land in the dirt (dust); shots at a unit spark. */
  rain: boolean;
  /** The victim is heavy: dust at its feet on landing. */
  heavy: boolean;
}

const blank = (): Projectile => ({
  kind: "arrow",
  x0: 0,
  y0: 0,
  x1: 0,
  y1: 0,
  apex: 0,
  born: 0,
  dur: 1,
  stickMs: 0,
  victim: -1,
  dir: 1,
  side: "player",
  landed: false,
  rain: false,
  heavy: false,
});

const ARROW_LEN = 38;

/**
 * Arrows and orbs in flight, pooled and drawn into one Graphics. Visual only: core has dealt
 * the damage already; `onLand` is told when a shot arrives so the hit can show then.
 */
export class Projectiles {
  readonly pool = new Pool<Projectile>(MAX_PROJECTILES, blank);
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly pt: ArcPoint = { x: 0, y: 0, angle: 0 };
  private now = 0;
  private readonly finished = (p: Projectile): boolean => this.now >= p.born + p.dur + p.stickMs;

  constructor(
    scene: Phaser.Scene,
    depth: number,
    private readonly onLand: (p: Projectile, now: number) => void,
  ) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  fire(
    kind: ProjectileKind,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    apex: number,
    now: number,
    dur: number,
    side: "player" | "enemy",
    victim = -1,
    stickMs = 0,
  ): Projectile | null {
    const p = this.pool.acquire();
    if (!p) return null;
    p.kind = kind;
    p.x0 = x0;
    p.y0 = y0;
    p.x1 = x1;
    p.y1 = y1;
    p.apex = apex;
    p.born = now;
    p.dur = Math.max(1, dur);
    p.stickMs = kind === "arrow" ? stickMs : 0;
    p.victim = victim;
    p.dir = x1 >= x0 ? 1 : -1;
    p.side = side;
    p.landed = false;
    p.rain = false;
    p.heavy = false;
    return p;
  }

  update(now: number): void {
    this.now = now;
    for (const p of this.pool.live) {
      if (!p.landed && now >= p.born + p.dur) {
        p.landed = true;
        this.onLand(p, now);
      }
    }
    this.pool.sweep(this.finished);
    const g = this.g;
    g.clear();
    for (const p of this.pool.live) {
      if (now < p.born) continue;
      const t = (now - p.born) / p.dur;
      if (p.kind === "orb") this.drawOrb(p, t);
      else {
        const fade = t <= 1 ? 1 : Math.max(0, 1 - (now - p.born - p.dur) / Math.max(1, p.stickMs));
        arcPoint(p.x0, p.y0, p.x1, p.y1, p.apex, t, this.pt);
        this.drawArrow(this.pt.x, this.pt.y, this.pt.angle, p.side, fade);
      }
    }
  }

  private drawArrow(x: number, y: number, angle: number, side: "player" | "enemy", a: number): void {
    const g = this.g;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const tx = x - c * ARROW_LEN;
    const ty = y - s * ARROW_LEN;
    // shaft: ink outline under a wood core
    g.lineStyle(5, color.ink, a);
    g.lineBetween(x, y, tx, ty);
    g.lineStyle(2.5, color.paper, a);
    g.lineBetween(x - c * 4, y - s * 4, tx, ty);
    // head
    g.fillStyle(color.ink, a);
    g.fillTriangle(x + c * 7, y + s * 7, x - c * 6 - s * 6, y - s * 6 + c * 6, x - c * 6 + s * 6, y - s * 6 - c * 6);
    // fletching in the side's colour
    const fx = tx + c * 10;
    const fy = ty + s * 10;
    g.fillStyle(side === "player" ? color.son : color.dichHi, a);
    g.fillTriangle(fx, fy, tx - s * 7, ty + c * 7, tx, ty);
    g.fillTriangle(fx, fy, tx + s * 7, ty - c * 7, tx, ty);
    g.lineStyle(stroke.small, color.ink, a);
    g.strokeTriangle(fx, fy, tx - s * 7, ty + c * 7, tx, ty);
    g.strokeTriangle(fx, fy, tx + s * 7, ty - c * 7, tx, ty);
  }

  private drawOrb(p: Projectile, t: number): void {
    const g = this.g;
    // a smoky tail: earlier points of the same arc, thinning out
    for (let k = 3; k >= 1; k--) {
      arcPoint(p.x0, p.y0, p.x1, p.y1, p.apex, t - k * 0.08, this.pt);
      g.fillStyle(color.dichHi, 0.55 - k * 0.13);
      g.fillCircle(this.pt.x, this.pt.y, 7 - k * 1.3);
    }
    arcPoint(p.x0, p.y0, p.x1, p.y1, p.apex, t, this.pt);
    g.fillStyle(color.dich, 1);
    g.fillCircle(this.pt.x, this.pt.y, 8);
    g.fillStyle(color.dichHi, 1);
    g.fillCircle(this.pt.x - 2, this.pt.y - 2.5, 3.5);
    g.lineStyle(stroke.small, color.ink, 1);
    g.strokeCircle(this.pt.x, this.pt.y, 8);
  }

  clear(): void {
    this.pool.clear();
    this.g.clear();
  }

  destroy(): void {
    this.g.destroy();
  }
}
