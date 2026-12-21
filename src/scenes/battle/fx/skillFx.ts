import type Phaser from "phaser";
import { TOKENS } from "../../../art/tokens";
import type { Combatant } from "../../../core/battle/state";
import type { SkillDef } from "../../../core/types";
import { GROUND_Y } from "../layout";
import { Particles, domePath, ellipsePath, leafPath } from "./impact";
import { Pool, fxCount } from "./pool";
import { arcPoint, type ArcPoint, type Projectiles } from "./projectiles";

const { color, stroke } = TOKENS;

export type SkillFxKind =
  | "bambooSweep"
  | "rockWall"
  | "healLeaves"
  | "arrowRain"
  | "shieldRing"
  | "riceToBar"
  | "lightning"
  | "warDrum"
  | "inkBurst"
  | "stakes"
  | "weaken";

/** The dedicated effect of each chapter-1 skill. */
const SKILL_FX: Readonly<Record<string, SkillFxKind>> = {
  nho_tre: "bambooSweep",
  doi_non: "rockWall",
  hoi_mau: "healLeaves",
  mua_ten: "arrowRain",
  khien: "shieldRing",
  com_nam: "riceToBar",
  sam_set: "lightning",
  trong_tran: "warDrum",
};

/**
 * Effect of a skill: stakes rising out of the ground for a damage skill that slows (Cọc
 * Bạch Đằng), a grey pall for any weaken, else its own by id, else one that fits what the
 * skill does.
 */
export function skillFxFor(def: SkillDef): SkillFxKind {
  if (def.effect.kind === "damage" && def.effect.slow) return "stakes";
  if (def.effect.kind === "weaken") return "weaken";
  const own = SKILL_FX[def.id];
  if (own) return own;
  switch (def.effect.kind) {
    case "damage":
      return "inkBurst";
    case "wall":
      return "rockWall";
    case "heal":
    case "inspire":
      return "healLeaves";
    case "shield":
      return "shieldRing";
    case "unitEnergy":
      return "riceToBar";
    case "haste":
    case "rally":
    case "summon":
      return "warDrum";
    case "trample":
      return "inkBurst";
  }
}

/** Where a skill hurts, in core x: the same centre and radius core's damageFoes uses. */
export function skillArea(def: SkillDef, heroX: number): { centre: number; radius: number } | null {
  const e = def.effect;
  if (e.kind === "damage" || e.kind === "weaken") return { centre: heroX + e.offset, radius: e.radius };
  if (e.kind === "wall") return { centre: heroX, radius: e.radius };
  if (e.kind === "trample") return { centre: heroX + e.length / 2, radius: e.length / 2 };
  return null;
}

/**
 * Whether an effect draws the dark ground mark over its area: only skills that hit an area
 * (skillArea non-null) — a buff has no area, so a mark there would be a fake one. The rock
 * wall draws its own crack instead.
 */
export function drawsAreaMark(kind: SkillFxKind, hasArea: boolean): boolean {
  return hasArea && kind !== "rockWall";
}

/** Most medicine leaves one heal cast spawns, all allies together (before reduced motion). */
export const HEAL_LEAF_CAP = 24;

/**
 * Leaves per ally and in total for a heal on `allies` units: up to 4 each, but never more
 * than HEAL_LEAF_CAP per cast, so a crowd's heal does not drain the shared particle pool
 * the combat sparks also draw from.
 */
export function healLeafBudget(allies: number, reduced: boolean): { perAlly: number; total: number } {
  const total = fxCount(HEAL_LEAF_CAP, reduced);
  const perAlly = allies <= 0 ? 0 : Math.max(1, Math.min(fxCount(4, reduced), Math.floor(total / allies)));
  return { perAlly, total };
}

/** Px between two stakes of one Cọc Bạch Đằng cast. */
export const STAKE_SPACING = 22;

/**
 * Stakes rising across an area of `radius` px: one every STAKE_SPACING px over the whole
 * width (at least 3), cut to the reduced-motion share.
 */
export function stakeCount(radius: number, reduced: boolean): number {
  return fxCount(Math.max(3, Math.floor((2 * radius) / STAKE_SPACING) + 1), reduced);
}

/** A slowed unit's pale water wash (MULTIPLY tint): the art stays readable, only cooler. */
export const SLOW_TINT = 0xbcd6f2;

/** A weakened unit's grey (MULTIPLY tint): drained of colour, still readable (chapter-6 design §4.1). */
export const WEAKEN_TINT = 0xaaa59c;

/** `base` (white if none) multiplied by `wash`, per channel. */
export function tintOver(base: number | undefined, wash: number): number {
  const b = base ?? 0xffffff;
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const c = Math.round((((b >> shift) & 0xff) * ((wash >> shift) & 0xff)) / 255);
    out |= c << shift;
  }
  return out;
}

/** `base` (a part's own colour correction, white if none) washed with SLOW_TINT, per channel. */
export function slowTintOver(base: number | undefined): number {
  return tintOver(base, SLOW_TINT);
}

/**
 * The status wash a unit's art carries, or null for none: the slow's water, the weaken's
 * grey, or both multiplied when both run. A tint, never a motion, so reduced motion keeps it.
 */
export function statusWash(c: Pick<Combatant, "slowMs" | "weakenMs">): number | null {
  const slowed = c.slowMs > 0;
  const weakened = c.weakenMs > 0;
  if (slowed && weakened) return tintOver(SLOW_TINT, WEAKEN_TINT);
  if (weakened) return WEAKEN_TINT;
  return slowed ? SLOW_TINT : null;
}

/**
 * A routed unit (core `routMs`) faces its own base while it flees. Facing is a pose, not a
 * motion, so reduced motion keeps it.
 */
export function facesHome(c: Pick<Combatant, "routMs">): boolean {
  return c.routMs > 0;
}

/** The sweat drops over a routed unit's head: a motion, so reduced motion leaves the facing alone. */
export function showsSweat(c: Pick<Combatant, "routMs">, reduced: boolean): boolean {
  return facesHome(c) && !reduced;
}

/** Screen shake limits (MASTER.md section 7). */
export const SHAKE_MAX_PX = 6;
export const SHAKE_MAX_MS = 200;

/** Signature skills and the lightning shake the screen briefly; nothing shakes under reduced motion. */
export function skillShake(def: SkillDef, reduced: boolean): { px: number; ms: number } | null {
  if (reduced) return null;
  if (def.id === "sam_set") return { px: SHAKE_MAX_PX, ms: SHAKE_MAX_MS };
  if (def.signature) return { px: 5, ms: 160 };
  return null;
}

/** What the skill effects read of a unit's view. */
export interface FxView {
  /** Drawn x (world px) and on-screen body height. */
  readonly x: number;
  readonly heightPx: number;
}

export interface FxContext {
  units: readonly Combatant[];
  view(id: number): FxView | undefined;
}

interface Effect {
  kind: SkillFxKind;
  /** Hero x and area centre (world px), area radius (px). */
  x: number;
  cx: number;
  r: number;
  /** The skill hits an area (skillArea non-null): only then is the ground marked. */
  area: boolean;
  born: number;
  dur: number;
  /** The effect's one delayed beat (impact) has played. */
  beat: boolean;
  shake: { px: number; ms: number } | null;
  /** Random shape data rolled at cast (bolt zigzags). */
  seed: Float32Array;
}

const BOLT_POINTS = 9;
const blankEffect = (): Effect => ({
  kind: "inkBurst",
  x: 0,
  cx: 0,
  r: 0,
  area: false,
  born: 0,
  dur: 1,
  beat: false,
  shake: null,
  seed: new Float32Array(BOLT_POINTS * 2),
});

const DUR: Record<SkillFxKind, number> = {
  bambooSweep: 520,
  rockWall: 650,
  healLeaves: 1000,
  arrowRain: 700,
  shieldRing: 450,
  riceToBar: 800,
  lightning: 620,
  warDrum: 800,
  inkBurst: 450,
  stakes: 900,
  weaken: 700,
};

/** The bamboo whips through its arc in this share of the effect (the damage is already dealt). */
const SWEEP_SHARE = 0.32;

/**
 * Every skill's effect, drawn in code with ink outlines and palette colours: one-shot effects
 * from a small pool (each lives well under a second), sized to the skill's real area, plus the
 * lasting status marks read straight from state — a golden dome over shielded allies and wind
 * streaks behind hasted ones, for exactly as long as core keeps the status.
 */
export class SkillFx {
  private readonly effects = new Pool<Effect>(12, blankEffect);
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly front: Phaser.GameObjects.Graphics;
  private readonly pt: ArcPoint = { x: 0, y: 0, angle: 0 };
  private now = 0;
  private readonly finished = (e: Effect): boolean => this.now - e.born >= e.dur;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly particles: Particles,
    private readonly projectiles: Projectiles,
    private readonly reduced: boolean,
    depth: { back: number; front: number },
  ) {
    this.back = scene.add.graphics().setDepth(depth.back);
    this.front = scene.add.graphics().setDepth(depth.front);
  }

  /** A skill was cast with the hero at world x `heroX` (px). `area` is skillArea in world px. */
  cast(def: SkillDef, heroX: number, area: { centre: number; radius: number } | null, now: number, ctx: FxContext): void {
    const kind = skillFxFor(def);
    const e = this.effects.acquire();
    if (e) {
      e.kind = kind;
      e.x = heroX;
      e.cx = area?.centre ?? heroX;
      e.r = area?.radius ?? 60;
      e.area = area !== null;
      e.born = now;
      e.dur = DUR[kind];
      e.beat = false;
      e.shake = skillShake(def, this.reduced);
      if (kind === "lightning") {
        for (let i = 0; i < e.seed.length; i++) e.seed[i] = (Math.random() - 0.5) * 2;
      }
    }
    switch (kind) {
      case "rockWall":
        this.rockBurst(e?.cx ?? heroX, e?.r ?? 60, now);
        break;
      case "healLeaves":
        this.healLeaves(ctx, now);
        break;
      case "arrowRain":
        this.arrowRain(area?.centre ?? heroX, area?.radius ?? 80, now);
        break;
      case "shieldRing":
        this.allyRings(ctx, now, color.nghe);
        break;
      case "riceToBar":
        this.riceBurst(heroX, ctx, now);
        break;
      case "lightning":
        this.lightningBurst(e?.cx ?? heroX, e?.r ?? 80, now);
        break;
      case "warDrum":
        this.allyRings(ctx, now, color.son);
        break;
      case "inkBurst":
        this.inkBurst(e?.cx ?? heroX, e?.r ?? 60, now);
        break;
      case "stakes":
        this.stakeSplash(e?.cx ?? heroX, e?.r ?? 60, now);
        break;
      case "weaken":
        this.weakenPall(e?.cx ?? heroX, e?.r ?? 60, now);
        break;
      case "bambooSweep":
        break; // its burst plays at the end of the swing (update)
    }
    // everything but the bamboo hits at once; the bamboo shakes as it lands
    if (e && kind !== "bambooSweep") this.shake(e);
  }

  update(now: number, ctx: FxContext): void {
    this.now = now;
    this.effects.sweep(this.finished);
    this.back.clear();
    this.front.clear();
    this.drawStatus(now, ctx);
    for (const e of this.effects.live) {
      const age = (now - e.born) / e.dur;
      if (drawsAreaMark(e.kind, e.area)) this.areaMark(e, age);
      switch (e.kind) {
        case "bambooSweep":
          this.drawBamboo(e, age, now);
          break;
        case "rockWall":
          this.drawCrack(e, age);
          break;
        case "lightning":
          this.drawLightning(e, age);
          break;
        case "warDrum":
          this.drawWaves(e, age);
          break;
        case "riceToBar":
          this.drawRiceBall(e, age);
          break;
        case "stakes":
          this.drawStakes(e, age);
          break;
        default:
          break;
      }
    }
  }

  clear(): void {
    this.effects.clear();
    this.back.clear();
    this.front.clear();
  }

  destroy(): void {
    this.back.destroy();
    this.front.destroy();
  }

  private shake(e: Effect): void {
    if (!e.shake) return;
    const cam = this.scene.cameras.main;
    cam.shake(e.shake.ms, e.shake.px / Math.max(1, cam.width));
  }

  // ---- lasting status marks ------------------------------------------------------------

  private drawStatus(now: number, ctx: FxContext): void {
    const g = this.front;
    for (const u of ctx.units) {
      if (u.hp <= 0 || u.stationary) continue;
      if (u.shieldMs > 0 && u.shield > 0) {
        const v = ctx.view(u.id);
        if (v) {
          const a = Math.min(1, u.shieldMs / 400);
          const pulse = this.reduced ? 1 : 1 + 0.035 * Math.sin(now / 170 + u.id);
          const rx = Math.max(36, v.heightPx * 0.42) * pulse;
          const ry = (v.heightPx + 18) * pulse;
          domePath(g, v.x, GROUND_Y + 2, rx, ry);
          g.fillStyle(color.ngheHi, 0.12 * a);
          g.fillPath();
          g.lineStyle(stroke.main + 2, color.ink, 0.35 * a);
          g.strokePath();
          g.lineStyle(stroke.small, color.nghe, 0.9 * a);
          g.strokePath();
        }
      }
      if (u.hasteMs > 0) {
        const v = ctx.view(u.id);
        if (v) this.windStreaks(v, u.side === "player" ? 1 : -1, Math.min(1, u.hasteMs / 300), now, u.id);
      }
      // reduced motion: the grey tint alone marks a weakened unit (unitView statusWash)
      if (u.weakenMs > 0 && !this.reduced) {
        const v = ctx.view(u.id);
        if (v) this.weakenArrow(v, Math.min(1, u.weakenMs / 300), now, u.id);
      }
      if (showsSweat(u, this.reduced)) {
        const v = ctx.view(u.id);
        if (v) this.sweatDrops(v, Math.min(1, u.routMs / 300), now, u.id);
      }
    }
  }

  /**
   * Two small sweat drops flicking off a routed unit's head and falling away, drawn every
   * frame so they follow the fleeing unit (no particles: a routed crowd costs no pool slots).
   */
  private sweatDrops(v: FxView, a: number, now: number, id: number): void {
    const g = this.front;
    const head = GROUND_Y - v.heightPx - 2;
    for (let k = 0; k < 2; k++) {
      const t = (now / 650 + k * 0.5 + id * 0.37) % 1;
      const side = k === 0 ? 1 : -1;
      const x = v.x + side * (10 + 8 * t);
      const y = head + 16 * t * t;
      const alpha = a * (1 - t);
      g.fillStyle(color.manaB, alpha);
      g.fillTriangle(x - 3, y, x + 3, y, x, y - 7);
      g.fillCircle(x, y, 3);
      g.lineStyle(stroke.small, color.ink, alpha);
      g.strokeCircle(x, y, 3);
    }
  }

  /** A small grey arrow pointing down over a weakened unit's head, bobbing gently. */
  private weakenArrow(v: FxView, a: number, now: number, id: number): void {
    const g = this.front;
    const bob = 2 * Math.sin(now / 260 + id);
    const tip = GROUND_Y - v.heightPx - 8 + bob;
    const x = v.x;
    g.beginPath();
    g.moveTo(x - 3, tip - 16);
    g.lineTo(x + 3, tip - 16);
    g.lineTo(x + 3, tip - 8);
    g.lineTo(x + 8, tip - 8);
    g.lineTo(x, tip);
    g.lineTo(x - 8, tip - 8);
    g.lineTo(x - 3, tip - 8);
    g.closePath();
    g.fillStyle(WEAKEN_TINT, 0.95 * a);
    g.fillPath();
    g.lineStyle(stroke.small, color.ink, a);
    g.strokePath();
  }

  /** Short wind lines trailing behind a hasted unit. */
  private windStreaks(v: FxView, dir: number, a: number, now: number, id: number): void {
    const g = this.back;
    const tail = v.x - dir * 26;
    for (let i = 0; i < 3; i++) {
      const y = GROUND_Y - v.heightPx * (0.25 + i * 0.25);
      const len = 22 + 10 * Math.sin(now / 90 + i * 1.7 + id);
      const x0 = tail - dir * (i % 2) * 8;
      g.lineStyle(6, color.ink, 0.6 * a);
      g.lineBetween(x0, y, x0 - dir * len, y);
      g.lineStyle(3, color.paper, a);
      g.lineBetween(x0, y, x0 - dir * len, y);
    }
  }

  // ---- one-shot bursts (particles) --------------------------------------------------------

  /** A dark ellipse on the ground over the area the skill hits, fading with the effect. */
  private areaMark(e: Effect, age: number): void {
    const a = Math.max(0, 1 - age);
    ellipsePath(this.back, e.cx, GROUND_Y + 2, e.r, e.r * 0.2);
    this.back.fillStyle(color.ink, 0.16 * a);
    this.back.fillPath();
    this.back.lineStyle(stroke.small, color.ink, 0.35 * a);
    this.back.strokePath();
  }

  private rockBurst(cx: number, r: number, now: number): void {
    const n = fxCount(10, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("shard", cx + (Math.random() - 0.5) * 2 * r, GROUND_Y - 8, now, 650);
      if (!p) break;
      p.vx = (Math.random() - 0.5) * 240;
      p.vy = -300 - Math.random() * 220;
      p.ay = 1150;
      p.rot = Math.random() * 6.28;
      p.vr = (Math.random() - 0.5) * 14;
      p.size = 7 + Math.random() * 6;
      p.color = i % 3 === 0 ? color.goLo : color.go;
      p.edge = color.ink;
    }
    this.dust(cx, r * 2, 8, now);
    const ring = this.particles.spawn("ring", cx, GROUND_Y, now, 420);
    if (ring) {
      ring.size = r * 0.8;
      ring.grow = 1.5;
      ring.color = color.goLo;
      ring.edge = color.ink;
    }
  }

  private dust(cx: number, spread: number, n: number, now: number): void {
    const k = fxCount(n, this.reduced);
    for (let i = 0; i < k; i++) {
      const p = this.particles.spawn("puff", cx + (Math.random() - 0.5) * spread, GROUND_Y - 4, now, 500 + Math.random() * 200);
      if (!p) return;
      p.vx = (Math.random() - 0.5) * 80;
      p.vy = -25 - Math.random() * 40;
      p.size = 9 + Math.random() * 6;
      p.grow = 2;
      p.color = color.paperDot;
    }
  }

  /** Medicine leaves drifting up from every ally, and a green ring at their feet. */
  private healLeaves(ctx: FxContext, now: number): void {
    let allies = 0;
    for (const u of ctx.units) if (u.side === "player" && u.hp > 0 && !u.stationary) allies++;
    const { perAlly, total } = healLeafBudget(allies, this.reduced);
    let left = total;
    for (const u of ctx.units) {
      if (left <= 0) return;
      if (u.side !== "player" || u.hp <= 0 || u.stationary) continue;
      const v = ctx.view(u.id);
      if (!v) continue;
      const ring = this.particles.spawn("ring", v.x, GROUND_Y, now, 520);
      if (ring) {
        ring.size = 24;
        ring.grow = 1.7;
        ring.color = color.lucHi;
        ring.edge = color.ink;
      }
      for (let i = 0; i < perAlly && left > 0; i++, left--) {
        const p = this.particles.spawn("leaf", v.x + (Math.random() - 0.5) * 40, GROUND_Y - v.heightPx * (0.55 + Math.random() * 0.35), now + i * 90, 1000);
        if (!p) return;
        p.vx = (Math.random() - 0.5) * 50;
        p.vy = -70 - Math.random() * 40;
        p.ay = -40;
        p.rot = Math.random() * 6.28;
        p.vr = (Math.random() - 0.5) * 4;
        p.size = 11;
        p.color = i % 2 ? color.lucHi : color.luc;
        p.edge = color.ink;
      }
    }
  }

  /** Arrows falling out of the sky over the whole area, landing within the first half second. */
  private arrowRain(cx: number, r: number, now: number): void {
    const n = Math.max(5, fxCount(14, this.reduced));
    for (let i = 0; i < n; i++) {
      // spread evenly over the area, jittered, so the rain covers exactly where it hurts
      const tx = cx - r + ((i + 0.2 + Math.random() * 0.6) / n) * 2 * r;
      const p = this.projectiles.fire(
        "arrow",
        tx - 150 - Math.random() * 30,
        GROUND_Y - 440,
        tx,
        GROUND_Y - 2 + Math.random() * 6,
        0,
        now + (i * 300) / n + Math.random() * 30,
        200,
        "player",
        -1,
        380,
      );
      if (p) p.rain = true;
    }
  }

  /** A ring at each ally's feet (shield gold, drum red). */
  private allyRings(ctx: FxContext, now: number, ringColor: number): void {
    for (const u of ctx.units) {
      if (u.side !== "player" || u.hp <= 0 || u.stationary) continue;
      const v = ctx.view(u.id);
      if (!v) continue;
      const p = this.particles.spawn("ring", v.x, GROUND_Y, now, 450);
      if (!p) return;
      p.size = 26;
      p.grow = 1.8;
      p.color = ringColor;
      p.edge = color.ink;
    }
  }

  /** Rice grains popping out of the rice ball over the hero (the HUD flies more to the bar). */
  private riceBurst(heroX: number, ctx: FxContext, now: number): void {
    const top = GROUND_Y - this.heroHeight(ctx) - 34;
    const n = fxCount(8, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("dot", heroX, top, now + 120, 520);
      if (!p) return;
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const speed = 110 + Math.random() * 90;
      p.vx = Math.cos(ang) * speed;
      p.vy = Math.sin(ang) * speed;
      p.ay = 420;
      p.size = 3;
      p.color = color.paper;
      p.edge = color.ink;
    }
  }

  private heroHeight(ctx: FxContext): number {
    for (const u of ctx.units) if (u.isHero) return ctx.view(u.id)?.heightPx ?? 150;
    return 150;
  }

  private lightningBurst(cx: number, r: number, now: number): void {
    const n = fxCount(12, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("streak", cx + (Math.random() - 0.5) * 20, GROUND_Y - 6, now, 260);
      if (!p) break;
      const ang = -Math.PI * (0.08 + Math.random() * 0.84);
      const speed = 260 + Math.random() * 220;
      p.vx = Math.cos(ang) * speed;
      p.vy = Math.sin(ang) * speed;
      p.ay = 500;
      p.size = 14;
      p.color = color.ngheHi;
      p.edge = color.ink;
    }
    const ring = this.particles.spawn("ring", cx, GROUND_Y, now, 380);
    if (ring) {
      ring.size = r * 0.6;
      ring.grow = 1.7;
      ring.color = color.ngheHi;
      ring.edge = color.ink;
    }
    this.dust(cx, r, 5, now);
  }

  /** River water thrown up where the stakes break the ground, and a pale ring over the area. */
  private stakeSplash(cx: number, r: number, now: number): void {
    const n = fxCount(12, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("dot", cx - r + ((i + 0.5) / n) * 2 * r, GROUND_Y - 6, now + (i * 240) / n, 520);
      if (!p) break;
      p.vx = (Math.random() - 0.5) * 90;
      p.vy = -170 - Math.random() * 130;
      p.ay = 780;
      p.size = 3 + Math.random() * 2;
      p.color = i % 2 ? color.chamHi : color.paper;
      p.edge = color.ink;
    }
    const ring = this.particles.spawn("ring", cx, GROUND_Y, now, 480);
    if (ring) {
      ring.size = r * 0.6;
      ring.grow = 1.6;
      ring.color = color.chamHi;
      ring.edge = color.ink;
    }
  }

  /** Grey ash settling over the weakened area, and a dull ring (chapter-6 design §4.1). */
  private weakenPall(cx: number, r: number, now: number): void {
    const n = fxCount(8, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("dot", cx - r + ((i + 0.5) / n) * 2 * r, GROUND_Y - 150, now + (i * 200) / n, 600);
      if (!p) break;
      p.vx = (Math.random() - 0.5) * 30;
      p.vy = 120 + Math.random() * 60;
      p.ay = 0;
      p.size = 3 + Math.random() * 2;
      p.color = WEAKEN_TINT;
      p.edge = color.ink;
    }
    const ring = this.particles.spawn("ring", cx, GROUND_Y, now, 480);
    if (ring) {
      ring.size = r * 0.6;
      ring.grow = 1.5;
      ring.color = WEAKEN_TINT;
      ring.edge = color.ink;
    }
  }

  private inkBurst(cx: number, r: number, now: number): void {
    const ring = this.particles.spawn("ring", cx, GROUND_Y, now, 420);
    if (ring) {
      ring.size = r * 0.5;
      ring.grow = 2;
      ring.color = color.son;
      ring.edge = color.ink;
    }
    const n = fxCount(10, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("dot", cx + (Math.random() - 0.5) * r, GROUND_Y - 10, now, 420);
      if (!p) return;
      p.vx = (Math.random() - 0.5) * 220;
      p.vy = -160 - Math.random() * 160;
      p.ay = 900;
      p.size = 3 + Math.random() * 3;
      p.color = color.ink;
    }
  }

  // ---- drawn effects ------------------------------------------------------------------------

  /** A giant bamboo stalk whipped from behind the hero over the area, then leaves everywhere. */
  private drawBamboo(e: Effect, age: number, now: number): void {
    const g = this.front;
    const px = e.x;
    const py = GROUND_Y - 110;
    const len = Math.max(130, (e.cx + e.r - px) * 1.2 + 24);
    const a0 = -2.6;
    const a1 = 0.42;
    const u = Math.min(1, age / SWEEP_SHARE);
    const k = 1 - (1 - u) * (1 - u) * (1 - u);
    const ang = a0 + (a1 - a0) * k;
    const fade = age <= SWEEP_SHARE ? 1 : Math.max(0, 1 - (age - SWEEP_SHARE) / (1 - SWEEP_SHARE));

    // the swept trail: a green fan from where the stalk started to where it is
    const n = 14;
    const inner = len * 0.38;
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = a0 + ((ang - a0) * i) / n;
      const x = px + Math.cos(t) * len;
      const y = py + Math.sin(t) * len;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    for (let i = n; i >= 0; i--) {
      const t = a0 + ((ang - a0) * i) / n;
      g.lineTo(px + Math.cos(t) * inner, py + Math.sin(t) * inner);
    }
    g.closePath();
    g.fillStyle(color.lucHi, 0.3 * fade);
    g.fillPath();
    g.lineStyle(stroke.small, color.ink, 0.45 * fade);
    g.strokePath();

    // the stalk: a thick green pole with ink nodes, a leafy tip
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const w = 10;
    const bx = px - c * 22;
    const by = py - s * 22;
    const tx = px + c * len;
    const ty = py + s * len;
    g.beginPath();
    g.moveTo(bx - s * w, by + c * w);
    g.lineTo(tx - s * w * 0.7, ty + c * w * 0.7);
    g.lineTo(tx + s * w * 0.7, ty - c * w * 0.7);
    g.lineTo(bx + s * w, by - c * w);
    g.closePath();
    g.fillStyle(color.luc, fade);
    g.fillPath();
    g.lineStyle(stroke.main, color.ink, fade);
    g.strokePath();
    g.lineStyle(3, color.lucHi, fade);
    g.lineBetween(bx - s * 3, by + c * 3, tx - s * 2, ty + c * 2);
    g.lineStyle(stroke.small, color.ink, fade);
    for (let d = 18; d < len + 22 - 12; d += 30) {
      const nx = bx + c * d;
      const ny = by + s * d;
      g.lineBetween(nx - s * w, ny + c * w, nx + s * w, ny - c * w);
    }
    for (let i = 0; i < 3; i++) {
      const la = ang + (i - 1) * 0.55;
      const lx = tx + Math.cos(la) * 12;
      const ly = ty + Math.sin(la) * 12;
      leafPath(g, lx, ly, 16, la);
      g.fillStyle(i === 1 ? color.lucHi : color.luc, fade);
      g.fillPath();
      g.lineStyle(stroke.small, color.ink, fade);
      g.strokePath();
    }

    if (!e.beat && age >= SWEEP_SHARE) {
      e.beat = true;
      this.shake(e);
      this.bambooLanding(e, now);
    }
  }

  private bambooLanding(e: Effect, now: number): void {
    const n = fxCount(16, this.reduced);
    for (let i = 0; i < n; i++) {
      const x = e.cx - e.r + Math.random() * 2 * e.r;
      const p = this.particles.spawn("leaf", x, GROUND_Y - 20 - Math.random() * 50, now, 700 + Math.random() * 200);
      if (!p) break;
      p.vx = 60 + Math.random() * 160;
      p.vy = -220 - Math.random() * 160;
      p.ay = 520;
      p.rot = Math.random() * 6.28;
      p.vr = (Math.random() - 0.5) * 12;
      p.size = 8 + Math.random() * 3;
      p.color = i % 3 === 0 ? color.lucLo : i % 2 ? color.lucHi : color.luc;
      p.edge = color.ink;
    }
    const ring = this.particles.spawn("ring", e.cx, GROUND_Y, now, 420);
    if (ring) {
      ring.size = e.r * 0.7;
      ring.grow = 1.45;
      ring.color = color.lucHi;
      ring.edge = color.ink;
    }
    this.dust(e.cx, e.r * 2, 5, now);
  }

  /** The ground cracks open under the rising wall. */
  private drawCrack(e: Effect, age: number): void {
    const g = this.back;
    const a = Math.max(0, 1 - age * age);
    const x0 = e.cx - e.r - 14;
    const x1 = e.cx + e.r + 14;
    g.lineStyle(stroke.main, color.ink, 0.8 * a);
    g.beginPath();
    g.moveTo(x0, GROUND_Y + 2);
    for (let i = 1; i <= 8; i++) g.lineTo(x0 + ((x1 - x0) * i) / 8, GROUND_Y + 2 + (i % 2 ? -4 : 5));
    g.strokePath();
  }

  /** Two forked bolts flickering down onto the centre of the area. */
  private drawLightning(e: Effect, age: number): void {
    const g = this.front;
    const flash =
      age < 0.26 ? 0 : age >= 0.32 && age < 0.5 ? BOLT_POINTS : age >= 0.56 && age < 0.64 ? 0 : -1;
    if (age < 0.3) {
      // the struck ground glows briefly
      ellipsePath(g, e.cx, GROUND_Y, e.r, e.r * 0.22);
      g.fillStyle(color.ngheHi, 0.35 * (1 - age / 0.3));
      g.fillPath();
    }
    if (flash < 0) return;
    const top = this.scene.cameras.main.worldView.y - 10;
    const bottom = GROUND_Y - 4;
    const spread = Math.min(30, e.r * 0.3);
    const xAt = (i: number): number => e.cx + (i === 0 || i === BOLT_POINTS - 1 ? 0 : e.seed[flash + i]! * spread);
    const yAt = (i: number): number => top + ((bottom - top) * i) / (BOLT_POINTS - 1);
    for (let s = 0; s < BOLT_STROKES.length; s++) {
      const [w, c] = BOLT_STROKES[s]!;
      g.lineStyle(w, c, 1);
      g.beginPath();
      g.moveTo(xAt(0), yAt(0));
      for (let i = 1; i < BOLT_POINTS; i++) g.lineTo(xAt(i), yAt(i));
      g.strokePath();
      // one fork off the middle
      const fx = xAt(4);
      const fy = yAt(4);
      g.beginPath();
      g.moveTo(fx, fy);
      g.lineTo(fx + spread * 1.4 * (e.seed[flash]! >= 0 ? 1 : -1), fy + (bottom - top) * 0.14);
      g.lineTo(fx + spread * 2.2 * (e.seed[flash]! >= 0 ? 1 : -1), fy + (bottom - top) * 0.22);
      g.strokePath();
    }
  }

  /** Sound waves rolling out from the war drum at the hero. */
  private drawWaves(e: Effect, age: number): void {
    const g = this.front;
    const y = GROUND_Y - 60;
    for (let i = 0; i < 3; i++) {
      const t = (age - i * 0.16) / 0.62;
      if (t <= 0 || t >= 1) continue;
      const rx = 40 + 220 * t;
      const a = 1 - t;
      ellipsePath(g, e.x, y, rx, rx * 0.5);
      g.lineStyle(7, color.ink, 0.35 * a);
      g.strokePath();
      g.lineStyle(stroke.main, i % 2 ? color.thep : color.son, 0.9 * a);
      g.strokePath();
    }
  }

  /**
   * Sharpened wooden stakes (cọc Bạch Đằng) rising out of the ground across the whole area,
   * left to right one after another, standing a moment, then sinking back as the effect fades.
   */
  private drawStakes(e: Effect, age: number): void {
    const g = this.front;
    const n = stakeCount(e.r, this.reduced);
    const fade = age < 0.75 ? 1 : Math.max(0, (1 - age) / 0.25);
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? e.cx : e.cx - e.r + (2 * e.r * i) / (n - 1);
      // each stake starts a little later than the one before it, all up by 45% of the effect
      const t = Math.min(1, Math.max(0, (age - (0.25 * i) / n) / 0.2));
      if (t <= 0) continue;
      const rise = 1 - (1 - t) * (1 - t);
      const h = (38 + 14 * ((i * 7) % 3)) * rise * fade;
      if (h < 1) continue;
      const w = 7;
      const lean = (i % 2 ? 1 : -1) * 3;
      const base = GROUND_Y + 2;
      g.beginPath();
      g.moveTo(x - w, base);
      g.lineTo(x - w + lean * 0.5, base - h + 10);
      g.lineTo(x + lean, base - h);
      g.lineTo(x + w + lean * 0.5, base - h + 10);
      g.lineTo(x + w, base);
      g.closePath();
      g.fillStyle(i % 3 === 0 ? color.goLo : color.go, fade);
      g.fillPath();
      g.lineStyle(stroke.main, color.ink, fade);
      g.strokePath();
      // the sharpened point, cut paler
      g.lineStyle(stroke.small, color.paperDot, fade);
      g.lineBetween(x - w * 0.4 + lean * 0.5, base - h + 9, x + lean, base - h + 2);
    }
  }

  /** A rice ball (cơm nắm) popping up over the hero. */
  private drawRiceBall(e: Effect, age: number): void {
    const g = this.front;
    const grow = Math.min(1, age / 0.2);
    const s = 26 * (grow < 1 ? 1.25 * grow - 0.25 * grow * grow : 1);
    const a = age < 0.7 ? 1 : Math.max(0, (1 - age) / 0.3);
    const x = e.x;
    const y = GROUND_Y - 190 - 26 * Math.min(1, age / 0.5);
    // a soft, rounded triangle (polar: three gentle lobes, one pointing up)
    g.beginPath();
    for (let i = 0; i <= 30; i++) {
      const th = (i / 30) * Math.PI * 2 - Math.PI / 2;
      const rr = s * (0.86 + 0.16 * Math.cos(3 * (th + Math.PI / 2)));
      if (i === 0) g.moveTo(x + Math.cos(th) * rr, y + Math.sin(th) * rr);
      else g.lineTo(x + Math.cos(th) * rr, y + Math.sin(th) * rr);
    }
    g.closePath();
    g.fillStyle(color.paper, a);
    g.fillPath();
    g.lineStyle(stroke.main, color.ink, a);
    g.strokePath();
    // seaweed band wrapped round the bottom
    g.fillStyle(color.ink, a);
    g.fillRoundedRect(x - s * 0.38, y + s * 0.2, s * 0.76, s * 0.62, 3);
    // a few grains drawn on the rice
    g.fillStyle(color.paperDot, a);
    g.fillCircle(x - s * 0.3, y - s * 0.2, 2);
    g.fillCircle(x + s * 0.25, y - s * 0.05, 2);
    g.fillCircle(x, y - s * 0.5, 2);
  }
}

/** Bolt strokes, outside in: ink, yellow, paper core. */
const BOLT_STROKES: ReadonlyArray<readonly [number, number]> = [
  [13, color.ink],
  [8, color.ngheHi],
  [3, color.paper],
];

/**
 * Rice grains flying from the hero to the unit energy bar (com_nam). Lives in the HUD scene,
 * which draws over the battle; a fixed set of grains, reused.
 */
export class RiceFlight {
  private static readonly N = 10;
  private readonly g: Phaser.GameObjects.Graphics;
  /** Per grain: start x, y, end x, y, born, duration. */
  private readonly data = new Float32Array(RiceFlight.N * 6);
  private count = 0;
  private landAt = -1;
  private readonly pt: ArcPoint = { x: 0, y: 0, angle: 0 };
  private bar = { x: 0, y: 0 };

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  launch(fromX: number, fromY: number, toX: number, toY: number, now: number, reduced: boolean): void {
    const n = Math.min(RiceFlight.N, fxCount(RiceFlight.N, reduced));
    this.count = n;
    this.bar = { x: toX, y: toY };
    for (let i = 0; i < n; i++) {
      const o = i * 6;
      this.data[o] = fromX + (Math.random() - 0.5) * 30;
      this.data[o + 1] = fromY + (Math.random() - 0.5) * 20;
      this.data[o + 2] = toX + (Math.random() - 0.5) * 60;
      this.data[o + 3] = toY;
      this.data[o + 4] = now + 150 + i * 40;
      this.data[o + 5] = 480 + Math.random() * 120;
    }
    this.landAt = now + 150 + (n - 1) * 40 + 600;
  }

  update(now: number): void {
    const g = this.g;
    g.clear();
    if (this.count === 0) return;
    let alive = false;
    for (let i = 0; i < this.count; i++) {
      const o = i * 6;
      const born = this.data[o + 4]!;
      const dur = this.data[o + 5]!;
      if (now < born) {
        alive = true;
        continue;
      }
      const t = (now - born) / dur;
      if (t >= 1) continue;
      alive = true;
      const x0 = this.data[o]!;
      const y0 = this.data[o + 1]!;
      const x1 = this.data[o + 2]!;
      const y1 = this.data[o + 3]!;
      arcPoint(x0, y0, x1, y1, 90, t * t, this.pt);
      g.fillStyle(color.paper, 1);
      g.fillCircle(this.pt.x, this.pt.y, 4);
      g.lineStyle(stroke.small, color.ink, 1);
      g.strokeCircle(this.pt.x, this.pt.y, 4);
    }
    // the bar glows briefly as the grains arrive
    const since = now - (this.landAt - 300);
    if (since > 0 && since < 400) {
      const a = 1 - since / 400;
      ellipsePath(g, this.bar.x, this.bar.y, 60 + since * 0.1, 14);
      g.lineStyle(stroke.main, color.ngheHi, a);
      g.strokePath();
      alive = true;
    }
    if (!alive) this.count = 0;
  }

  destroy(): void {
    this.g.destroy();
  }
}
