import Phaser from "phaser";
import { trimmedFrame, unitTextureKey } from "../../art/loadArt";
import { artFacing } from "../../art/manifest";
import { TOKENS } from "../../art/tokens";
import type { Combatant } from "../../core/battle/state";
import type { ContentIndex } from "../../core/types";
import { FLASH_MS, FLASH_WHITE } from "./fx";
import { GROUND_Y, fitScale, laneOffset, unitFit, worldX } from "./layout";

const { color, stroke } = TOKENS;

const BREATH_MS = 1200;
const STRIDE_PX = 22; // distance per half step of the walk bob
const BOB_PX = 5;
const LUNGE_PX = 16;
const HP_W = 52;
const HP_H = 7;

/**
 * One combatant on screen: a container at the unit's feet holding its shadow, the hero's
 * focus ring, a "rig" (the art, moved procedurally: breathing, walk bob, lunge, fall) and
 * a small hp bar that shows only once the unit is hurt.
 */
export class UnitView {
  readonly root: Phaser.GameObjects.Container;
  private readonly rig: Phaser.GameObjects.Container;
  private readonly body?: Phaser.GameObjects.Image;
  private readonly hpBar: Phaser.GameObjects.Graphics;
  private readonly dir: 1 | -1;
  private readonly heightPx: number;
  private readonly phase: number;
  private walkPhase = 0;
  private walkAmount = 0;
  private lunge = { x: 0 };
  private flashTimer?: Phaser.Time.TimerEvent;
  private dying = false;
  private lastHpRatio = 1;

  constructor(
    private readonly scene: Phaser.Scene,
    c: Combatant,
    content: ContentIndex,
  ) {
    this.dir = c.side === "player" ? 1 : -1;
    this.phase = (c.id * 397) % BREATH_MS;
    const lane = laneOffset(c.id);
    this.root = scene.add.container(worldX(c.x), GROUND_Y + lane);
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

    if (c.stationary) {
      this.heightPx = 110;
      this.rig.add(drawWall(scene));
    } else {
      const key = unitTextureKey(c.unitId);
      const frame = trimmedFrame(scene, key);
      const img = scene.add.image(0, 0, key, frame).setOrigin(0.5, 1);
      const scale = fitScale(unitFit(c, content), img.width, img.height);
      img.setScale(scale);
      img.setFlipX(artFacing(c.unitId) !== (this.dir === 1 ? "right" : "left"));
      this.body = img;
      this.heightPx = img.displayHeight;
      this.rig.add(img);
    }
    this.root.add(this.rig);

    this.hpBar = scene.add.graphics();
    this.hpBar.setVisible(false);
    this.root.add(this.hpBar);
  }

  /** Position and hp bar from core state; dx is how far the unit walked since last frame. */
  syncFrom(c: Combatant, dx = 0): void {
    if (this.dying) return;
    this.root.x = worldX(c.x);
    this.walkPhase += (Math.abs(dx) * Math.PI) / STRIDE_PX;
    // walking fades in/out over a few frames so a stop does not snap the bob to zero
    this.walkAmount = Phaser.Math.Linear(this.walkAmount, Math.abs(dx) > 0.01 ? 1 : 0, 0.25);
    const ratio = c.maxHp > 0 ? Math.max(0, c.hp / c.maxHp) : 0;
    if (ratio !== this.lastHpRatio) {
      this.lastHpRatio = ratio;
      this.drawHp(ratio, c.side);
    }
  }

  /** Per-frame procedural pose: breathing while idle, a bob while walking, plus the lunge. */
  animate(timeMs: number): void {
    if (this.dying) return;
    const breath = Math.sin(((timeMs + this.phase) / BREATH_MS) * Math.PI * 2);
    const bob = Math.abs(Math.sin(this.walkPhase)) * BOB_PX * this.walkAmount;
    const idle = 1 - this.walkAmount;
    this.rig.setScale(1 - 0.012 * breath * idle, 1 + 0.025 * breath * idle);
    this.rig.y = -bob;
    this.rig.x = this.lunge.x * this.dir;
    this.rig.angle = Math.sin(this.walkPhase) * 2.5 * this.walkAmount * this.dir;
  }

  playAttack(): void {
    if (this.dying) return;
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

  playHit(): void {
    if (this.dying || !this.body) return;
    this.body.setTint(FLASH_WHITE).setTintMode(Phaser.TintModes.FILL);
    this.flashTimer?.remove();
    this.flashTimer = this.scene.time.delayedCall(FLASH_MS, () => this.body?.clearTint());
  }

  /** Falls backwards and fades, then destroys itself and calls onDone. */
  playDeath(onDone?: () => void): void {
    if (this.dying) return;
    this.dying = true;
    this.flashTimer?.remove();
    this.body?.clearTint();
    this.hpBar.setVisible(false);
    this.scene.tweens.killTweensOf(this.lunge);
    this.scene.tweens.add({
      targets: this.rig,
      angle: -80 * this.dir,
      x: -18 * this.dir,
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
    this.scene.tweens.killTweensOf([this.lunge, this.rig, this.root]);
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
