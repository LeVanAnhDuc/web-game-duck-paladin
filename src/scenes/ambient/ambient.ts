import type Phaser from "phaser";
import { GAME_W } from "../../platform/device";
import { FLIGHT, FLOCK } from "./spec";
import {
  driftX,
  fallAt,
  flicker,
  flightAt,
  hash01,
  newFall,
  newFlight,
  newPuff,
  pulse,
  puffAt,
  sway,
  wrap,
  type FlightOpts,
} from "./schedule";
import { AMB, POLE } from "./textures";

/** One animated piece of scenery: a pose for any clock time, and a still pose for reduced motion. */
interface Mover {
  update(t: number, camX: number): void;
  rest(): void;
}

type SceneryObject = Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite;

declare global {
  interface Window {
    /** DEV only: the live scenery per scene key, for the e2e reduced-motion check and the console. */
    __duckScenery?: Record<string, { objects: () => number; reduced: () => boolean; poses: () => number[] }>;
  }
}

/**
 * The animated scenery of one scene: a fixed set of images made up front, posed every frame
 * from the scene clock by the pure functions in ./schedule (no per-frame allocation, no
 * spawning). One `update` per frame drives all of it. Under reduced motion every piece takes
 * a still pose once (birds and leaves hide) and `update` does nothing.
 */
export class Ambient {
  private readonly movers: Mover[] = [];
  private readonly objects: SceneryObject[] = [];
  private t0 = -1;

  constructor(
    private readonly scene: Phaser.Scene,
    private reduced: boolean,
  ) {
    if (import.meta.env.DEV) {
      const key = scene.scene.key;
      window.__duckScenery = { ...window.__duckScenery, [key]: this.probe() };
      scene.events.once("shutdown", () => {
        if (window.__duckScenery?.[key]) delete window.__duckScenery[key];
      });
    }
    scene.events.once("shutdown", () => this.destroy());
  }

  get size(): number {
    return this.objects.length;
  }

  /** Call once every piece is added: poses the scenery for the first frame. */
  start(): this {
    if (this.reduced) for (const m of this.movers) m.rest();
    else for (const m of this.movers) m.update(0, 0);
    return this;
  }

  /** Scene clock in ms and the main camera's scrollX. Times are measured from the first call. */
  update(time: number, camX: number): void {
    if (this.reduced) return;
    if (this.t0 < 0) this.t0 = time;
    const t = time - this.t0;
    for (const m of this.movers) m.update(t, camX);
  }

  /** Applies a changed reduced-motion setting (the Hub's settings tab). */
  setReduced(reduced: boolean): void {
    if (reduced === this.reduced) return;
    this.reduced = reduced;
    if (reduced) for (const m of this.movers) m.rest();
  }

  destroy(): void {
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
    this.movers.length = 0;
  }

  private img(x: number, y: number, key: string, depth: number, scrollX = 0): Phaser.GameObjects.Image {
    const o = this.scene.add.image(x, y, key).setDepth(depth).setScrollFactor(scrollX, scrollX === 0 ? 0 : 1);
    this.objects.push(o);
    return o;
  }

  private mover(update: Mover["update"], rest: Mover["rest"] = () => update(0, 0)): void {
    this.movers.push({ update, rest });
  }

  private probe(): { objects: () => number; reduced: () => boolean; poses: () => number[] } {
    return {
      objects: () => this.objects.length,
      reduced: () => this.reduced,
      poses: () =>
        this.objects.flatMap((o) => [
          Math.round(o.x * 10) / 10,
          Math.round(o.y * 10) / 10,
          Math.round(o.rotation * 1000) / 1000,
          Math.round(o.alpha * 100) / 100,
          o.visible ? 1 : 0,
          "tilePositionX" in o ? Math.round(o.tilePositionX * 10) / 10 : 0,
        ]),
    };
  }

  /** Clouds drifting right on screen; `parallax` shifts them a little against the camera. */
  clouds(o: { n: number; seed: number; yMin: number; yMax: number; depth: number; parallax: number; scale?: number; alpha?: number }): Phaser.GameObjects.Image[] {
    const out: Phaser.GameObjects.Image[] = [];
    const margin = 140;
    const span = GAME_W + margin * 2;
    for (let i = 0; i < o.n; i++) {
      const base = ((i + hash01(o.seed, i) * 0.6) / o.n) * span;
      const y = o.yMin + (o.yMax - o.yMin) * hash01(o.seed, i + 50);
      const speed = 5 + 6 * hash01(o.seed, i + 100);
      const s = (o.scale ?? 1) * (0.7 + 0.45 * hash01(o.seed, i + 150));
      const cloud = this.img(0, y, AMB.cloud, o.depth).setScale(s).setFlipX(hash01(o.seed, i + 200) < 0.5).setAlpha(o.alpha ?? 1);
      out.push(cloud);
      this.mover((t, camX) => {
        cloud.x = driftX(t, base, speed, span, margin, camX, o.parallax);
      });
    }
    return out;
  }

  /** A flight of cranes (a small V) or swallows (a pair) crossing the sky now and then. */
  birds(o: { kind: "crane" | "swallow"; seed: number; yMin: number; yMax: number; depth: number; scale?: number; timing?: Partial<FlightOpts> }): void {
    const opts: FlightOpts = { ...FLIGHT[o.kind], yMin: o.yMin, yMax: o.yMax, ...o.timing };
    const frames = AMB[o.kind];
    const flapMs = o.kind === "crane" ? 280 : 110;
    const k = o.scale ?? 1;
    const gap = (o.kind === "crane" ? 40 : 22) * k;
    const n = FLOCK[o.kind];
    const flight = newFlight();
    const birds: Phaser.GameObjects.Image[] = [];
    const shown: number[] = [];
    for (let j = 0; j < n; j++) {
      birds.push(this.img(-200, 0, frames[0], o.depth).setVisible(false).setScale(k * (o.kind === "crane" ? 0.9 - j * 0.06 : 1)));
      shown.push(0);
    }
    const travel = GAME_W + 320;
    this.mover(
      (t) => {
        flightAt(t, o.seed, opts, flight);
        for (let j = 0; j < n; j++) {
          const b = birds[j]!;
          if (!flight.active) {
            b.visible = false;
            continue;
          }
          const rank = Math.ceil(j / 2);
          const side = j % 2 === 1 ? -1 : 1;
          const lead = -160 + flight.progress * travel;
          const x = flight.dir === 1 ? lead : GAME_W - lead;
          b.visible = true;
          b.x = x - flight.dir * rank * gap;
          b.y = flight.y + side * rank * gap * 0.45 + sway(t, 2400, 6, j);
          b.flipX = flight.dir === -1;
          const f = Math.floor(t / flapMs + j * 0.5) % 2;
          if (f !== shown[j]) {
            shown[j] = f;
            b.setTexture(frames[f]!);
          }
        }
      },
      () => {
        for (const b of birds) b.visible = false;
      },
    );
  }

  /** A soft glow breathing over a sun at (x, y) of a layer that scrolls at `factor`. */
  sunGlow(x: number, y: number, r: number, factor: number, depth: number, phase = 0): void {
    const glow = this.img(x, y, AMB.glow, depth, factor);
    const base = (r * 2.8) / 160;
    this.mover((t) => {
      glow.setScale(base * pulse(t, 5200, 0.94, 1.08, phase));
      glow.alpha = pulse(t, 5200, 0.65, 1, phase);
    });
  }

  /** A painted sun of our own (for backdrops without one) plus its glow. */
  sun(x: number, y: number, r: number, factor: number, depth: number): void {
    this.img(x, y, AMB.sun, depth, factor).setScale((r * 2) / 92);
    this.sunGlow(x, y, r, factor, depth + 0.5);
  }

  /** Plants along [x0, x1] at height y that sway in a wind wave travelling left to right. */
  swayRow(o: { key: string; x0: number; x1: number; gap: number; y: number; depth: number; factor: number; seed: number; amp: number; scale?: number }): void {
    for (let x = o.x0, i = 0; x < o.x1; x += o.gap, i++) {
      const px = x + (hash01(o.seed, i) - 0.5) * o.gap * 0.5;
      const plant = this.img(px, o.y, o.key, o.depth, o.factor)
        .setOrigin(0.5, 1)
        .setScale((o.scale ?? 1) * (0.8 + 0.4 * hash01(o.seed, i + 300)))
        .setFlipX(hash01(o.seed, i + 600) < 0.5);
      const period = 2600 + 1200 * hash01(o.seed, i + 900);
      const phase = -px * 0.004;
      this.mover((t) => {
        plant.rotation = sway(t, period, o.amp, phase) + sway(t, 9000, o.amp * 0.5, phase * 0.5);
      });
    }
  }

  /** Leaves drifting down through the view (hidden under reduced motion). */
  leaves(o: { n: number; seed: number; top: number; bottom: number; depth: number; parallax: number }): void {
    const fall = newFall();
    const span = GAME_W + 120;
    for (let i = 0; i < o.n; i++) {
      const leaf = this.img(0, 0, AMB.leaf, o.depth).setScale(0.9 + 0.5 * hash01(o.seed, i + 40));
      this.mover(
        (t, camX) => {
          fallAt(t, o.seed, i, span, o.top, o.bottom, fall);
          leaf.visible = true;
          leaf.x = wrap(fall.x - camX * o.parallax, span) - 60;
          leaf.y = fall.y;
          leaf.rotation = fall.rot;
          leaf.alpha = fall.alpha;
        },
        () => {
          leaf.visible = false;
        },
      );
    }
  }

  /** Kitchen smoke: `puffs` sprites per source rise in turn on a layer scrolling at `factor`. */
  smoke(sources: ReadonlyArray<{ x: number; y: number }>, puffs: number, factor: number, depth: number): void {
    const p = newPuff();
    sources.forEach((src, s) => {
      const phase = hash01(17, s);
      for (let k = 0; k < puffs; k++) {
        const puff = this.img(src.x, src.y, AMB.puff, depth, factor);
        this.mover((t) => {
          puffAt(t, k, puffs, 6400, 120, phase, p);
          puff.x = src.x + p.dx;
          puff.y = src.y + p.dy;
          puff.setScale(p.scale);
          puff.alpha = p.alpha;
        });
      }
    });
  }

  /**
   * Pennants fluttering on a layer scrolling at `factor`: a red streamer laid over each painted
   * pennant, hinged at the pole top, the painted cloth's length and height, drooping like it. It
   * swings in a wind wave, so the painted flag itself looks like it waves. Still under reduced motion.
   */
  flags(
    hinges: ReadonlyArray<{ x: number; y: number; len: number; droop: number; h: number; flip: boolean }>,
    factor: number,
    depth: number,
  ): void {
    hinges.forEach((hinge, i) => {
      // on a mirrored far tile the pennant points left: hinge on the streamer's right edge
      const dir = hinge.flip ? -1 : 1;
      // the streamer texture is 38 px of cloth long and 8 px tall at its hinge
      const sx = hinge.len / 38;
      const sy = hinge.h / 8;
      const flag = this.img(hinge.x, hinge.y, AMB.streamer, depth, factor).setOrigin(hinge.flip ? 1 : 0, 0.5).setScale(sx, sy).setFlipX(hinge.flip);
      const phase = hash01(23, i) * Math.PI * 2;
      this.mover(
        (t) => {
          flag.rotation = dir * (hinge.droop + sway(t, 1500, 0.12, phase) + sway(t, 620, 0.05, phase * 2));
          flag.scaleX = sx * (1 + sway(t, 1500, 0.08, phase + 1.2));
        },
        () => {
          flag.rotation = dir * hinge.droop;
          flag.scaleX = sx;
        },
      );
    });
  }

  /** Long mist bands drifting slowly across the view at screen heights `ys`. */
  mist(ys: readonly number[], seed: number, depth: number, parallax: number): void {
    const margin = 450;
    const span = GAME_W + margin * 2;
    ys.forEach((y, i) => {
      const band = this.img(0, y, AMB.mist, depth).setScale(1.7, 1.2);
      const base = hash01(seed, i) * span;
      const speed = 4 + 4 * hash01(seed, i + 10);
      const dir = i % 2 === 0 ? 1 : -1;
      this.mover((t, camX) => {
        band.x = driftX(dir * t, base, speed, span, margin, camX, parallax);
        band.alpha = pulse(t, 11000, 0.55, 1, i * 2);
      });
    });
  }

  /** Ripples scrolling over a water band, with glints that wink on and off. */
  water(o: { x0: number; width: number; top: number; bottom: number; factor: number; depth: number; seed: number; glints: number; glintX0: number; glintW: number }): void {
    const band = this.scene.add
      .tileSprite(o.x0, o.top, o.width, o.bottom - o.top, AMB.ripple)
      .setOrigin(0, 0)
      .setScrollFactor(o.factor, 1)
      .setDepth(o.depth)
      .setAlpha(0.6);
    this.objects.push(band);
    this.mover((t) => {
      band.tilePositionX = -t * 0.014;
      band.tilePositionY = sway(t, 7000, 3);
    });
    for (let i = 0; i < o.glints; i++) {
      const x = o.glintX0 + hash01(o.seed, i) * o.glintW;
      const y = o.top + 12 + hash01(o.seed, i + 20) * (o.bottom - o.top - 60);
      const glint = this.img(x, y, AMB.glint, o.depth + 0.5, o.factor);
      const period = 2200 + 1800 * hash01(o.seed, i + 40);
      this.mover(
        (t) => {
          const s = Math.sin((t / period) * Math.PI * 2 + i * 1.7);
          glint.alpha = s > 0 ? s * s * s : 0;
          glint.scaleX = 0.6 + 0.6 * Math.max(0, s);
        },
        () => {
          glint.alpha = 0.6;
          glint.scaleX = 1;
        },
      );
    }
  }

  /** A bamboo pole with two red lanterns that sway and flicker, standing at (x, groundY). */
  lanterns(x: number, groundY: number, depth: number): void {
    // the pole's centre stands at x; the arm runs right from it and both lanterns hang under it
    const pole = this.img(x, groundY, AMB.pole, depth, 1);
    pole.setOrigin(POLE.x / pole.width, 1);
    const armY = groundY - pole.height + POLE.armY;
    [20, 40].forEach((dx, i) => {
      const lamp = this.img(x + dx, armY, AMB.lantern, depth + 0.1, 1).setOrigin(0.5, 0);
      this.mover((t) => {
        lamp.rotation = sway(t, 3100 + i * 500, 0.07, i * 1.3);
        const v = flicker(t, i * 2.1);
        const gb = Math.round(255 * v);
        lamp.setTint((255 << 16) | (Math.round(gb * 0.97) << 8) | Math.round(gb * 0.85));
      });
    });
  }
}
