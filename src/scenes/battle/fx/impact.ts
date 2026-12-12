import type Phaser from "phaser";
import { TOKENS } from "../../../art/tokens";
import { Pool, fxCount } from "./pool";

const { color } = TOKENS;

/** Most particles alive at once (all effects together). Past it, new ones are skipped. */
export const MAX_PARTICLES = 200;

export type ParticleKind = "dot" | "leaf" | "shard" | "puff" | "streak" | "ring" | "crescent" | "star";

/** One pooled particle. Units: world px, px/s, px/s², radians, ms. */
export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Vertical acceleration (gravity > 0, lift < 0). */
  ay: number;
  rot: number;
  vr: number;
  size: number;
  /** Size multiplier reached at the end of life (1 = constant). */
  grow: number;
  color: number;
  /** Ink outline colour, or -1 for none. */
  edge: number;
  alpha: number;
  /** Scene time it appears (may be in the future: a delayed particle) and how long it lives. */
  born: number;
  life: number;
  /** Horizontal facing for `crescent` (1 right, -1 left). */
  dir: number;
}

const blank = (): Particle => ({
  kind: "dot",
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  ay: 0,
  rot: 0,
  vr: 0,
  size: 4,
  grow: 1,
  color: color.ink,
  edge: -1,
  alpha: 1,
  born: 0,
  life: 300,
  dir: 1,
});

/** Unit circle split in ELLIPSE_SEGMENTS, computed once (drawing an ellipse allocates nothing). */
const ELLIPSE_SEGMENTS = 24;
const COS = new Float32Array(ELLIPSE_SEGMENTS);
const SIN = new Float32Array(ELLIPSE_SEGMENTS);
for (let i = 0; i < ELLIPSE_SEGMENTS; i++) {
  COS[i] = Math.cos((i / ELLIPSE_SEGMENTS) * Math.PI * 2);
  SIN[i] = Math.sin((i / ELLIPSE_SEGMENTS) * Math.PI * 2);
}

/** Outline of an axis-aligned ellipse as a closed path (call fillPath / strokePath after). */
export function ellipsePath(g: Phaser.GameObjects.Graphics, x: number, y: number, rx: number, ry: number): void {
  g.beginPath();
  g.moveTo(x + rx, y);
  for (let i = 1; i < ELLIPSE_SEGMENTS; i++) g.lineTo(x + COS[i]! * rx, y + SIN[i]! * ry);
  g.closePath();
}

/** Upper half of an ellipse (a dome), as an open path. */
export function domePath(g: Phaser.GameObjects.Graphics, x: number, y: number, rx: number, ry: number): void {
  const half = ELLIPSE_SEGMENTS / 2;
  g.beginPath();
  g.moveTo(x + rx, y);
  for (let i = 1; i <= half; i++) g.lineTo(x + COS[i]! * rx, y - SIN[i]! * ry);
}

/** A leaf: a pointed diamond along angle `rot`, length 2·size. */
export function leafPath(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, rot: number): void {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const w = size * 0.42;
  g.beginPath();
  g.moveTo(x + c * size, y + s * size);
  g.lineTo(x + c * size * 0.1 - s * w, y + s * size * 0.1 + c * w);
  g.lineTo(x - c * size, y - s * size);
  g.lineTo(x + c * size * 0.1 + s * w, y + s * size * 0.1 - c * w);
  g.closePath();
}

/**
 * The particle layer: every spark, leaf, dust puff and shard of the battle, from one pool of
 * MAX_PARTICLES, drawn into a single Graphics each frame. Spawning past the cap returns null
 * and the effect just has fewer pieces.
 */
export class Particles {
  readonly pool = new Pool<Particle>(MAX_PARTICLES, blank);
  private readonly g: Phaser.GameObjects.Graphics;
  private last = -1;
  private now = 0;
  /** Made once: sweeping with a fresh closure each frame would allocate. */
  private readonly expired = (p: Particle): boolean => this.now - p.born >= p.life;

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  /** A particle with every field reset; null when the pool is spent. */
  spawn(kind: ParticleKind, x: number, y: number, now: number, life: number): Particle | null {
    const p = this.pool.acquire();
    if (!p) return null;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.ay = 0;
    p.rot = 0;
    p.vr = 0;
    p.size = 4;
    p.grow = 1;
    p.color = color.ink;
    p.edge = -1;
    p.alpha = 1;
    p.born = now;
    p.life = life;
    p.dir = 1;
    return p;
  }

  update(now: number): void {
    const dt = this.last < 0 ? 0 : Math.min(100, now - this.last) / 1000;
    this.last = now;
    this.now = now;
    this.pool.sweep(this.expired);
    const g = this.g;
    g.clear();
    for (const p of this.pool.live) {
      if (now < p.born) continue;
      p.vy += p.ay * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      drawParticle(g, p, (now - p.born) / p.life);
    }
  }

  clear(): void {
    this.pool.clear();
    this.g.clear();
  }

  destroy(): void {
    this.g.destroy();
  }
}

function drawParticle(g: Phaser.GameObjects.Graphics, p: Particle, age: number): void {
  // full strength for the first half of life, then fade out
  const a = p.alpha * (age < 0.5 ? 1 : Math.max(0, (1 - age) / 0.5));
  const size = p.size * (1 + (p.grow - 1) * age);
  switch (p.kind) {
    case "dot":
      g.fillStyle(p.color, a);
      g.fillCircle(p.x, p.y, size);
      if (p.edge >= 0) {
        g.lineStyle(TOKENS.stroke.small, p.edge, a);
        g.strokeCircle(p.x, p.y, size);
      }
      return;
    case "puff":
      g.fillStyle(p.color, a * 0.75);
      g.fillCircle(p.x, p.y, size);
      return;
    case "leaf":
      leafPath(g, p.x, p.y, size, p.rot);
      g.fillStyle(p.color, a);
      g.fillPath();
      if (p.edge >= 0) {
        g.lineStyle(TOKENS.stroke.small, p.edge, a);
        g.strokePath();
      }
      return;
    case "shard": {
      const c0 = Math.cos(p.rot);
      const s0 = Math.sin(p.rot);
      const c1 = Math.cos(p.rot + 2.3);
      const s1 = Math.sin(p.rot + 2.3);
      const c2 = Math.cos(p.rot + 4.1);
      const s2 = Math.sin(p.rot + 4.1);
      g.fillStyle(p.color, a);
      g.fillTriangle(p.x + c0 * size, p.y + s0 * size, p.x + c1 * size * 0.8, p.y + s1 * size * 0.8, p.x + c2 * size * 0.65, p.y + s2 * size * 0.65);
      if (p.edge >= 0) {
        g.lineStyle(TOKENS.stroke.small, p.edge, a);
        g.strokeTriangle(p.x + c0 * size, p.y + s0 * size, p.x + c1 * size * 0.8, p.y + s1 * size * 0.8, p.x + c2 * size * 0.65, p.y + s2 * size * 0.65);
      }
      return;
    }
    case "streak": {
      const speed = Math.hypot(p.vx, p.vy) || 1;
      const ex = p.x - (p.vx / speed) * size;
      const ey = p.y - (p.vy / speed) * size;
      if (p.edge >= 0) {
        g.lineStyle(6, p.edge, a);
        g.lineBetween(p.x, p.y, ex, ey);
      }
      g.lineStyle(3, p.color, a);
      g.lineBetween(p.x, p.y, ex, ey);
      return;
    }
    case "ring":
      ellipsePath(g, p.x, p.y, size, size * 0.3);
      if (p.edge >= 0) {
        g.lineStyle(TOKENS.stroke.main + 2, p.edge, a * 0.8);
        g.strokePath();
      }
      g.lineStyle(TOKENS.stroke.main, p.color, a);
      g.strokePath();
      return;
    case "crescent":
      drawCrescent(g, p, size, age, a);
      return;
    case "star": {
      // a four-point hit star, shrinking as it fades
      const r = size * (1 - 0.5 * age);
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = p.rot + (i * Math.PI) / 4;
        const rr = i % 2 === 0 ? r : r * 0.36;
        if (i === 0) g.moveTo(p.x + Math.cos(ang) * rr, p.y + Math.sin(ang) * rr);
        else g.lineTo(p.x + Math.cos(ang) * rr, p.y + Math.sin(ang) * rr);
      }
      g.closePath();
      g.fillStyle(p.color, a);
      g.fillPath();
      g.lineStyle(TOKENS.stroke.small, color.ink, a);
      g.strokePath();
      return;
    }
  }
}

/** Slash arc: an ink crescent swept over the top and down-forward, tapered at both ends. */
function drawCrescent(g: Phaser.GameObjects.Graphics, p: Particle, r: number, age: number, a: number): void {
  const from = -2.0;
  const full = 2.6;
  // the blade draws its arc during the first 40% of life
  const sweep = full * Math.min(1, age / 0.4 + 0.25);
  const n = 10;
  const thick = r * 0.2;
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const ang = from + (sweep * i) / n;
    const px = p.x + Math.cos(ang) * r * p.dir;
    const py = p.y + Math.sin(ang) * r;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  for (let i = n; i >= 0; i--) {
    const k = i / n;
    const ang = from + sweep * k;
    // thickest towards the leading edge, thin at the start
    const rr = r - thick * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.05));
    g.lineTo(p.x + Math.cos(ang) * rr * p.dir, p.y + Math.sin(ang) * rr);
  }
  g.closePath();
  g.fillStyle(color.ink, a * 0.6);
  g.fillPath();
  g.lineStyle(TOKENS.stroke.small, p.color, a);
  g.strokePath();
}

/** The small on-hit effects of the battle, emitted into the shared particle layer. */
export class Impacts {
  constructor(
    private readonly particles: Particles,
    private readonly reduced: boolean,
  ) {}

  /** Sparks and an ink splash at the contact point; `dir` is the way the blow travelled. */
  spark(x: number, y: number, dir: number, now: number): void {
    const star = this.particles.spawn("star", x, y, now, 130);
    if (star) {
      star.size = 13;
      star.rot = Math.random() * 0.8;
      star.color = color.ngheHi;
    }
    const n = fxCount(5, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("streak", x, y, now, 150 + Math.random() * 60);
      if (!p) return;
      const ang = (Math.random() - 0.5) * 2.2 - Math.PI / 2 * 0.35;
      const speed = 160 + Math.random() * 160;
      p.vx = Math.cos(ang) * speed * dir;
      p.vy = Math.sin(ang) * speed;
      p.size = 11;
      p.color = color.ngheHi;
      p.edge = color.ink;
    }
    const m = fxCount(3, this.reduced);
    for (let i = 0; i < m; i++) {
      const p = this.particles.spawn("dot", x, y, now, 260);
      if (!p) return;
      p.vx = (40 + Math.random() * 90) * dir;
      p.vy = -60 - Math.random() * 80;
      p.ay = 600;
      p.size = 2 + Math.random() * 2;
      p.color = color.ink;
    }
  }

  /** A dust cloud at the feet (heavy units hit, landings). */
  dust(x: number, groundY: number, now: number, n = 4, spread = 30): void {
    const k = fxCount(n, this.reduced);
    for (let i = 0; i < k; i++) {
      const p = this.particles.spawn("puff", x + (Math.random() - 0.5) * spread, groundY - 4, now, 420 + Math.random() * 160);
      if (!p) return;
      p.vx = (Math.random() - 0.5) * 60;
      p.vy = -20 - Math.random() * 30;
      p.size = 7 + Math.random() * 4;
      p.grow = 2;
      p.color = color.paperDot;
    }
  }

  /** The ink arc of a sword cut in front of the attacker. */
  slash(x: number, y: number, dir: number, radius: number, side: "player" | "enemy", now: number): void {
    const p = this.particles.spawn("crescent", x, y, now, 200);
    if (!p) return;
    p.size = radius;
    p.dir = dir;
    p.color = side === "player" ? color.sonHi : color.dichHi;
  }

  /** A puff of purple smoke where the sorcerer's orb bursts. */
  smoke(x: number, y: number, now: number): void {
    const n = fxCount(6, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("puff", x + (Math.random() - 0.5) * 16, y + (Math.random() - 0.5) * 16, now, 380 + Math.random() * 120);
      if (!p) return;
      p.vx = (Math.random() - 0.5) * 70;
      p.vy = -30 - Math.random() * 40;
      p.size = 6 + Math.random() * 3;
      p.grow = 2.2;
      p.color = i % 2 ? color.dichHi : color.dich;
    }
  }
}
