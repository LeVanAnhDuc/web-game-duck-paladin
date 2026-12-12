import type Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { Particles } from "../../scenes/battle/fx/impact";
import { fxCount } from "../../scenes/battle/fx/pool";
import { iconImage } from "../cardPick";
import { NUMBER_CSS_MIN, textStyleFor } from "../hud/draw";
import { failLine, failShake, FORGE_FX, forgeBurst } from "./forgeModel";

const { color, css, stroke, radius } = TOKENS;

/** Where the forge screen drew the pieces taking part, in game px. */
export interface ForgeFxAnchor {
  x: number;
  y: number;
  size: number;
}

export interface ForgeOutcome {
  success: boolean;
  defId: string;
  /** Level before and after the roll (equal on a failure). */
  from: number;
  to: number;
  target: ForgeFxAnchor;
  /** The material slots used up (with the icons shown in them). */
  materials: (ForgeFxAnchor & { defId: string })[];
}

/** The crack's zigzag in units of the cell's half-size (scaled per frame; nothing allocated). */
const CRACK: readonly (readonly [number, number])[] = [
  [-1, -0.9],
  [-0.35, -0.25],
  [-0.1, -0.45],
  [0.25, 0.15],
  [0.05, 0.35],
  [0.8, 0.95],
];

const easeOutBack = (x: number): number => {
  const k = 1.70158;
  return 1 + (k + 1) * (x - 1) ** 3 + k * (x - 1) ** 2;
};

/**
 * The forge's result effect, drawn over the Hub panel. It lives on the scene, not in the
 * panel layer, because the panel is rebuilt the moment the result is saved: a copy of the
 * target cell (with the old level until the hammer lands) covers the real one while it
 * plays. Hammer, flash, crack and text are redrawn each frame into one Graphics; sparks,
 * smoke and puffs come from a pooled particle layer.
 */
export class ForgeFx {
  private readonly particles: Particles;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly plate: Phaser.GameObjects.Graphics;
  private icon: Phaser.GameObjects.Image | null = null;
  private iconScale = 1;
  private readonly mats: Phaser.GameObjects.Image[] = [];
  private readonly badge: Phaser.GameObjects.Text;
  private readonly big: Phaser.GameObjects.Text;
  private o: ForgeOutcome | null = null;
  private born = 0;
  private struck = false;
  /** The hammer head's four corners as x,y pairs, rewritten each frame. */
  private readonly corners = [0, 0, 0, 0, 0, 0, 0, 0];

  /** Read on every frame when a function, so a settings change applies without a rebuild. */
  private get reduced(): boolean {
    return typeof this.reducedMotion === "function" ? this.reducedMotion() : this.reducedMotion;
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: boolean | (() => boolean),
    depth = 50,
  ) {
    this.plate = scene.add.graphics().setDepth(depth);
    this.g = scene.add.graphics().setDepth(depth + 2);
    this.particles = new Particles(scene, depth + 3);
    this.badge = scene.add
      .text(0, 0, "", { ...textStyleFor(scene, "display", 18, css.ngheHi, undefined, NUMBER_CSS_MIN), backgroundColor: css.ink, padding: { x: 5, y: 0 } })
      .setDepth(depth + 1)
      .setVisible(false);
    this.big = scene.add.text(0, 0, "", textStyleFor(scene, "display", 84, css.ngheHi)).setOrigin(0.5).setDepth(depth + 4).setVisible(false);
  }

  /** True while a result is still playing: the forge button waits for it. */
  playing(now: number): boolean {
    return this.o !== null && now - this.born < FORGE_FX.end;
  }

  play(o: ForgeOutcome, now: number): void {
    this.reset();
    this.o = o;
    this.born = now;
    this.struck = false;
    const s = this.scene;
    const { x, y, size } = o.target;
    this.icon = iconImage(s, { kind: "icon", id: o.defId }, x, y, size * 0.8);
    this.icon?.setDepth(this.plate.depth + 1);
    this.iconScale = this.icon?.scaleX ?? 1;
    for (const m of o.materials) {
      const img = iconImage(s, { kind: "icon", id: m.defId }, m.x, m.y, m.size * 0.8);
      if (img) this.mats.push(img.setDepth(this.plate.depth + 1));
    }
    this.badge.setText(`+${o.from}`).setVisible(o.from > 0);
    this.big.setVisible(false);
  }

  update(now: number): void {
    this.particles.update(now);
    const o = this.o;
    const g = this.g;
    g.clear();
    this.plate.clear();
    if (!o) return;
    const ms = now - this.born;
    if (ms >= FORGE_FX.end) {
      this.reset();
      return;
    }
    const { x, y, size } = o.target;
    const half = size / 2;

    // the copied target cell over the real one, and the material cells until they puff away
    this.plate.fillStyle(color.ink, 1);
    this.plate.fillRoundedRect(x - half, y - half + 3, size, size, radius.cell);
    this.plate.fillStyle(o.success && ms >= FORGE_FX.strike ? color.ngheHi : color.paper, 1);
    this.plate.fillRoundedRect(x - half, y - half, size, size, radius.cell);
    this.plate.lineStyle(stroke.main, color.ink, 1);
    this.plate.strokeRoundedRect(x - half, y - half, size, size, radius.cell);
    const matAlpha = ms < FORGE_FX.strike ? 1 : Math.max(0, 1 - (ms - FORGE_FX.strike) / 220);
    for (const m of o.materials) {
      if (matAlpha <= 0) break;
      const k = 0.6 + 0.4 * matAlpha;
      this.plate.fillStyle(color.paper, matAlpha);
      this.plate.fillRoundedRect(m.x - (m.size / 2) * k, m.y - (m.size / 2) * k, m.size * k, m.size * k, radius.cell);
    }
    for (const img of this.mats) img.setAlpha(matAlpha);

    if (!this.struck && ms >= FORGE_FX.strike) {
      this.struck = true;
      this.strike(o, now);
    }

    // the piece: a flash and a squash on success, a shake on failure
    const after = ms - FORGE_FX.strike;
    let dx = 0;
    if (!o.success) dx = failShake(after, this.reduced);
    if (this.icon) {
      this.icon.setX(x + dx);
      // a quick bulge as the blow lands
      const bulge = o.success && after >= 0 && after < 260 && !this.reduced ? 1 + 0.16 * Math.sin((Math.PI * after) / 260) : 1;
      this.icon.setScale(this.iconScale * bulge);
    }
    this.badge.setPosition(x - half + 5 + dx, y - half + 4);

    this.drawHammer(o, ms);
    if (after >= 0) {
      if (o.success) this.drawFlash(o, after);
      else this.drawCrack(o, after, dx);
      this.drawBig(o, after);
    }
  }

  clear(): void {
    this.reset();
    this.particles.clear();
  }

  private reset(): void {
    this.o = null;
    this.icon?.destroy();
    this.icon = null;
    for (const m of this.mats) m.destroy();
    this.mats.length = 0;
    this.badge.setVisible(false);
    this.big.setVisible(false);
    this.g.clear();
    this.plate.clear();
  }

  /** The hammer: raised over the anvil's right, swung down onto the piece, then lifted away. */
  private drawHammer(o: ForgeOutcome, ms: number): void {
    const { x, y, size } = o.target;
    const px = x + size * 1.05;
    const py = y + size * 0.1;
    const len = size * 1.05;
    const raised = -1.25;
    const down = Math.atan2(-size * 0.42, -size * 0.95);
    let ang: number;
    let a = 1;
    if (ms < FORGE_FX.strike) {
      const u = ms / FORGE_FX.strike;
      ang = raised + (down - raised) * u * u * u; // gathers speed into the blow
    } else {
      const u = Math.min(1, (ms - FORGE_FX.strike) / 380);
      ang = down + (raised - down) * 0.35 * Math.sin(Math.min(1, u) * Math.PI * 0.5);
      a = Math.max(0, 1 - Math.max(0, ms - FORGE_FX.strike - 180) / 260);
    }
    if (a <= 0) return;
    const g = this.g;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const hx = px + c * len;
    const hy = py + s * len;
    // handle
    g.lineStyle(14, color.ink, a);
    g.lineBetween(px, py, hx, hy);
    g.lineStyle(8, color.go, a);
    g.lineBetween(px, py, hx, hy);
    // head: a block across the handle's end
    const hw = size * 0.28;
    const hh = size * 0.17;
    const nx = -s;
    const ny = c;
    const k = this.corners;
    k[0] = hx + nx * hw - c * hh;
    k[1] = hy + ny * hw - s * hh;
    k[2] = hx + nx * hw + c * hh;
    k[3] = hy + ny * hw + s * hh;
    k[4] = hx - nx * hw * 0.7 + c * hh;
    k[5] = hy - ny * hw * 0.7 + s * hh;
    k[6] = hx - nx * hw * 0.7 - c * hh;
    k[7] = hy - ny * hw * 0.7 - s * hh;
    g.fillStyle(color.chamLo, a);
    g.beginPath();
    g.moveTo(k[0]!, k[1]!);
    for (let i = 1; i < 4; i++) g.lineTo(k[i * 2]!, k[i * 2 + 1]!);
    g.closePath();
    g.fillPath();
    g.lineStyle(stroke.main, color.ink, a);
    g.strokePath();
    g.lineStyle(stroke.small, color.chamHi, a);
    g.lineBetween(k[0]! + c * 3, k[1]! + s * 3, k[6]! + c * 3, k[7]! + s * 3);
  }

  /** The blow: sparks or a dull clank and smoke, and the materials puffing away. */
  private strike(o: ForgeOutcome, now: number): void {
    const n = forgeBurst(o.success, this.reduced);
    const { x, y, size } = o.target;
    const hitX = x + size * 0.08;
    const hitY = y - size * 0.3;
    const p = this.particles;
    for (let i = 0; i < n.sparks; i++) {
      const q = p.spawn("streak", hitX, hitY, now, o.success ? 420 + Math.random() * 260 : 200);
      if (!q) break;
      const ang = -Math.PI * (0.05 + Math.random() * 0.9);
      const speed = o.success ? 300 + Math.random() * 420 : 140 + Math.random() * 90;
      q.vx = Math.cos(ang) * speed;
      q.vy = Math.sin(ang) * speed;
      q.ay = 900;
      q.size = o.success ? 12 + Math.random() * 10 : 7;
      q.color = o.success ? (i % 3 === 0 ? color.son : i % 2 ? color.ngheHi : color.nghe) : color.paperDot;
      q.edge = color.ink;
    }
    const ring = p.spawn("ring", hitX, hitY + 6, now, o.success ? 420 : 300);
    if (ring) {
      ring.size = o.success ? size * 0.5 : size * 0.3;
      ring.grow = o.success ? 2.2 : 1.4;
      ring.color = o.success ? color.ngheHi : color.ink;
      ring.edge = color.ink;
    }
    if (o.success) {
      for (let i = 0; i < fxCount(4, this.reduced); i++) {
        const st = p.spawn("star", x + (Math.random() - 0.5) * size, y + (Math.random() - 0.5) * size, now + 60 + i * 70, 320);
        if (!st) break;
        st.size = 14 + Math.random() * 8;
        st.rot = Math.random();
        st.color = i % 2 ? color.ngheHi : color.paper;
      }
    }
    // grey smoke: ink puffs at low alpha read as grey over the paper
    for (let i = 0; i < n.smoke; i++) {
      const q = p.spawn("puff", x + (Math.random() - 0.5) * size * 0.8, y - size * 0.2, now + i * 25, 700 + Math.random() * 300);
      if (!q) break;
      q.vx = (Math.random() - 0.5) * 60;
      q.vy = -40 - Math.random() * 50;
      q.size = size * (0.1 + Math.random() * 0.06);
      q.grow = 2.4;
      q.color = color.ink;
      q.alpha = 0.32;
    }
    for (const m of o.materials) {
      for (let i = 0; i < n.perMaterial; i++) {
        const q = p.spawn("puff", m.x + (Math.random() - 0.5) * m.size * 0.6, m.y + (Math.random() - 0.5) * m.size * 0.6, now + 40, 520 + Math.random() * 200);
        if (!q) break;
        q.vx = (Math.random() - 0.5) * 50;
        q.vy = -30 - Math.random() * 40;
        q.size = m.size * 0.14;
        q.grow = 2;
        q.color = i % 2 ? color.paperDot : color.ink;
        q.alpha = i % 2 ? 0.9 : 0.25;
      }
    }
    this.badge.setText(`+${o.to}`).setVisible(o.to > 0);
  }

  /** Success: the piece flashes paper-white, then a turmeric glow ebbs. */
  private drawFlash(o: ForgeOutcome, after: number): void {
    const { x, y, size } = o.target;
    const g = this.g;
    const a = Math.max(0, 1 - after / 360);
    if (a > 0) {
      g.fillStyle(color.paper, 0.85 * a);
      g.fillRoundedRect(x - size / 2, y - size / 2, size, size, radius.cell);
    }
    const glow = Math.max(0, 1 - after / 900);
    if (glow > 0) {
      g.lineStyle(6, color.ngheHi, glow);
      g.strokeRoundedRect(x - size / 2 - 6, y - size / 2 - 6, size + 12, size + 12, radius.cell + 4);
    }
  }

  /** Failure: a crack across the piece that flashes twice, then fades. */
  private drawCrack(o: ForgeOutcome, after: number, dx: number): void {
    const { x, y, size } = o.target;
    // reduced motion: no flashing, the crack just stays until it fades
    const on = this.reduced || after < 110 || (after >= 180 && after < 600);
    const a = on ? 1 : after >= 600 ? Math.max(0, 1 - (after - 600) / 400) : 0.25;
    if (a <= 0) return;
    const g = this.g;
    const h = size * 0.38;
    for (let pass = 0; pass < 2; pass++) {
      g.lineStyle(pass === 0 ? 7 : 2, pass === 0 ? color.ink : color.paper, a);
      g.beginPath();
      g.moveTo(x + dx + CRACK[0]![0] * h, y + CRACK[0]![1] * h);
      for (let i = 1; i < CRACK.length; i++) g.lineTo(x + dx + CRACK[i]![0] * h, y + CRACK[i]![1] * h);
      g.strokePath();
    }
  }

  /** "+N" popping big on success; the failure line, quieter, on a failure. */
  private drawBig(o: ForgeOutcome, after: number): void {
    const { x, y, size } = o.target;
    const big = this.big;
    if (!big.visible) {
      if (o.success) {
        big.setStyle(textStyleFor(this.scene, "display", 96, css.ngheHi));
        big.setStroke(css.ink, 12);
        big.setText(`+${o.to}`);
      } else {
        big.setStyle(textStyleFor(this.scene, "display", 34, css.son));
        big.setStroke(css.paper, 8);
        big.setText(failLine(o.from));
      }
      big.setVisible(true);
    }
    const hold = FORGE_FX.end - FORGE_FX.strike;
    const fade = after > hold - 350 ? Math.max(0, (hold - after) / 350) : 1;
    if (o.success) {
      const u = Math.min(1, after / 280);
      const scale = this.reduced ? 1 : 0.4 + 0.6 * easeOutBack(u);
      const rise = this.reduced ? 0 : 36 * Math.min(1, after / 900);
      big.setPosition(x, y - size * 0.12 - rise).setScale(scale).setAlpha(this.reduced ? Math.min(1, after / 200) * fade : fade);
    } else {
      big.setPosition(x, y + size * 0.3).setScale(1).setAlpha(Math.min(1, after / 160) * fade);
    }
  }
}

