import type Phaser from "phaser";
import { GAME_H, GAME_W } from "../../platform/device";
import { Ambient } from "./ambient";
import { AMB, ensureAmbientTextures, ensureHillsTexture } from "./textures";

const DEPTH = -1000;
/** Over a painting, clouds drift above the scene's UI layer (depth 0), faint. */
const PAINTED_CLOUD_DEPTH = 5;
const PAINTED_CLOUD_ALPHA = 0.35;

export interface BackdropOpts {
  seed: number;
  /** Screen bands the clouds drift in (each [top, bottom], with a cloud count): kept off the scene's text. */
  clouds: ReadonlyArray<readonly [number, number, number]>;
  /** Altitude band of the crane flights. */
  birds: readonly [number, number];
  /** Sun centre height (default 120): lower it where a top bar would cover it. */
  sunY?: number;
  /** Hills opacity (default 1): fainter where text sits over them. */
  hillsAlpha?: number;
  /**
   * A loaded painting to show instead of the code sky (FR-55: the Hub courtyard). It has its
   * own sky and hills, so the sun and hills go; the crane flights stay over it, and the clouds
   * drift faintly ABOVE the scene's UI (PAINTED_CLOUD_ALPHA) so they still show over a panel's
   * near-opaque paper. `onClouds` receives them so the scene can show them only where it has
   * room (the Hub: the empty band of the map).
   */
  painting?: string;
  onClouds?: (clouds: Phaser.GameObjects.Image[]) => void;
}

/**
 * The calm sky behind the title screen and the Hub: rolling hills along the foot, a sun with
 * a breathing glow, clouds drifting across and a crane flight now and then. Everything sits
 * under the scene's own UI (lowest depth, created first). Static under reduced motion.
 */
export function buildBackdrop(scene: Phaser.Scene, reduced: boolean, o: BackdropOpts): Ambient {
  ensureAmbientTextures(scene);
  ensureHillsTexture(scene, GAME_W);
  const amb = new Ambient(scene, reduced);
  if (o.painting) {
    // cover the canvas, cropping the painting's overflow evenly (it is 16:9 like the game)
    const img = scene.add.image(GAME_W / 2, GAME_H / 2, o.painting).setDepth(DEPTH).setScrollFactor(0);
    img.setScale(Math.max(GAME_W / img.width, GAME_H / img.height));
  } else {
    scene.add
      .image(0, GAME_H, AMB.hills)
      .setOrigin(0, 1)
      .setDepth(DEPTH)
      .setScrollFactor(0)
      .setAlpha(o.hillsAlpha ?? 1);
    amb.sun(GAME_W - 150, o.sunY ?? 120, 46, 0, DEPTH + 1);
  }
  const clouds = o.clouds.flatMap(([top, bottom, n], i) =>
    o.painting
      ? amb.clouds({ n, seed: o.seed + i * 31, yMin: top, yMax: bottom, depth: PAINTED_CLOUD_DEPTH, parallax: 0, alpha: PAINTED_CLOUD_ALPHA })
      : amb.clouds({ n, seed: o.seed + i * 31, yMin: top, yMax: bottom, depth: DEPTH + 2, parallax: 0 }),
  );
  o.onClouds?.(clouds);
  // a first crossing within a few seconds of opening, then one every ~17 s
  amb.birds({
    kind: "crane",
    seed: o.seed + 1,
    yMin: o.birds[0],
    yMax: o.birds[1],
    depth: DEPTH + 3,
    scale: 1.3,
    timing: { gapMs: 17_000, jitterMs: 3_000, durationMs: 14_000, chance: 1 },
  });
  return amb.start();
}
