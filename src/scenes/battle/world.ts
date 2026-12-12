import Phaser from "phaser";
import { SCENERY_KEYS, trimmedFrame } from "../../art/loadArt";
import { TOKENS } from "../../art/tokens";
import { groundUnderToken, WALKABLE_Y } from "../../art/terrain";
import type { StageDef } from "../../core/types";
import { GAME_H, GAME_W } from "../../platform/device";
import { flash, shatter } from "./fx";
import { FAR_FACTOR, GROUND_Y, WORLD_MARGIN, farTiles, worldX } from "./layout";
import type { Ambient } from "../ambient/ambient";
import { buildBattleScenery, type FarInfo } from "./scenery";

const { color, stroke } = TOKENS;

/** The far layer reaches from the top of the screen to a little under the ground line. */
const FAR_H = GROUND_Y + 24;
const BASE_H = 260;
const BASE_MAX_W = 320;
/** Base centres sit this far outside the 0..length lane, so units leave from their gates. */
const BASE_INSET = 70;
const VEIL_W = 46;
const VEIL_H = 320;

const DEPTH = { far: -100, ground: -50, base: 0, veil: GROUND_Y + 40 } as const;

/**
 * The battlefield: far background (art or code, parallax), code ground strip, both bases,
 * the barrier veil in front of the enemy base, and the animated scenery over the far layer
 * (./scenery). Units live on top of it.
 */
export class BattleWorld {
  /** Camera bounds: the lane plus a margin past each base. */
  readonly bounds: { x: number; width: number };
  private readonly bases: { player?: Phaser.GameObjects.Image; enemy?: Phaser.GameObjects.Image } = {};
  private veil?: Phaser.GameObjects.Container;
  private veilPulse?: Phaser.Tweens.Tween;
  private far: FarInfo | null = null;
  /** The animated sky, horizon and plants (src/scenes/ambient); posed once per frame by `update`. */
  readonly scenery: Ambient;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: StageDef,
    private readonly barrierPx: number,
    private readonly reduced: boolean,
  ) {
    const length = worldX(stage.length);
    this.bounds = { x: -WORLD_MARGIN, width: length + WORLD_MARGIN * 2 };
    this.drawFar();
    this.drawGround();
    this.drawBase("player", -BASE_INSET);
    this.drawBase("enemy", length + BASE_INSET);
    this.drawVeil();
    this.scenery = buildBattleScenery(scene, stage.terrain, this.far, this.bounds, reduced);
  }

  /** Moves the scenery: the scene clock (ms) and the camera's scroll. */
  update(time: number, camX: number): void {
    this.scenery.update(time, camX);
  }

  /** Breaks the barrier: shards fly, the veil fades. Safe to call twice. */
  breakBarrier(): void {
    const veil = this.veil;
    if (!veil) return;
    this.veil = undefined;
    this.veilPulse?.remove();
    shatter(this.scene, this.barrierPx, GROUND_Y - VEIL_H, GROUND_Y, this.reduced);
    this.scene.tweens.add({ targets: veil, alpha: 0, duration: 300, onComplete: () => veil.destroy() });
  }

  /** Hides the veil without effects (a battle that starts with the barrier already down). */
  setBarrier(up: boolean): void {
    if (up || !this.veil) return;
    this.veilPulse?.remove();
    this.veil.destroy();
    this.veil = undefined;
  }

  hitBase(side: "player" | "enemy"): void {
    flash(this.scene, this.bases[side]);
  }

  private drawFar(): void {
    const t = this.stage.terrain;
    const artKey = SCENERY_KEYS.farArt(t);
    const hasArt = this.scene.textures.exists(artKey);
    const key = hasArt ? artKey : SCENERY_KEYS.farCode(t);
    if (!this.scene.textures.exists(key)) return; // neither far layer loaded: the paper backdrop stays
    const src = this.scene.textures.get(key).getSourceImage();
    const scale = FAR_H / (src.height || FAR_H);
    const tileW = (src.width || GAME_W) * scale;
    const factor = this.reduced ? 0 : FAR_FACTOR;
    // the code layer is seamless; the painted art is not, so it is mirrored every other copy
    const tiles = farTiles({
      tileW,
      viewW: GAME_W,
      worldW: this.bounds.width,
      worldX0: this.bounds.x,
      factor,
      mirror: hasArt,
    });
    for (const tile of tiles) {
      this.scene.add
        .image(tile.x, 0, key)
        .setOrigin(0, 0)
        .setScale(scale)
        .setFlipX(tile.flip)
        .setScrollFactor(factor, 1)
        .setDepth(DEPTH.far);
    }
    this.far = { hasArt, scale, tileW, tiles, factor };
  }

  private drawGround(): void {
    const key = SCENERY_KEYS.groundCode(this.stage.terrain);
    const src = this.scene.textures.get(key).getSourceImage();
    const w = src.width || 2048;
    const h = src.height || 128;
    const top = GROUND_Y - WALKABLE_Y;
    // under the strip, down to the screen edge (the HUD panel covers most of it)
    this.scene.add
      .rectangle(this.bounds.x, top + h - 2, this.bounds.width, GAME_H - (top + h) + 2, color[groundUnderToken(this.stage.terrain)])
      .setOrigin(0, 0)
      .setDepth(DEPTH.ground);
    const tiles = farTiles({ tileW: w, viewW: GAME_W, worldW: this.bounds.width, worldX0: this.bounds.x, factor: 1, mirror: false });
    for (const tile of tiles) {
      this.scene.add.image(tile.x, top, key).setOrigin(0, 0).setDepth(DEPTH.ground);
    }
  }

  private drawBase(side: "player" | "enemy", x: number): void {
    const key = side === "player" ? SCENERY_KEYS.basePlayer : SCENERY_KEYS.baseEnemy;
    if (this.scene.textures.exists(key)) {
      const img = this.scene.add.image(x, GROUND_Y + 6, key, trimmedFrame(this.scene, key));
      img.setOrigin(0.5, 1);
      img.setScale(Math.min(BASE_H / img.height, BASE_MAX_W / img.width));
      img.setDepth(DEPTH.base);
      this.bases[side] = img;
      return;
    }
    const g = side === "player" ? drawGate(this.scene) : drawCamp(this.scene);
    g.setPosition(x, GROUND_Y + 4).setDepth(DEPTH.base);
  }

  private drawVeil(): void {
    const x = this.barrierPx;
    const c = this.scene.add.container(x, GROUND_Y).setDepth(DEPTH.veil);
    const g = this.scene.add.graphics();
    g.fillStyle(color.dichHi, 0.22);
    g.fillRoundedRect(-VEIL_W / 2, -VEIL_H, VEIL_W, VEIL_H, { tl: 20, tr: 20, bl: 0, br: 0 });
    g.fillStyle(color.dich, 0.28);
    for (let y = -VEIL_H + 26; y < -10; y += 34) g.fillRect(-VEIL_W / 2 + 6, y, VEIL_W - 12, 12);
    g.lineStyle(stroke.main, color.dichHi, 0.75);
    g.strokeRoundedRect(-VEIL_W / 2, -VEIL_H, VEIL_W, VEIL_H, { tl: 20, tr: 20, bl: 0, br: 0 });
    c.add(g);
    this.veil = c;
    if (!this.reduced) {
      this.veilPulse = this.scene.tweens.add({
        targets: c,
        alpha: { from: 1, to: 0.6 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }
}

/** Fallback player base: a red-lacquer village gate. Origin at the bottom centre. */
function drawGate(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const ink = (): void => {
    g.lineStyle(stroke.main, color.ink, 1);
  };
  // pillars
  g.fillStyle(color.son, 1);
  g.fillRect(-90, -200, 26, 200);
  g.fillRect(64, -200, 26, 200);
  ink();
  g.strokeRect(-90, -200, 26, 200);
  g.strokeRect(64, -200, 26, 200);
  // lintel and sign
  g.fillStyle(color.sonLo, 1);
  g.fillRect(-100, -176, 200, 20);
  ink();
  g.strokeRect(-100, -176, 200, 20);
  g.fillStyle(color.nghe, 1);
  g.fillRoundedRect(-40, -154, 80, 30, 4);
  ink();
  g.strokeRoundedRect(-40, -154, 80, 30, 4);
  // roof with upturned eaves
  const roof = [
    { x: -130, y: -196 },
    { x: -110, y: -222 },
    { x: 0, y: -246 },
    { x: 110, y: -222 },
    { x: 130, y: -196 },
    { x: 100, y: -204 },
    { x: -100, y: -204 },
  ];
  g.fillStyle(color.go, 1);
  g.fillPoints(vec(roof), true);
  ink();
  g.strokePoints(vec(roof), true);
  return g;
}

/** Fallback enemy base: a purple war camp tent with banners. Origin at the bottom centre. */
function drawCamp(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const tent = [
    { x: -120, y: 0 },
    { x: 0, y: -190 },
    { x: 120, y: 0 },
  ];
  g.fillStyle(color.dich, 1);
  g.fillPoints(vec(tent), true);
  g.fillStyle(color.dichLo, 1);
  g.fillTriangle(0, -190, 120, 0, 30, 0);
  g.fillStyle(color.ink, 1);
  g.fillTriangle(-26, 0, 0, -70, 26, 0);
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokePoints(vec(tent), true);
  for (const x of [-150, 150]) {
    const dx = x < 0 ? 50 : -50; // banners point towards the tent
    g.lineStyle(stroke.main, color.ink, 1);
    g.lineBetween(x, 0, x, -230);
    g.fillStyle(color.dichHi, 1);
    g.fillTriangle(x, -230, x + dx, -214, x, -198);
    g.strokeTriangle(x, -230, x + dx, -214, x, -198);
  }
  return g;
}

function vec(points: Array<{ x: number; y: number }>): Phaser.Math.Vector2[] {
  return points.map((p) => new Phaser.Math.Vector2(p.x, p.y));
}
