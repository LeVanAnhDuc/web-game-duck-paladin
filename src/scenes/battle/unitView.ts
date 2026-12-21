import Phaser from "phaser";
import { trimmedFrame, unitTextureKey } from "../../art/loadArt";
import { RIG_MANIFEST, artFacing } from "../../art/manifest";
import { TOKENS } from "../../art/tokens";
import type { Combatant } from "../../core/battle/state";
import type { ContentIndex } from "../../core/types";
import { prefersReducedMotion } from "../../platform/device";
import { FLASH_MS, FLASH_WHITE } from "./fx";
import { facesHome, statusWash } from "./fx/skillFx";
import { GROUND_Y, fitScale, laneOffset, unitFit, worldX } from "./layout";
import { skeletonFor } from "./rig/config";
import { approach, attackBlend, restartsRecoil, trackMoving, type MoveMemory } from "./rig/frame";
import { DIE_MS, HIT_MS, attackStyleFor, attackT, type AttackStyle } from "./rig/poses";
import { RigView, rigTexturesReady, type RigFrame } from "./rig/RigView";
import { rigScale } from "./rig/skeleton";

const { color, stroke } = TOKENS;

const BREATH_MS = 1200;
const STRIDE_PX = 22; // distance per half step of the walk bob
const BOB_PX = 5;
const LUNGE_PX = 16;
const HP_W = 52;
const HP_H = 7;
/** A guard raises or lowers its shield over about this long. */
const BLOCK_MS = 70;
/** Drawn x follows core x with this time constant: core steps at 60 Hz, frames do not. */
const FOLLOW_MS = 45;
/** Farther than this (a respawn, a knock-back) the drawn x jumps instead of gliding. */
const SNAP_PX = 80;
/** Walking fades in and out over about this long. */
const WALK_FADE_MS = 90;

/**
 * One combatant on screen: a container at the unit's feet holding its shadow, the hero's
 * focus ring, the art — a skeletal rig when the id has a part sheet, otherwise the full-body
 * image moved procedurally ("rig-lite": breathing, walk bob, lunge, fall) — and a small hp
 * bar that shows only once the unit is hurt. Every time-based effect reads the one `now`
 * the scene passes in.
 */
export class UnitView {
  readonly root: Phaser.GameObjects.Container;
  private readonly rig: Phaser.GameObjects.Container;
  private readonly body?: Phaser.GameObjects.Image;
  private readonly hpBar: Phaser.GameObjects.Graphics;
  /** Facing: 1 player (right), -1 enemy. */
  readonly dir: 1 | -1;
  /** On-screen body height, px (effects aim at fractions of it). */
  readonly heightPx: number;
  /** How the unit strikes (slash draws an ink arc). */
  readonly style: AttackStyle;
  private readonly phase: number;
  private walkPhase = 0;
  private walkAmount = 0;
  private lunge = { x: 0 };
  private flashTimer?: Phaser.Time.TimerEvent;
  private dying = false;
  private lastHpRatio = 1;
  /** Core x (target) and drawn x, world px. */
  private targetX: number;
  private drawnX: number;
  private lastNow = -1;
  /** Skeletal rig (a part sheet exists for this id); otherwise `body` is moved as one image. */
  private skeletal?: RigView;
  private readonly frame: RigFrame = {
    walkPhase: 0,
    walk: 0,
    breath: 0,
    attack: null,
    attackW: 0,
    hit: null,
    die: null,
    wheelAngle: 0,
  };
  private atkIntervalMs = 1000;
  private atkTimerMs = 0;
  private moving = false;
  /** Core moved the unit since the last animate(); see trackMoving. */
  private coreMoved = false;
  private readonly moveMemory: MoveMemory = { lastMovedAt: -1 };
  private engaged = false;
  /** Scene times (ms) of the last strike, recoil, flash and the attack clip's first frame; -1 = none. */
  private strikeAt = -1;
  private recoilAt = -1;
  private flashAt = -1;
  private attackShownAt = -1;
  private flashing = false;
  /** A guard's rattan shield, raised in front while core says it blocks (unit-roles §1). */
  private readonly guard?: Phaser.GameObjects.Graphics;
  private blocking = false;
  /** 0 shield down .. 1 shield up, eased so the raise reads as a motion. */
  private blockAmount = 0;
  /** The status wash core's slow / weaken puts on the art (skillFx statusWash), or null. */
  private wash: number | null = null;
  /** The wash the rig-lite body currently shows; the hit flash's white overrides it. */
  private washed: number | null = null;
  private liteFlashing = false;
  /** Core says the unit is routed (skillFx facesHome): it turns its back and faces its own base. */
  private turned = false;

  constructor(
    private readonly scene: Phaser.Scene,
    c: Combatant,
    content: ContentIndex,
  ) {
    this.dir = c.side === "player" ? 1 : -1;
    this.phase = (c.id * 397) % BREATH_MS;
    const lane = laneOffset(c.id);
    this.targetX = worldX(c.x);
    this.drawnX = this.targetX;
    this.root = scene.add.container(this.drawnX, GROUND_Y + lane);
    this.root.setDepth(GROUND_Y + lane + (c.isHero ? 0.5 : 0));
    this.rig = scene.add.container(0, 0);

    const shadowW = c.stationary ? 120 : c.unitClass === "cavalry" ? 120 : 70;
    const shadow = scene.add.ellipse(0, 0, shadowW, 16, color.ink, 0.2);
    this.root.add(shadow);

    if (c.isHero) {
      const ring = scene.add.ellipse(0, 0, 96, 24);
      ring.setStrokeStyle(stroke.main, color.ngheHi, 1);
      this.root.add(ring);
    }

    const skel = RIG_MANIFEST[c.unitId] && rigTexturesReady(scene, c.unitId) ? skeletonFor(c.unitId) : undefined;
    if (c.stationary) {
      this.heightPx = 110;
      this.style = "ram";
      const wall = drawWall(scene);
      this.rig.add(wall);
      // the wall bursts up out of the ground (doi_non); under reduced motion it is simply there
      if (!prefersReducedMotion()) {
        wall.setScale(1.1, 0.05);
        scene.tweens.add({ targets: wall, scaleX: 1, scaleY: 1, duration: 260, ease: "Back.easeOut" });
      }
    } else if (skel) {
      // sized like the full-body art it replaces (unitFit), see rigScale
      const key = unitTextureKey(c.unitId);
      const art = scene.textures.getFrame(key, trimmedFrame(scene, key));
      const scale = rigScale(skel, unitFit(c, content), art?.width ?? 0, art?.height ?? 0);
      const def = content.units[c.unitId];
      const style = attackStyleFor(c.unitId, c.unitClass, (c.ability ?? def?.ability)?.kind, skel.template);
      const view = new RigView(scene, c.unitId, skel, scale, style);
      this.style = style;
      this.heightPx = skel.height * view.scale;
      // parts are drawn facing right: enemies mirror the whole rig
      view.container.scaleX *= this.dir;
      this.skeletal = view;
      this.atkIntervalMs = c.stats.atkIntervalMs;
      this.rig.add(view.container);
    } else {
      const key = unitTextureKey(c.unitId);
      const frame = trimmedFrame(scene, key);
      const img = scene.add.image(0, 0, key, frame).setOrigin(0.5, 1);
      const scale = fitScale(unitFit(c, content), img.width, img.height);
      img.setScale(scale);
      img.setFlipX(artFacing(c.unitId) !== (this.dir === 1 ? "right" : "left"));
      this.body = img;
      this.heightPx = img.displayHeight;
      this.style = attackStyleFor(c.unitId, c.unitClass, (c.ability ?? content.units[c.unitId]?.ability)?.kind, "humanoid");
      this.rig.add(img);
    }
    this.root.add(this.rig);
    if (c.role === "guard") {
      this.guard = drawGuardShield(scene, this.heightPx * 0.24);
      this.guard.setVisible(false);
      this.root.add(this.guard);
    }

    this.hpBar = scene.add.graphics();
    this.hpBar.setVisible(false);
    this.root.add(this.hpBar);
  }

  /**
   * Core state of this frame: position, whether it walked (dx since last frame) and whether
   * it has something in reach to strike (layout.engagedNow), plus the hp bar.
   */
  syncFrom(c: Combatant, dx = 0, engaged = false): void {
    if (this.dying) return;
    this.targetX = worldX(c.x);
    if (Math.abs(worldX(dx)) > 0.01) this.coreMoved = true;
    this.turned = facesHome(c);
    // a routed unit is fleeing: no wind-up or strike pose while its attack timer is frozen
    this.engaged = engaged && !this.turned;
    this.blocking = c.blocking;
    this.atkTimerMs = c.atkTimerMs;
    this.wash = statusWash(c);
    const ratio = c.maxHp > 0 ? Math.max(0, c.hp / c.maxHp) : 0;
    if (ratio !== this.lastHpRatio) {
      this.lastHpRatio = ratio;
      this.drawHp(ratio, c.side);
    }
  }

  /** Drawn x, world px (where the unit is on screen, not core's x). */
  get x(): number {
    return this.drawnX;
  }

  /** Per-frame motion at scene time `now` (ms): glide to the core x, then pose the art. */
  animate(now: number): void {
    if (this.dying) return;
    const dt = this.lastNow < 0 ? 0 : Math.min(100, now - this.lastNow);
    this.lastNow = now;
    const prevX = this.drawnX;
    // core moves units in 60 Hz steps that beat against the display rate: glide, do not jump
    this.drawnX =
      Math.abs(this.targetX - this.drawnX) > SNAP_PX ? this.targetX : approach(this.drawnX, this.targetX, dt, FOLLOW_MS);
    this.root.x = this.drawnX;
    const step = Math.abs(this.drawnX - prevX);
    // core steps at 60 Hz: on a faster display some frames see no step, so hold the walk briefly
    this.moving = trackMoving(this.moveMemory, this.coreMoved, now);
    this.coreMoved = false;
    this.walkAmount = approach(this.walkAmount, this.moving ? 1 : 0, dt, WALK_FADE_MS);
    if (this.guard) this.poseGuard(dt);

    const rig = this.skeletal;
    if (rig) rig.statusWash(this.wash);
    else this.washLite();
    if (!rig) {
      this.walkPhase += (step * Math.PI) / STRIDE_PX;
      this.animateLite(now);
      this.faceTurn();
      return;
    }
    const f = this.frame;
    // the cycle advances with the ground actually covered, so the feet do not slide
    f.walkPhase += step / Math.max(1, rig.stridePx);
    if (rig.wheelRadiusPx > 0) f.wheelAngle += step / rig.wheelRadiusPx;
    f.breath = (now + this.phase) / BREATH_MS;
    f.walk = this.walkAmount;
    f.attack = attackT(
      this.strikeAt < 0 ? null : now - this.strikeAt,
      this.atkTimerMs,
      this.atkIntervalMs,
      rig.style,
      !this.moving && this.engaged,
    );
    if (f.attack === null) this.attackShownAt = -1;
    else if (this.attackShownAt < 0) this.attackShownAt = now;
    f.attackW = f.attack === null ? 0 : attackBlend(f.attack, now - this.attackShownAt);
    const sinceRecoil = this.recoilAt < 0 ? -1 : (now - this.recoilAt) / HIT_MS;
    f.hit = sinceRecoil >= 0 && sinceRecoil < 1 ? sinceRecoil : null;
    f.die = null;
    const white = this.flashAt >= 0 && now - this.flashAt < FLASH_MS;
    if (white !== this.flashing) {
      this.flashing = white;
      rig.flash(white);
    }
    rig.render(f);
    this.faceTurn();
  }

  /** A routed unit faces its own base: the rig mirrors (a pose, so reduced motion keeps it). */
  private faceTurn(): void {
    this.rig.scaleX = Math.abs(this.rig.scaleX) * (this.turned ? -1 : 1);
  }

  /**
   * Shield up: the rattan shield swings from the hip to the front of the chest and the body
   * braces back behind it. Reduced motion snaps between the two poses.
   */
  private poseGuard(dt: number): void {
    const g = this.guard!;
    const target = this.blocking ? 1 : 0;
    this.blockAmount = prefersReducedMotion() ? target : approach(this.blockAmount, target, dt, BLOCK_MS);
    const k = this.blockAmount;
    g.setVisible(k > 0.02);
    g.x = this.dir * this.heightPx * (0.12 + 0.16 * k);
    g.y = -this.heightPx * (0.3 + 0.22 * k);
    g.setScale(0.75 + 0.25 * k);
    g.setAlpha(Math.min(1, k * 1.5));
    if (this.skeletal) {
      // brace: lean back into the shield and sink a little
      this.rig.angle = -4 * k * this.dir;
      this.rig.scaleY = 1 - 0.04 * k;
    }
  }

  /** Rig-lite: the full-body image takes or drops the status wash, unless the hit flash is on. */
  private washLite(): void {
    if (!this.body || this.liteFlashing || this.washed === this.wash) return;
    this.washed = this.wash;
    this.restLiteTint();
  }

  private restLiteTint(): void {
    if (!this.body) return;
    this.body.clearTint();
    if (this.washed !== null) this.body.setTint(this.washed);
  }

  /** Rig-lite: the whole image breathes, bobs while walking and lunges. */
  private animateLite(now: number): void {
    const breath = Math.sin(((now + this.phase) / BREATH_MS) * Math.PI * 2);
    const bob = Math.abs(Math.sin(this.walkPhase)) * BOB_PX * this.walkAmount;
    const idle = 1 - this.walkAmount;
    this.rig.setScale(1 - 0.012 * breath * idle, 1 + 0.025 * breath * idle);
    this.rig.y = -bob;
    this.rig.x = this.lunge.x * this.dir;
    this.rig.angle = Math.sin(this.walkPhase) * 2.5 * this.walkAmount * this.dir - 4 * this.blockAmount * this.dir;
  }

  /** Core struck (or healed) this frame, at scene time `now`. */
  playAttack(now: number): void {
    if (this.dying) return;
    if (this.skeletal) {
      // the clip is pinned to this moment: the blow frame lands now
      this.strikeAt = now;
      return;
    }
    this.scene.tweens.killTweensOf(this.lunge);
    this.lunge.x = 0;
    this.scene.tweens.add({
      targets: this.lunge,
      x: LUNGE_PX,
      duration: 90,
      ease: "Quad.easeOut",
      yoyo: true,
      hold: 20,
    });
  }

  /** The unit lost hp this frame, at scene time `now`. */
  playHit(now: number): void {
    if (this.dying) return;
    if (this.skeletal) {
      // every hit flashes; the recoil restarts at most every RECOIL_GAP_MS (focus fire)
      this.flashAt = now;
      // reduced motion keeps the flash (it marks the hit) but drops the recoil jolt
      if (!prefersReducedMotion() && restartsRecoil(this.recoilAt, now)) this.recoilAt = now;
      return;
    }
    if (!this.body) return;
    this.body.setTint(FLASH_WHITE).setTintMode(Phaser.TintModes.FILL);
    this.liteFlashing = true;
    this.flashTimer?.remove();
    this.flashTimer = this.scene.time.delayedCall(FLASH_MS, () => {
      this.liteFlashing = false;
      this.washed = this.wash;
      this.restLiteTint();
    });
  }

  /** Falls backwards and fades, then destroys itself and calls onDone. */
  playDeath(onDone?: () => void): void {
    if (this.dying) return;
    this.dying = true;
    this.flashTimer?.remove();
    this.body?.clearTint();
    this.hpBar.setVisible(false);
    this.scene.tweens.killTweensOf(this.lunge);
    const rig = this.skeletal;
    // a routed unit faces home, so its fall is mirrored: it still falls backwards from where it looks
    const fall = this.turned ? -this.dir : this.dir;
    // reduced motion: no fall, the unit only fades out (same timing, so nothing waits longer)
    const reduced = prefersReducedMotion();
    rig?.flash(false);
    if (reduced) {
      // nothing to set up: the fade below ends the unit where it stood
    } else if (rig) {
      // the views map has already dropped this unit, so the death clip drives itself; it
      // starts from the pose the unit was in
      rig.beginDeath();
      const f = this.frame;
      f.attack = null;
      f.hit = null;
      f.die = 0;
      this.scene.tweens.add({
        targets: f,
        die: 1,
        duration: DIE_MS,
        onUpdate: () => rig.render(f),
      });
    } else this.scene.tweens.add({
      targets: this.rig,
      angle: -80 * fall,
      x: -18 * fall,
      y: 6,
      duration: 380,
      ease: "Quad.easeIn",
    });
    this.scene.tweens.add({
      targets: this.root,
      alpha: 0,
      delay: 220,
      duration: 360,
      onComplete: () => {
        this.root.destroy();
        onDone?.();
      },
    });
  }

  destroy(): void {
    this.flashTimer?.remove();
    this.scene.tweens.killTweensOf([this.lunge, this.rig, this.root, this.frame]);
    this.root.destroy();
  }

  private drawHp(ratio: number, side: Combatant["side"]): void {
    const g = this.hpBar;
    g.clear();
    if (ratio >= 1) {
      g.setVisible(false);
      return;
    }
    g.setVisible(true);
    const x = -HP_W / 2;
    const y = -this.heightPx - 16;
    g.fillStyle(color.ink, 1);
    g.fillRoundedRect(x - 2, y - 2, HP_W + 4, HP_H + 4, 4);
    g.fillStyle(side === "player" ? color.son : color.dichHi, 1);
    g.fillRoundedRect(x, y, Math.max(2, HP_W * ratio), HP_H, 3);
  }
}

/**
 * A round rattan shield (khiên mây), code-drawn in the Đông Hồ palette: ochre weave rings
 * around a lacquer-red boss, inked. Centred on its origin, radius `r`.
 */
function drawGuardShield(scene: Phaser.Scene, r: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(color.ink, 1);
  g.fillCircle(2, 3, r);
  g.fillStyle(color.nghe, 1);
  g.fillCircle(0, 0, r);
  g.lineStyle(stroke.small, color.ngheLo, 1);
  for (const k of [0.78, 0.56]) g.strokeCircle(0, 0, r * k);
  // the weave: short spokes between the rings
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.lineBetween(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76);
  }
  g.fillStyle(color.son, 1);
  g.fillCircle(0, 0, r * 0.3);
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokeCircle(0, 0, r);
  g.lineStyle(stroke.small, color.ink, 1);
  g.strokeCircle(0, 0, r * 0.3);
  return g;
}

/** Code-drawn rock wall for the `wall` skill (no art: it is a skill effect, not a unit). */
function drawWall(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const pts = [
    { x: -62, y: 0 },
    { x: -52, y: -60 },
    { x: -24, y: -104 },
    { x: 6, y: -86 },
    { x: 30, y: -110 },
    { x: 56, y: -58 },
    { x: 64, y: 0 },
  ];
  g.fillStyle(color.go, 1);
  g.fillPoints(vec(pts), true);
  g.fillStyle(color.goLo, 1);
  g.fillPoints(vec([{ x: 6, y: -86 }, { x: 30, y: -110 }, { x: 56, y: -58 }, { x: 64, y: 0 }, { x: 10, y: 0 }]), true);
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokePoints(vec(pts), true);
  g.lineStyle(stroke.small, color.lucLo, 1);
  g.lineBetween(-40, -30, -10, -50);
  g.lineBetween(10, -40, 40, -26);
  return g;
}

function vec(points: Array<{ x: number; y: number }>): Phaser.Math.Vector2[] {
  return points.map((p) => new Phaser.Math.Vector2(p.x, p.y));
}
