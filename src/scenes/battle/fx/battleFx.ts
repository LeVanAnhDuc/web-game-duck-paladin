import type Phaser from "phaser";
import type { BattleEvent, BattleState, Combatant } from "../../../core/battle/state";
import { UnitSkillFx } from "./unitSkillFx";
import type { ContentIndex, SkillDef } from "../../../core/types";
import { GROUND_Y, PX_PER_UNIT, worldX } from "../layout";
import type { AttackStyle } from "../rig/poses";
import { Impacts, Particles } from "./impact";
import { Projectiles, arcApex, flightMs, projectileKind, type Projectile } from "./projectiles";
import { SkillFx, skillArea, type FxContext, type FxView } from "./skillFx";

/** Ids that read as heavy beyond their size: the elephant and the war golem. */
const HEAVY_IDS: ReadonlySet<string> = new Set(["voi_chin_nga", "an_thuchien"]);

/** Heavy units (bosses, big beasts, anything size ≥ 1.6) kick up dust when hit. */
/** The number floated over the player base when a skill heals it (core `baseHealed`). */
export const baseHealLabel = (amount: number): string => `+${Math.round(amount)}`;

export function isHeavy(u: Pick<Combatant, "unitId" | "stats">, content: Pick<ContentIndex, "units">): boolean {
  return content.units[u.unitId]?.boss === true || u.stats.size >= 1.6 || HEAVY_IDS.has(u.unitId);
}

/** What the combat effects read of a unit's view. */
export interface CombatView extends FxView {
  readonly dir: 1 | -1;
  readonly style: AttackStyle;
  playHit(now: number): void;
}

/** Effect depths: ground marks just above the bases, everything else over the units and veil. */
const DEPTH = { back: GROUND_Y - 20, front: GROUND_Y + 50, projectiles: GROUND_Y + 51, particles: GROUND_Y + 52 };

/**
 * Every battle effect the units and skills cause, on top of state core has already resolved:
 * arrows and orbs on a ranged strike (the victim's hit shows when the shot lands), ink slash
 * arcs, sparks at the contact point, dust under heavy units, and each skill's own effect.
 * Visual only — nothing here reaches core.
 */
export class BattleFx {
  readonly particles: Particles;
  readonly impacts: Impacts;
  readonly projectiles: Projectiles;
  readonly skills: SkillFx;
  /** Victims whose hit waits for a shot in flight this frame / already sparked this frame. */
  private readonly deferred = new Set<number>();
  private readonly sparked = new Set<number>();

  constructor(
    scene: Phaser.Scene,
    private readonly content: ContentIndex,
    reduced: boolean,
    private readonly viewOf: (id: number) => CombatView | undefined,
  ) {
    this.particles = new Particles(scene, DEPTH.particles);
    this.impacts = new Impacts(this.particles, reduced);
    this.projectiles = new Projectiles(scene, DEPTH.projectiles, (p, now) => this.land(p, now));
    this.skills = new SkillFx(scene, this.particles, this.projectiles, reduced, DEPTH);
    this.unitSkills = new UnitSkillFx(this.particles, this.projectiles, reduced);
  }

  readonly unitSkills: UnitSkillFx;

  /** Start of a frame's unit sync: forget last frame's bookkeeping. */
  beginFrame(): void {
    this.deferred.clear();
    this.sparked.clear();
  }

  /**
   * `u` struck this frame. `target` is what it hit (layout.strikeTarget), `victimHurt` whether
   * that unit lost hp this frame (then its hit is held back until the shot lands).
   */
  strike(u: Combatant, target: Combatant | "base" | null, victimHurt: boolean, s: BattleState, now: number): void {
    if (u.ability?.kind === "heal") return;
    const view = this.viewOf(u.id);
    if (!view) return;
    const dir = view.dir;
    const tView = target !== null && target !== "base" ? this.viewOf(target.id) : undefined;
    let tx: number;
    let ty: number;
    if (target === "base") {
      const base = u.side === "player" ? s.bases.enemy : s.bases.player;
      tx = worldX(base.x) - dir * 40;
      ty = GROUND_Y - 90;
    } else if (target) {
      const h = tView?.heightPx ?? 110;
      tx = (tView?.x ?? worldX(target.x)) - dir * Math.min(16, h * 0.12);
      ty = GROUND_Y - h * 0.5;
    } else {
      tx = view.x + dir * u.stats.range * PX_PER_UNIT;
      ty = GROUND_Y - 8;
    }

    const kind = projectileKind(u.unitId, u.unitClass);
    if (kind) {
      const x0 = view.x + dir * 16;
      const y0 = GROUND_Y - view.heightPx * 0.62;
      const victim = target !== null && target !== "base" && victimHurt ? target.id : -1;
      const p = this.projectiles.fire(kind, x0, y0, tx, ty, arcApex(tx - x0), now, flightMs(u.stats.atkIntervalMs), u.side, victim);
      if (p && victim >= 0) {
        p.heavy = target !== null && target !== "base" && isHeavy(target, this.content);
        this.deferred.add(victim);
      }
      return;
    }

    if (view.style === "slash") {
      const r = view.heightPx * 0.36;
      this.impacts.slash(view.x + dir * view.heightPx * 0.2, GROUND_Y - view.heightPx * 0.5, dir, r, u.side, now);
    }
    if (target === null) return;
    this.impacts.spark(tx, ty, dir, now);
    if (target !== "base") {
      this.sparked.add(target.id);
      if (isHeavy(target, this.content)) this.impacts.dust(tView?.x ?? worldX(target.x), GROUND_Y, now);
    }
  }

  /** Whether `id`'s hit this frame waits for a shot in flight. */
  isDeferred(id: number): boolean {
    return this.deferred.has(id);
  }

  /** `u` lost hp this frame from something with no effect of its own yet (a skill, a splash). */
  hurt(u: Combatant, now: number): void {
    if (this.sparked.has(u.id)) return;
    this.sparked.add(u.id);
    const v = this.viewOf(u.id);
    if (!v) return;
    // the blow comes from the front
    this.impacts.spark(v.x + v.dir * 8, GROUND_Y - v.heightPx * 0.5, -v.dir, now);
    if (isHeavy(u, this.content)) this.impacts.dust(v.x, GROUND_Y, now);
  }

  /** A level skill fired (core `unitSkill` event): its own effect (unit-roles design §4). */
  unitSkill(e: Extract<BattleEvent, { type: "unitSkill" }>, s: BattleState, now: number): void {
    const owner = s.units.find((u) => u.id === e.id);
    const side = owner?.side ?? (this.viewOf(e.id)?.dir === -1 ? "enemy" : "player");
    const stunned = e.skill === "stun" ? s.units.find((u) => u.id === e.targets[0])?.stunMs : undefined;
    this.unitSkills.play(e, side, (id) => this.viewOf(id), now, stunned ?? 1000);
  }

  skillCast(def: SkillDef, heroCoreX: number, now: number, ctx: FxContext): void {
    const area = skillArea(def, heroCoreX);
    const worldArea = area ? { centre: worldX(area.centre), radius: area.radius * PX_PER_UNIT } : null;
    this.skills.cast(def, worldX(heroCoreX), worldArea, now, ctx);
  }

  update(now: number, ctx: FxContext): void {
    this.skills.update(now, ctx);
    this.projectiles.update(now);
    this.particles.update(now);
  }

  destroy(): void {
    this.skills.destroy();
    this.projectiles.destroy();
    this.particles.destroy();
  }

  private land(p: Projectile, now: number): void {
    if (p.rain) {
      this.impacts.dust(p.x1, GROUND_Y, now, 1, 6);
      return;
    }
    if (p.kind === "orb") this.impacts.smoke(p.x1, p.y1, now);
    else this.impacts.spark(p.x1, p.y1, p.dir, now);
    if (p.victim < 0) return;
    this.viewOf(p.victim)?.playHit(now);
    if (p.heavy) this.impacts.dust(p.x1, GROUND_Y, now);
  }
}
