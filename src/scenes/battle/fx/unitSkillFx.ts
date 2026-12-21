import { TOKENS } from "../../../art/tokens";
import type { UnitSkillKind } from "../../../core/battle/state";
import { GROUND_Y } from "../layout";
import type { Particles } from "./impact";
import { fxCount } from "./pool";
import { arcApex, type Projectiles } from "./projectiles";
import type { FxView } from "./skillFx";

const { color } = TOKENS;

/** How each announced level skill shows (unit-roles design §4). */
export type UnitSkillFxKind = "reflectSparks" | "pierceLine" | "tripleArrows" | "healBurst" | "knockback" | "stunStars" | "cleaveArc" | "sweatDrops";

export const UNIT_SKILL_FX: Record<UnitSkillKind, UnitSkillFxKind> = {
  reflect: "reflectSparks",
  pierce: "pierceLine",
  volley: "tripleArrows",
  surge: "healBurst",
  knockback: "knockback",
  stun: "stunStars",
  cleave: "cleaveArc",
  rout: "sweatDrops",
};

/** Stun stars circle the head this often (one star per beat), for the stun's length. */
export const STUN_BEAT_MS = 220;

/**
 * Most foes one stun event crowns with stars: a hero skill can stun a whole crowd, and the
 * stars share the particle pool with every other effect.
 */
export const STUN_STAR_FOES = 4;

/** The foes of a stun event that get stars: the first STUN_STAR_FOES of its targets. */
export function stunStarTargets(targets: readonly number[]): readonly number[] {
  return targets.slice(0, STUN_STAR_FOES);
}

/** The stars a stun of `ms` shows: one per STUN_BEAT_MS, at least one; reduced motion keeps a third. */
export function stunStarCount(ms: number, reduced: boolean): number {
  return fxCount(Math.max(1, Math.round(ms / STUN_BEAT_MS)), reduced);
}

interface SkillEvent {
  skill: UnitSkillKind;
  id: number;
  targets: readonly number[];
}

/**
 * The battle effects of the level skills, on the shared particle and projectile pools (so
 * they degrade under a crowd like every other effect) and cut to a third under reduced
 * motion. Visual only: core has already applied the skill.
 */
export class UnitSkillFx {
  constructor(
    private readonly particles: Particles,
    private readonly projectiles: Projectiles,
    private readonly reduced: boolean,
  ) {}

  /**
   * `stunOf(id)`: how long the stun just dealt to that target lasts (the stars circle that
   * long). A hero skill's stun may come from no unit on the field (the hero is down), so the
   * stars need only their targets.
   */
  play(
    e: SkillEvent,
    side: "player" | "enemy",
    view: (id: number) => (FxView & { dir: 1 | -1 }) | undefined,
    now: number,
    stunOf: (id: number) => number | undefined = () => undefined,
  ): void {
    // a rout needs no source either: its drops follow each fleeing foe (SkillFx drawStatus)
    if (UNIT_SKILL_FX[e.skill] === "sweatDrops") return;
    if (UNIT_SKILL_FX[e.skill] === "stunStars") {
      for (const id of stunStarTargets(e.targets)) {
        const v = view(id);
        if (v) this.stun(v, now, stunOf(id) ?? 1000);
      }
      return;
    }
    const src = view(e.id);
    if (!src) return;
    const targets = e.targets.map(view).filter((v): v is FxView & { dir: 1 | -1 } => v !== undefined);
    switch (UNIT_SKILL_FX[e.skill]) {
      case "reflectSparks":
        this.reflect(src, targets[0], now);
        return;
      case "pierceLine":
        this.pierce(src, targets, now);
        return;
      case "tripleArrows":
        this.arrows(src, targets, side, now);
        return;
      case "healBurst":
        if (targets[0]) this.heal(targets[0], now);
        return;
      case "knockback":
        if (targets[0]) this.knock(targets[0], src.dir, now);
        return;
      case "stunStars":
      case "sweatDrops":
        return; // played above, without a source
      case "cleaveArc":
        this.cleave(src, side, now);
        return;
    }
  }

  /** Gold sparks off the shield's face, flying back at the attacker. */
  private reflect(src: FxView & { dir: 1 | -1 }, attacker: FxView | undefined, now: number): void {
    const x = src.x + src.dir * 18;
    const y = GROUND_Y - src.heightPx * 0.55;
    const star = this.particles.spawn("star", x, y, now, 160);
    if (star) {
      star.size = 16;
      star.color = color.nghe;
    }
    const toward = attacker ? Math.sign(attacker.x - src.x) || src.dir : src.dir;
    const n = fxCount(4, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("streak", x, y, now, 170);
      if (!p) return;
      const ang = (Math.random() - 0.5) * 1.2;
      p.vx = Math.cos(ang) * 260 * toward;
      p.vy = Math.sin(ang) * 200 - 40;
      p.size = 12;
      p.color = color.ngheHi;
      p.edge = color.ink;
    }
  }

  /** An ink-and-gold thrust line from the spear through every foe it passed. */
  private pierce(src: FxView & { dir: 1 | -1 }, hit: FxView[], now: number): void {
    if (hit.length === 0) return;
    const far = hit.reduce((a, b) => (Math.abs(b.x - src.x) > Math.abs(a.x - src.x) ? b : a));
    const y = GROUND_Y - src.heightPx * 0.5;
    const len = Math.abs(far.x - src.x) + 20;
    const p = this.particles.spawn("streak", far.x + src.dir * 20, y, now, 200);
    if (p) {
      // a streak draws backwards along its velocity: a crawl keeps it in place
      p.vx = src.dir * 0.01;
      p.size = len;
      p.color = color.ngheHi;
      p.edge = color.ink;
    }
    for (const v of hit) {
      const s = this.particles.spawn("star", v.x, GROUND_Y - v.heightPx * 0.5, now, 140);
      if (!s) return;
      s.size = 10;
      s.color = color.ngheHi;
    }
  }

  /** The volley: one arrow per extra target (the regular shot already flies to the nearest). */
  private arrows(src: FxView & { dir: 1 | -1 }, hit: FxView[], side: "player" | "enemy", now: number): void {
    const x0 = src.x + src.dir * 16;
    const y0 = GROUND_Y - src.heightPx * 0.62;
    const extra = hit.slice(1);
    extra.forEach((v, i) => {
      const x1 = v.x - src.dir * 8;
      const y1 = GROUND_Y - v.heightPx * (0.45 + 0.08 * i);
      this.projectiles.fire("arrow", x0, y0 - 6 * (i + 1), x1, y1, arcApex(x1 - x0) * (1.1 + 0.15 * i), now + 40 * (i + 1), 320, side);
    });
    // a fan of feathers at the bow marks the special shot
    const n = fxCount(3, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("streak", x0, y0, now, 140);
      if (!p) return;
      p.vx = src.dir * 220;
      p.vy = -120 + i * 120;
      p.size = 10;
      p.color = color.paper;
      p.edge = color.ink;
    }
  }

  /** A green ring and rising leaves on the ally a doubled heal reached. */
  private heal(v: FxView, now: number): void {
    const ring = this.particles.spawn("ring", v.x, GROUND_Y - 4, now, 420);
    if (ring) {
      ring.size = 26;
      ring.grow = 2;
      ring.color = color.lucHi;
      ring.edge = color.ink;
    }
    const n = fxCount(6, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("leaf", v.x + (Math.random() - 0.5) * 40, GROUND_Y - v.heightPx * (0.3 + Math.random() * 0.5), now + i * 40, 520);
      if (!p) return;
      p.vy = -70 - Math.random() * 40;
      p.vx = (Math.random() - 0.5) * 30;
      p.vr = (Math.random() - 0.5) * 4;
      p.rot = Math.random() * Math.PI;
      p.size = 7;
      p.color = i % 2 ? color.lucHi : color.luc;
      p.edge = color.ink;
    }
  }

  /** Dust at the feet and speed lines the way the foe was shoved. */
  private knock(v: FxView, dir: number, now: number): void {
    const n = fxCount(4, this.reduced);
    for (let i = 0; i < n; i++) {
      const p = this.particles.spawn("puff", v.x + (Math.random() - 0.5) * 30, GROUND_Y - 6, now, 420);
      if (!p) break;
      p.vx = dir * (40 + Math.random() * 60);
      p.vy = -20 - Math.random() * 20;
      p.size = 8;
      p.grow = 2;
      p.color = color.paperDot;
    }
    const m = fxCount(3, this.reduced);
    for (let i = 0; i < m; i++) {
      const p = this.particles.spawn("streak", v.x - dir * 24, GROUND_Y - v.heightPx * (0.3 + 0.2 * i), now, 200);
      if (!p) return;
      p.vx = dir * 300;
      p.size = 22;
      p.color = color.paper;
      p.edge = color.ink;
    }
  }

  /** Gold stars circling the head for the length of the stun (one per beat). */
  private stun(v: FxView, now: number, ms = 1000): void {
    const n = stunStarCount(ms, this.reduced);
    const head = GROUND_Y - v.heightPx - 10;
    for (let i = 0; i < n; i++) {
      const ang = i * 2.1;
      const p = this.particles.spawn("star", v.x + Math.cos(ang) * 22, head + Math.sin(ang) * 6, now + (i * ms) / n, Math.max(200, ms / n + 80));
      if (!p) return;
      p.size = 9;
      p.vx = -Math.sin(ang) * 60;
      p.vy = Math.cos(ang) * 16;
      p.vr = 6;
      p.color = color.ngheHi;
    }
  }

  /** A wide sweep for a blow that hits several foes. */
  private cleave(src: FxView & { dir: 1 | -1 }, side: "player" | "enemy", now: number): void {
    const p = this.particles.spawn("crescent", src.x + src.dir * src.heightPx * 0.3, GROUND_Y - src.heightPx * 0.45, now, 240);
    if (!p) return;
    p.size = src.heightPx * 0.55;
    p.dir = src.dir;
    p.color = side === "player" ? color.ngheHi : color.dichHi;
  }
}
