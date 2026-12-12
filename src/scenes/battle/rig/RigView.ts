import Phaser from "phaser";
import { rigPartKey } from "../../../art/loadArt";
import type { RigEntry } from "../../../art/manifest";
import { FLASH_WHITE } from "../fx";
import {
  DEFAULT_PARAMS,
  LEG_BONES,
  addPose,
  attackWeight,
  blendPose,
  createPose,
  pose,
  type AttackStyle,
  type Pose,
  type PoseParams,
} from "./poses";
import { solve, type BoneXform, type Skeleton } from "./skeleton";

/** Every part texture of a rig is loaded (a failed file falls back to the full-body art). */
export function rigTexturesReady(scene: Phaser.Scene, id: string, entry: RigEntry): boolean {
  return Object.keys(entry.parts).every((p) => scene.textures.exists(rigPartKey(id, p)));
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
  hit: number | null;
  die: number | null;
  /** Chariot wheel turn, radians. */
  wheelAngle: number;
}

/**
 * A parts-based unit: one Phaser container (origin at the feet, facing right, sized by the
 * same `unitFit` as the full-body art: soldiers by height, mounts by width) holding an Image per part in draw order. Each frame the clip poses
 * are layered (idle → walk → attack on the upper body → additive hit, or the death pose),
 * solved into bone transforms and copied onto the images. Pose and transform objects are
 * owned by the view and reused; nothing is allocated per frame.
 */
export class RigView {
  readonly container: Phaser.GameObjects.Container;
  /** Screen px per native part px. */
  readonly scale: number;
  private readonly images: Array<Phaser.GameObjects.Image | undefined>;
  private readonly xf: BoneXform[];
  private readonly base: Pose;
  private readonly layer: Pose;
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
    for (const i of skel.draw) {
      const bone = skel.bones[i]!;
      const img = scene.add.image(0, 0, rigPartKey(id, bone.part!));
      img.setOrigin(bone.origin[0], bone.origin[1]);
      img.setFlipX(bone.flip);
      this.images[i] = img;
      this.container.add(img);
    }
    this.xf = skel.bones.map(() => ({ x: 0, y: 0, rot: 0 }));
    this.base = createPose(skel.template);
    this.layer = createPose(skel.template);
    this.params = {
      ...DEFAULT_PARAMS,
      style,
      unit: 1 / this.scale,
      thigh: skel.thigh,
      shin: skel.shin,
      fx: skel.fx,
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

  render(f: RigFrame): void {
    const t = this.skel.template;
    const p = this.params;
    p.wheelAngle = f.wheelAngle;
    const out = this.base;
    if (f.die !== null) {
      pose(t, "die", f.die, p, out);
    } else {
      pose(t, "idle", f.breath, p, out);
      if (f.walk > 0.001) {
        pose(t, "walk", f.walkPhase, p, this.layer);
        blendPose(out, this.layer, f.walk, out);
      }
      if (f.attack !== null) {
        pose(t, "attack", f.attack, p, this.layer);
        blendPose(out, this.layer, attackWeight(f.attack), out, LEG_BONES[t]);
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
      img.setScale(s);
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
