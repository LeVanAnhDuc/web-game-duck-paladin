import Phaser from "phaser";
import { TOKENS } from "../../art/tokens";

const { color, stroke } = TOKENS;

/** The hit flash is pure white by spec (MASTER.md section 7: "chớp trắng 80 ms"); not a palette colour. */
export const FLASH_WHITE = 0xffffff;
export const FLASH_MS = 80;

/** Particle budget multiplier: 30% under prefers-reduced-motion (MASTER.md section 7). */
export const particleShare = (reduced: boolean): number => (reduced ? 0.3 : 1);

/** Purple glass shards flying out of the barrier when it breaks. */
export function shatter(scene: Phaser.Scene, x: number, top: number, bottom: number, reduced: boolean): void {
  const n = Math.max(3, Math.round(16 * particleShare(reduced)));
  for (let i = 0; i < n; i++) {
    const y = Phaser.Math.Linear(top, bottom, (i + 0.5) / n);
    const g = scene.add.graphics({ x, y });
    const s = 8 + (i % 4) * 4;
    g.fillStyle(i % 2 ? color.dichHi : color.dich, 0.85);
    g.fillTriangle(-s, -s * 0.4, s * 0.8, -s, s * 0.3, s);
    g.lineStyle(stroke.small, color.ink, 0.8);
    g.strokeTriangle(-s, -s * 0.4, s * 0.8, -s, s * 0.3, s);
    g.setDepth(bottom + 5);
    const dir = i % 2 ? 1 : -1;
    scene.tweens.add({
      targets: g,
      x: x + dir * Phaser.Math.Between(60, 180),
      y: y + Phaser.Math.Between(40, 160),
      angle: dir * Phaser.Math.Between(90, 360),
      alpha: 0,
      duration: Phaser.Math.Between(500, 800),
      ease: "Quad.easeOut",
      onComplete: () => g.destroy(),
    });
  }
}

/** A puff of dust at a unit's feet when it enters the field. */
export function dust(scene: Phaser.Scene, x: number, y: number, reduced: boolean): void {
  const n = Math.max(1, Math.round(4 * particleShare(reduced)));
  for (let i = 0; i < n; i++) {
    const puff = scene.add.ellipse(x + (i - n / 2) * 10, y - 4, 18, 12, color.paperDot, 0.8);
    puff.setDepth(y + 1);
    scene.tweens.add({
      targets: puff,
      y: y - 18,
      scale: 1.8,
      alpha: 0,
      duration: 420,
      ease: "Quad.easeOut",
      onComplete: () => puff.destroy(),
    });
  }
}

/** Placeholder skill feedback until skills get their own effects: a ring on the ground. */
export function skillRing(scene: Phaser.Scene, x: number, y: number): void {
  const ring = scene.add.ellipse(x, y, 60, 18);
  ring.setStrokeStyle(stroke.main, color.ngheHi, 1);
  ring.setDepth(y + 2);
  scene.tweens.add({
    targets: ring,
    scaleX: 4,
    scaleY: 3,
    alpha: 0,
    duration: 450,
    ease: "Quad.easeOut",
    onComplete: () => ring.destroy(),
  });
}

/** Short white flash on a base that was hit. */
export function flash(scene: Phaser.Scene, target: Phaser.GameObjects.Image | undefined): void {
  if (!target) return;
  target.setTint(FLASH_WHITE).setTintMode(Phaser.TintModes.FILL);
  scene.time.delayedCall(FLASH_MS, () => target.clearTint());
}
