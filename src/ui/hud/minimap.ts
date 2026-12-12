import Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import type { BattleState } from "../../core/battle/state";
import { barrierX } from "../../core/battle/state";
import { GAME_W } from "../../platform/device";
import { tf } from "../../i18n";
import { PANEL_Y } from "./controlPanel";
import { NUMBER_CSS_MIN, paperPlate, textStyleFor } from "./draw";
import type { HudModel } from "./hudModel";

const { color, css, stroke } = TOKENS;

const STRIP_H = 22;
/** Core x units per displayed metre on the edge arrow. */
export const UNITS_PER_METRE = 10;

export interface MinimapOptions {
  mt: number;
  y: number;
  /** Visible world range the strip maps, in core x units (bases plus margins). */
  worldLeft: number;
  worldRight: number;
  /** Hold-to-peek: a world x to look at, or null to follow the hero again. */
  peek: (x: number | null) => void;
}

/** Strip x for a world x, clamped to the strip. Pure, exported for reuse. */
export function stripX(x: number, worldLeft: number, worldRight: number, x0: number, w: number): number {
  const span = worldRight - worldLeft;
  const f = span > 0 ? (x - worldLeft) / span : 0;
  return x0 + Math.min(1, Math.max(0, f)) * w;
}

/**
 * Minimap (spec 5.3, MASTER §6): a paper strip with both bases, chàm dots for our units,
 * tím dots for the enemy, a vàng hero dot and the camera window in nghe 33%. Pressing and
 * holding pans the camera there; releasing returns it to the hero.
 */
export class Minimap {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly dots: Phaser.GameObjects.Graphics;
  private readonly x0: number;
  private readonly w: number;
  private readonly y: number;
  private peekId: number | null = null;
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly opts: MinimapOptions,
  ) {
    const s = scene;
    this.w = Math.round(GAME_W * 0.4);
    this.x0 = Math.round((GAME_W - this.w) / 2);
    this.y = opts.y;
    const plate = s.add.graphics();
    paperPlate(plate, this.x0 - 6, this.y - 4, this.w + 12, STRIP_H + 8, 10);
    // paper-dot ground line
    plate.lineStyle(stroke.small, color.paperDot, 1);
    plate.lineBetween(this.x0, this.y + STRIP_H - 6, this.x0 + this.w, this.y + STRIP_H - 6);
    this.objects.push(plate);
    this.dots = s.add.graphics();
    this.objects.push(this.dots);

    const zh = Math.max(opts.mt, STRIP_H + 16);
    const zone = s.add.zone(this.x0 + this.w / 2, this.y + STRIP_H / 2, this.w + 12, zh).setInteractive({ useHandCursor: true });
    this.objects.push(zone);
    zone.on("pointerdown", (p: Phaser.Input.Pointer) => {
      this.peekId = p.id;
      this.opts.peek(this.worldAt(p.x));
    });
    const move = (p: Phaser.Input.Pointer): void => {
      if (p.id === this.peekId) this.opts.peek(this.worldAt(p.x));
    };
    const up = (p: Phaser.Input.Pointer): void => {
      if (p.id !== this.peekId) return;
      this.peekId = null;
      this.opts.peek(null);
    };
    for (const [ev, fn] of [["pointermove", move], ["pointerup", up], ["pointerupoutside", up]] as const) {
      s.input.on(ev, fn);
      this.off.push(() => s.input.off(ev, fn));
    }
  }

  private worldAt(px: number): number {
    const f = Math.min(1, Math.max(0, (px - this.x0) / this.w));
    return this.opts.worldLeft + f * (this.opts.worldRight - this.opts.worldLeft);
  }

  private sx(x: number): number {
    return stripX(x, this.opts.worldLeft, this.opts.worldRight, this.x0, this.w);
  }

  update(state: BattleState, view: { left: number; right: number }): void {
    const g = this.dots;
    const top = this.y;
    const mid = top + STRIP_H / 2;
    g.clear();

    // camera window
    const vx0 = this.sx(view.left);
    const vx1 = this.sx(view.right);
    g.fillStyle(color.nghe, 0.33);
    g.fillRect(vx0, top, vx1 - vx0, STRIP_H);
    g.lineStyle(stroke.small, color.ngheLo, 1);
    g.strokeRect(vx0, top, vx1 - vx0, STRIP_H);

    // bases
    const base = (x: number, fill: number): void => {
      g.fillStyle(fill, 1);
      g.fillRect(x - 5, top + 2, 10, STRIP_H - 4);
      g.lineStyle(stroke.small, color.ink, 1);
      g.strokeRect(x - 5, top + 2, 10, STRIP_H - 4);
    };
    base(this.sx(state.bases.player.x), color.son);
    base(this.sx(state.bases.enemy.x), color.dich);
    if (state.barrierUp) {
      const bx = this.sx(barrierX(state));
      g.lineStyle(3, color.dichHi, 1);
      g.lineBetween(bx, top + 1, bx, top + STRIP_H - 1);
    }

    // units: ours slightly above the line, theirs slightly below, so crowds stay readable
    for (const u of state.units) {
      if (u.isHero || u.hp <= 0) continue;
      const player = u.side === "player";
      g.fillStyle(player ? color.cham : color.dich, 1);
      g.fillCircle(this.sx(u.x), mid + (player ? -3 : 3), 3);
    }
    if (state.hero.combatantId !== null) {
      const hx = this.sx(state.hero.x);
      g.fillStyle(color.nghe, 1);
      g.fillCircle(hx, mid, 5);
      g.lineStyle(stroke.small, color.ink, 1);
      g.strokeCircle(hx, mid, 5);
    }
  }

  destroy(): void {
    if (this.peekId !== null) this.opts.peek(null);
    for (const f of this.off) f();
    this.off.length = 0;
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
  }
}

/**
 * Screen-edge cues (spec 5.3): an arrow on the right edge with the distance to the enemy
 * base while it is off-screen, and a red flash on the left edge when our base is hit
 * while it is off-screen.
 */
export class EdgeCues {
  private readonly arrow: Phaser.GameObjects.Container;
  private readonly arrowText: Phaser.GameObjects.Text;
  private readonly arrowPlate: Phaser.GameObjects.Graphics;
  private readonly flash: Phaser.GameObjects.Graphics;
  private flashTween?: Phaser.Tweens.Tween;
  private lastText = "";

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reduced: boolean,
  ) {
    const s = scene;
    this.flash = s.add.graphics();
    // a son band fading out towards the field, drawn as steps (no blur, MASTER §8)
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      this.flash.fillStyle(color.son, 0.75 * (1 - i / steps));
      this.flash.fillRect(i * 6, 0, 6, PANEL_Y);
    }
    this.flash.setAlpha(0);

    const y = Math.round(PANEL_Y * 0.55);
    this.arrowPlate = s.add.graphics();
    this.arrowText = s.add.text(0, 0, "", textStyleFor(s, "display", 18, css.ink, undefined, NUMBER_CSS_MIN)).setOrigin(1, 0.5);
    const tri = s.add.graphics();
    tri.fillStyle(color.dich, 1);
    tri.lineStyle(stroke.small, color.ink, 1);
    tri.fillTriangle(0, -12, 0, 12, 16, 0);
    tri.strokeTriangle(0, -12, 0, 12, 16, 0);
    tri.setPosition(-26, 0);
    this.arrow = s.add.container(GAME_W - 10, y, [this.arrowPlate, this.arrowText, tri]);
    this.arrowText.setPosition(-34, 0);
  }

  update(m: HudModel): void {
    this.arrow.setVisible(m.enemyBase.offscreen);
    if (m.enemyBase.offscreen) {
      const text = tf("ui.hud.distance", { n: Math.round(m.enemyBase.distance / UNITS_PER_METRE) });
      if (text !== this.lastText) {
        this.lastText = text;
        this.arrowText.setText(text);
        const w = this.arrowText.width + 50;
        this.arrowPlate.clear();
        paperPlate(this.arrowPlate, -w, -17, w, 34, 17);
      }
    }
    if (m.edgeAlert) this.pulse();
  }

  private pulse(): void {
    if (this.flashTween?.isPlaying() && this.flash.alpha > 0.5) return;
    this.flashTween?.stop();
    this.flash.setAlpha(1);
    this.flashTween = this.scene.tweens.add({
      targets: this.flash,
      alpha: 0,
      duration: this.reduced ? 900 : 450,
      ease: "Quad.easeIn",
      repeat: this.reduced ? 0 : 1,
      onRepeat: () => this.flash.setAlpha(1),
    });
  }

  destroy(): void {
    this.flashTween?.stop();
    this.flash.destroy();
    this.arrow.destroy();
  }
}
