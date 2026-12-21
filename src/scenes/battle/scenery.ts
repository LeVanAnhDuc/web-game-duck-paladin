import type Phaser from "phaser";
import type { TerrainId } from "../../core/types";
import { Ambient } from "../ambient/ambient";
import { AMBIENT, GLINTS, PUFFS } from "../ambient/spec";
import { AMB, ensureAmbientTextures } from "../ambient/textures";
import { GAME_W } from "../../platform/device";
import { GROUND_Y } from "./layout";

/** How the far layer was laid out (BattleWorld.drawFar), so the scenery can sit on it. */
export interface FarInfo {
  hasArt: boolean;
  /** Scale of the far texture on screen and its scaled tile width. */
  scale: number;
  tileW: number;
  tiles: ReadonlyArray<{ x: number; flip: boolean }>;
  factor: number;
}

/** Depths between the far layer (-100) and the ground strip (-50), plus the plants in front of it. */
const DEPTH = { sun: -96, cloud: -94, mist: -93, smoke: -92, flag: -92, water: -91, bank: -89, bird: -88, plant: -45, leaf: -44 } as const;

/** The screen band of sky left between the HUD's top bar and the far horizon. */
const SKY = { top: 118, bottom: 250 } as const;

/** Where our own sun sits over painted far art (which has none): high on the right, clear of the HUD. */
const ART_SUN_X = 1010;

/**
 * The battle's animated scenery for terrain `t` (AMBIENT spec), on top of whichever far
 * layer is showing: painted art or the code tile. Nothing touches the far layer's pixels;
 * pieces sit at the far layer's scroll factor where they belong to it (sun, smoke, water,
 * reeds), on the ground plane (plants, lanterns), or on screen (clouds, birds, mist, leaves).
 */
export function buildBattleScenery(
  scene: Phaser.Scene,
  t: TerrainId,
  far: FarInfo | null,
  bounds: { x: number; width: number },
  reduced: boolean,
): Ambient {
  ensureAmbientTextures(scene);
  const spec = AMBIENT[t];
  const amb = new Ambient(scene, reduced);
  const seed = t.length * 977 + t.charCodeAt(0);
  const factor = reduced ? 0 : (far?.factor ?? 0);

  // a point of one far tile (texture pixels) on every tile copy, mirrored on flipped copies
  const onTiles = (px: number, py: number, out: Array<{ x: number; y: number }>): void => {
    if (!far) return;
    for (const tile of far.tiles) {
      const lx = tile.flip ? far.tileW - px * far.scale : px * far.scale;
      out.push({ x: tile.x + lx, y: py * far.scale });
    }
  };

  if (spec.sun && far) {
    // glow over the painted sun of whichever far layer shows; painted art without one gets ours,
    // unless its spec says the painted sky has its own light (artSun: null)
    const painted = far.hasArt ? spec.artSun : spec.sun;
    if (painted) {
      const suns: Array<{ x: number; y: number }> = [];
      onTiles(painted.x, painted.y, suns);
      suns.forEach((p, i) => amb.sunGlow(p.x, p.y, painted.r * far.scale, factor, DEPTH.sun, i));
    } else if (painted === undefined) {
      amb.sun(ART_SUN_X, 168, 34, reduced ? 0 : 0.06, DEPTH.sun);
    }
  }
  amb.clouds({ n: spec.clouds, seed, yMin: SKY.top, yMax: SKY.bottom - 40, depth: DEPTH.cloud, parallax: reduced ? 0 : 0.12, scale: 0.8 });
  amb.mist(spec.mist, seed + 1, DEPTH.mist, reduced ? 0 : 0.2);

  if (spec.smoke && far) {
    const srcs: Array<{ x: number; y: number }> = [];
    for (const [x, y] of far.hasArt ? spec.smoke.art : spec.smoke.code) onTiles(x, y, srcs);
    amb.smoke(srcs, PUFFS, factor, DEPTH.smoke);
  }

  if (spec.flags && far?.hasArt) {
    const tips: Array<{ x: number; y: number; len: number; droop: number; h: number; flip: boolean }> = [];
    for (const [x, y, len, droop, h] of spec.flags.art) {
      for (const tile of far.tiles) {
        tips.push({
          x: tile.x + (tile.flip ? far.tileW - x * far.scale : x * far.scale),
          y: y * far.scale,
          len: len * far.scale,
          droop,
          h: h * far.scale,
          flip: tile.flip,
        });
      }
    }
    amb.flags(tips, factor, DEPTH.flag);
  }

  if (spec.water && far && !far.hasArt) {
    const first = far.tiles[0]?.x ?? 0;
    const width = far.tiles.length * far.tileW;
    const top = spec.water.top * far.scale;
    amb.water({
      x0: first,
      width,
      top,
      bottom: GROUND_Y - 20,
      factor,
      depth: DEPTH.water,
      seed: seed + 2,
      glints: GLINTS,
      glintX0: bounds.x * factor,
      glintW: (bounds.width - GAME_W) * factor + GAME_W,
    });
  }

  if (spec.sway) {
    if (spec.sway.kind === "reed") {
      // reeds stand at the far bank's waterline, on the far layer
      const y = (spec.water?.top ?? 342) * (far?.scale ?? 1) + 6;
      const x0 = bounds.x * factor;
      const x1 = x0 + (bounds.width - GAME_W) * factor + GAME_W;
      amb.swayRow({ key: AMB.reed, x0, x1, gap: spec.sway.gap, y, depth: DEPTH.bank, factor, seed: seed + 3, amp: 0.07, scale: 0.8 });
    } else {
      const key = spec.sway.kind === "sprig" ? AMB.sprig : AMB.grass;
      amb.swayRow({
        key,
        x0: bounds.x + 40,
        x1: bounds.x + bounds.width,
        gap: spec.sway.gap,
        y: GROUND_Y - 22,
        depth: DEPTH.plant,
        factor: 1,
        seed: seed + 3,
        amp: spec.sway.kind === "sprig" ? 0.06 : 0.1,
      });
    }
  }

  if (spec.lanterns) amb.lanterns(150, GROUND_Y - 22, DEPTH.plant);
  amb.leaves({ n: spec.leaves, seed: seed + 4, top: SKY.top, bottom: GROUND_Y - 30, depth: DEPTH.leaf, parallax: 0.5 });
  amb.birds({ kind: spec.birds, seed: seed + 5, yMin: SKY.top + 20, yMax: SKY.bottom, depth: DEPTH.bird });
  return amb.start();
}
