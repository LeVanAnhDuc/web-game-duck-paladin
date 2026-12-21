import Phaser from "phaser";
import { ensureRigFrames, rigAtlasKey } from "../../../art/loadArt";
import { TOKENS } from "../../../art/tokens";
import { prefersReducedMotion } from "../../../platform/device";
import { FLASH_WHITE } from "../fx";
import { tintOver } from "../fx/skillFx";
import {
  ATTACK_HIT,
  DEFAULT_PARAMS,
  LEG_BONES,
  addPose,
  blendPose,
  riderArmBehind,
  createPose,
  pose,
  type AttackStyle,
  type Pose,
  type PoseParams,
} from "./poses";
import { solve, type BoneXform, type Skeleton } from "./skeleton";

/** The rig's atlas is loaded (its part frames are added on first use). */
export function rigTexturesReady(scene: Phaser.Scene, id: string): boolean {
  return ensureRigFrames(scene, id);
}

/** What the rig shows this frame. Cycle values are in cycles (1 = one loop), clips 0..1. */
export interface RigFrame {
  /** Walk cycle position, in cycles (grows with distance walked). */
  walkPhase: number;
  /** How much of the walk is shown over the idle (0 standing .. 1 walking). */
  walk: number;
  /** Breathing cycle position, in cycles. */
  breath: number;
  attack: number | null;
  /** How much the attack pose overrides the base (see frame.attackBlend). */
  attackW: number;
  hit: number | null;
  die: number | null;
  /** Chariot wheel turn, radians. */
  wheelAngle: number;
}

/** Share of the death clip over which the body leaves the pose it was in when it died. */
const DEATH_BLEND = 0.35;

/**
 * A parts-based unit: one Phaser container (origin at the feet, facing right, sized like the
 * full-body art it replaces) holding an Image per part — frames of one atlas texture — in draw
 * order. Each frame the clip poses are layered (idle → walk → attack on the upper body →
 * additive hit, or the death pose blended from the last live pose), solved into bone
 * transforms and copied onto the images. Pose and transform objects are owned by the view and
 * reused; nothing is allocated per frame.
 */
export class RigView {
  readonly container: Phaser.GameObjects.Container;
  /** Screen px per native part px. */
  readonly scale: number;
  private readonly images: Array<Phaser.GameObjects.Image | undefined>;
  private readonly xf: BoneXform[];
  private readonly base: Pose;
  private readonly layer: Pose;
  private readonly deathFrom: Pose;
  private readonly params: PoseParams;
  /** A bow's arrow, nocked from the string hand through the grip while the bow is drawn. */
  private readonly arrow?: Phaser.GameObjects.Graphics;
  /** Rider: the weapon arm is currently drawn behind the rider piece. */
  private armBehind = false;
  /** The white hit flash is on; the status wash waits under it. */
  private flashing = false;
  /** The status wash every part carries (skillFx statusWash: slow, weaken or both), or null. */
  private washed: number | null = null;

  constructor(
    scene: Phaser.Scene,
    id: string,
    readonly skel: Skeleton,
    /** Screen px per native part px (see skeleton.rigScale). */
    scale: number,
    readonly style: AttackStyle,
  ) {
    this.scale = scale;
    this.container = scene.add.container(0, 0);
    this.container.setScale(this.scale);
    this.images = skel.bones.map(() => undefined);
    const key = rigAtlasKey(id);
    for (const i of skel.draw) {
      const bone = skel.bones[i]!;
      const img = scene.add.image(0, 0, key, bone.part!);
      img.setOrigin(bone.origin[0], bone.origin[1]);
      img.setFlipX(bone.flip);
      img.setScale(bone.sx, bone.sy);
      if (bone.tint !== undefined) img.setTint(bone.tint);
      this.images[i] = img;
      this.container.add(img);
    }
    if (style === "bow" && skel.template === "humanoid" && skel.index.weapon !== undefined) {
      // under the near forearm, so the bow hand closes over the arrow too
      const front = this.images[skel.index.forearmFront!];
      this.arrow = scene.add.graphics();
      this.container.addAt(this.arrow, front ? this.container.getIndex(front) : this.container.length);
    }
    this.xf = skel.bones.map(() => ({ x: 0, y: 0, rot: 0 }));
    this.base = createPose(skel.template);
    this.layer = createPose(skel.template);
    this.deathFrom = createPose(skel.template);
    this.params = {
      ...DEFAULT_PARAMS,
      style,
      unit: 1 / this.scale,
      thigh: skel.thigh,
      shin: skel.shin,
      fx: skel.fx,
      weaponArm: skel.weaponArm,
      trunk: skel.trunk,
      // decorative loops (a rider's flag, an elephant's trunk) stay small under reduced motion;
      // re-read every frame (render) so a settings change applies at once
      calm: prefersReducedMotion(),
    };
  }

  /** Screen px walked per walk cycle with the feet planted. */
  get stridePx(): number {
    return this.skel.stride * this.scale;
  }

  /** Screen px radius of the chariot wheel (0 without one). */
  get wheelRadiusPx(): number {
    return this.skel.wheelRadius * this.scale;
  }

  /** Remembers the current pose: the death clip starts from it instead of snapping to rest. */
  beginDeath(): void {
    blendPose(this.base, this.base, 0, this.deathFrom);
  }

  render(f: RigFrame): void {
    const t = this.skel.template;
    const p = this.params;
    p.wheelAngle = f.wheelAngle;
    p.calm = prefersReducedMotion();
    const out = this.base;
    if (f.die !== null) {
      pose(t, "die", f.die, p, this.layer);
      const w = Math.min(1, f.die / DEATH_BLEND);
      blendPose(this.deathFrom, this.layer, w * w * (3 - 2 * w), out);
    } else {
      pose(t, "idle", f.breath, p, out);
      if (f.walk > 0.001) {
        pose(t, "walk", f.walkPhase, p, this.layer);
        blendPose(out, this.layer, f.walk, out);
      }
      if (f.attack !== null && f.attackW > 0) {
        pose(t, "attack", f.attack, p, this.layer);
        blendPose(out, this.layer, f.attackW, out, LEG_BONES[t]);
      }
      if (f.hit !== null) {
        pose(t, "hit", f.hit, p, this.layer);
        addPose(out, this.layer);
      }
    }
    solve(this.skel, out, this.xf);
    const bones = this.skel.bones;
    for (const i of this.skel.draw) {
      const img = this.images[i]!;
      const x = this.xf[i]!;
      const bone = bones[i]!;
      const s = out[bone.name]?.scale ?? 1;
      img.setVisible(s > 0.01);
      img.setPosition(x.x, x.y);
      img.setRotation(x.rot + bone.imageRot);
      img.setScale(bone.sx * s, bone.sy * s);
    }
    if (this.arrow) this.drawArrow(f);
    if (t === "rider") this.placeArm(riderArmBehind(out.upperArm!.rot));
  }

  /**
   * A rider's weapon arm (weapon, forearm, upper arm) is drawn in front of the rider piece,
   * or behind it while swung back (riderArmBehind), so a raised sword does not cover the face.
   */
  private placeArm(behind: boolean): void {
    if (behind === this.armBehind) return;
    this.armBehind = behind;
    const idx = this.skel.index;
    const rider = this.images[idx.rider!];
    if (!rider) return;
    for (const name of ["weapon", "forearm", "upperArm"]) {
      const img = this.images[idx[name]!];
      if (!img) continue;
      this.container.remove(img);
      this.container.addAt(img, behind ? this.container.getIndex(rider) : this.container.length);
    }
  }

  /** The nocked arrow: drawn from the wind-up until the release (ATTACK_HIT). */
  private drawArrow(f: RigFrame): void {
    const g = this.arrow!;
    g.clear();
    const drawing = f.die === null && f.attack !== null && f.attack > 0.06 && f.attack < ATTACK_HIT.bow && f.attackW > 0.2;
    if (!drawing) return;
    const skel = this.skel;
    const fb = this.xf[skel.index.forearmBack!]!;
    const grip = this.xf[skel.index.weapon!]!;
    const hx = fb.x - Math.sin(fb.rot) * skel.handBack;
    const hy = fb.y + Math.cos(fb.rot) * skel.handBack;
    const dx = grip.x - hx;
    const dy = grip.y - hy;
    const len = Math.hypot(dx, dy);
    if (len < 4) return;
    const ux = dx / len;
    const uy = dy / len;
    // shaft past the bow by a third of the draw, then the head
    const u = 1 / this.scale;
    const tipX = grip.x + ux * (len * 0.35 + 6 * u);
    const tipY = grip.y + uy * (len * 0.35 + 6 * u);
    const { color } = TOKENS;
    g.lineStyle(4 * u, color.ink, 1);
    g.lineBetween(hx, hy, tipX, tipY);
    g.lineStyle(2 * u, color.paper, 1);
    g.lineBetween(hx + ux * 2 * u, hy + uy * 2 * u, tipX - ux * 3 * u, tipY - uy * 3 * u);
    const hs = 5 * u;
    g.fillStyle(color.ink, 1);
    g.fillTriangle(tipX + ux * hs, tipY + uy * hs, tipX - uy * hs * 0.8, tipY + ux * hs * 0.8, tipX + uy * hs * 0.8, tipY - ux * hs * 0.8);
  }

  /** White hit flash on every part (MASTER.md §7), or back to normal. */
  flash(on: boolean): void {
    this.flashing = on;
    this.images.forEach((img, i) => {
      if (!img) return;
      if (on) img.setTint(FLASH_WHITE).setTintMode(Phaser.TintModes.FILL);
      else this.restTint(img, i);
    });
    this.arrow?.setVisible(!on);
  }

  /** A status wash (skillFx statusWash) on every part, or off with null; a running flash wins. */
  statusWash(wash: number | null): void {
    if (this.washed === wash) return;
    this.washed = wash;
    if (this.flashing) return;
    this.images.forEach((img, i) => {
      if (img) this.restTint(img, i);
    });
  }

  /** A part's tint when not flashing: its own colour correction (a mount warmed to match its painting), washed if slowed or weakened. */
  private restTint(img: Phaser.GameObjects.Image, i: number): void {
    img.clearTint();
    const tint = this.skel.bones[i]!.tint;
    if (this.washed !== null) img.setTint(tintOver(tint, this.washed));
    else if (tint !== undefined) img.setTint(tint);
  }
}
