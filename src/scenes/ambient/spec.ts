import type { TerrainId } from "../../core/types";

/** What lives in a terrain's sky and on its horizon. Positions are in far-tile pixels. */
export interface AmbientSpec {
  /** Drifting clouds in front of the far layer (on top of any painted ones). */
  clouds: number;
  /** Who crosses the sky now and then: Dong Ho cranes, or swallows under the bamboo. */
  birds: "crane" | "swallow";
  /** Swaying plants along the back edge of the lane, `gap` px apart (reeds: the river's near bank). */
  sway: { kind: "grass" | "sprig" | "reed"; gap: number } | null;
  /** Leaves drifting down through the view. */
  leaves: number;
  /** Kitchen smoke columns rising over the far roofs (code tile / painted tile). */
  smoke: { code: ReadonlyArray<readonly [number, number]>; art: ReadonlyArray<readonly [number, number]> } | null;
  /**
   * Waving pennants on the painted far art, one entry per painted pennant (texture px of the
   * 1536 x 768 raster): [hinge x, hinge y, length, droop angle in rad, cloth height]. The hinge is
   * where the painted cloth meets its pole; a red streamer of that length and height is laid over
   * the painted cloth and flutters there, so the painted flag itself seems to wave (no second flag).
   * Painted art only, the code tile has none.
   */
  flags: { art: ReadonlyArray<readonly [number, number, number, number, number]> } | null;
  /** Lanterns on a pole just behind the player gate. */
  lanterns: boolean;
  /** Mist bands drifting across the valley, at these screen heights. */
  mist: readonly number[];
  /** Moving ripples and glints on the far water: band top and bottom in code-tile px. */
  water: { top: number; bottom: number } | null;
  /** The painted sun of the code tile (x, y, r), which gets a breathing glow. */
  sun: { x: number; y: number; r: number } | null;
  /**
   * The sun painted in the terrain's far art (texture px of that imported file: plain_far is
   * 1536 x 768), which gets the glow instead. Left out, a terrain with a `sun` adds its own over
   * the painted art; `null` means the painted sky has its own light and gets no sun at all.
   */
  artSun?: { x: number; y: number; r: number } | null;
}

/** Sun positions mirror src/art/terrain.ts (the code far layer). */
export const AMBIENT: Record<TerrainId, AmbientSpec> = {
  village: {
    clouds: 4,
    birds: "crane",
    sway: { kind: "grass", gap: 170 },
    leaves: 0,
    smoke: {
      code: [
        [460, 360],
        [1090, 352],
        [1720, 360],
      ],
      // texture px of village_far (1536 x 768 raster), just over two roof ridges
      art: [
        [566, 455],
        [280, 468],
      ],
    },
    flags: null,
    lanterns: true,
    mist: [],
    water: null,
    sun: { x: 1500, y: 120, r: 52 },
  },
  plain: {
    clouds: 5,
    birds: "crane",
    sway: { kind: "grass", gap: 120 },
    leaves: 0,
    smoke: null,
    flags: null,
    lanterns: false,
    mist: [],
    water: null,
    sun: { x: 540, y: 130, r: 64 },
    artSun: { x: 628, y: 191, r: 116 },
  },
  bamboo: {
    // the grove hides the sky: no clouds, no sun
    clouds: 0,
    birds: "swallow",
    sway: { kind: "sprig", gap: 210 },
    leaves: 9,
    smoke: null,
    flags: null,
    lanterns: false,
    mist: [],
    water: null,
    sun: null,
  },
  mountain: {
    clouds: 4,
    birds: "crane",
    sway: { kind: "grass", gap: 230 },
    leaves: 0,
    smoke: null,
    flags: null,
    lanterns: false,
    mist: [318, 372, 430],
    water: null,
    sun: { x: 1700, y: 110, r: 48 },
  },
  river: {
    clouds: 4,
    birds: "crane",
    sway: { kind: "reed", gap: 260 },
    leaves: 0,
    smoke: null,
    flags: null,
    lanterns: false,
    mist: [],
    water: { top: 342, bottom: 512 },
    sun: { x: 400, y: 120, r: 50 },
    // river_far (1344 x 756) paints no sun: its pale sky is lit evenly, and a sun laid over the
    // painted clouds would sit on one copy of a tile whose vanishing point repeats
    artSun: null,
  },
  citadel: {
    clouds: 4,
    birds: "crane",
    sway: null,
    leaves: 0,
    smoke: null,
    // painted pennants on the three tower tops of citadel_far (1536 x 768, hand-measured on the red
    // fill and its ink edge): pole-top hinge, cloth length to the swallow-tail tip, droop, cloth height
    flags: {
      art: [
        [114, 233, 84, 0.17, 18],
        [739, 206, 88, 0.19, 22],
        [1439, 225, 77, 0.22, 20],
      ],
    },
    lanterns: false,
    mist: [],
    water: null,
    sun: null,
  },
};

/** Ceiling on scenery objects per battle (sprites + tile sprites), whatever the terrain. */
export const AMBIENT_CAP = 64;

/** Seeded flight timing: a crossing every ~26 s on average, never two at once. */
export const FLIGHT = {
  crane: { gapMs: 22_000, jitterMs: 6_000, durationMs: 15_000, chance: 0.85 },
  swallow: { gapMs: 14_000, jitterMs: 4_000, durationMs: 7_000, chance: 0.9 },
} as const;

/** Birds in one flight: cranes fly as a small V, swallows as a pair. */
export const FLOCK = { crane: 3, swallow: 2 } as const;

/**
 * How many scenery objects a terrain makes over a lane `worldW` px wide: the cap the battle
 * scenery must stay under (checked by the unit test for the longest stage).
 */
export function ambientCount(spec: AmbientSpec, worldW: number, farCopies: number, hasArt: boolean): number {
  const sway = spec.sway ? Math.ceil(worldW / spec.sway.gap) : 0;
  const smoke = spec.smoke ? (hasArt ? spec.smoke.art : spec.smoke.code).length * PUFFS * farCopies : 0;
  return (
    spec.clouds +
    FLOCK[spec.birds] +
    sway +
    spec.leaves +
    smoke +
    (spec.flags && hasArt ? spec.flags.art.length * farCopies : 0) +
    (spec.lanterns ? 3 : 0) +
    spec.mist.length +
    (spec.water && !hasArt ? 1 + GLINTS : 0) +
    // a glow per code-tile copy or painted sun, our own sun + glow over painted art without one,
    // nothing over painted art whose sky has its own light
    (spec.sun ? (!hasArt || spec.artSun ? farCopies : spec.artSun === null ? 0 : 2) : 0)
  );
}

/** Puffs per smoke column and glints on the far water. */
export const PUFFS = 4;
export const GLINTS = 8;
