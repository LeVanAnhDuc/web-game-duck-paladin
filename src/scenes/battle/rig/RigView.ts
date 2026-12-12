import Phaser from "phaser";
import { ensureRigFrames, rigAtlasKey } from "../../../art/loadArt";
import { FLASH_WHITE } from "../fx";
import {
  DEFAULT_PARAMS,
  LEG_BONES,
  addPose,
  blendPose,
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
      this.images[i] = img;
      this.container.add(img);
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
  }

  /** White hit flash on every part (MASTER.md §7), or back to normal. */
  flash(on: boolean): void {
    for (const img of this.images) {
      if (!img) continue;
      if (on) img.setTint(FLASH_WHITE).setTintMode(Phaser.TintModes.FILL);
      else img.clearTint();
    }
  }
}
