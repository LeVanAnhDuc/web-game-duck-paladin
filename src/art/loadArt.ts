import type Phaser from "phaser";
import { content } from "../content";
import type { TerrainId } from "../core/types";
import { farArtId } from "./importPlan";
import { ART_MANIFEST, RIG_MANIFEST, SCENERY_ART } from "./manifest";
import { placeholderSvg } from "./placeholder";
import { terrainLayers } from "./terrain";
import { alphaBounds } from "./trim";

export const ART_SIZE = 256;

export const unitTextureKey = (id: string): string => `unit:${id}`;

/** base64 data URI for an svg string (Phaser's loader needs base64, not utf8 URIs). */
export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}

export type ArtRequest =
  | { kind: "file"; ext: "svg" | "png"; url: string }
  | { kind: "placeholder"; url: string };

/** Decide where the texture for `id` comes from. Never throws: unknown ids get a placeholder. */
export function artRequestFor(id: string): ArtRequest {
  const entry = ART_MANIFEST[id];
  if (entry) {
    return { kind: "file", ext: entry.ext, url: `${import.meta.env.BASE_URL}${entry.file}` };
  }
  const unit = content.units[id];
  const svg = unit
    ? placeholderSvg(id, unit.side, unit.unitClass)
    : placeholderSvg(id, "player", content.heroes[id] ? "hero" : "infantry");
  return { kind: "placeholder", url: svgDataUrl(svg) };
}

/** Texture key of a rig's atlas (`public/art/parts/<id>/atlas.png`); its frames are part names. */
export const rigAtlasKey = (id: string): string => `rig:${id}`;

/** The atlas to load for `id`'s skeletal rig; empty when it has no part sheet. */
export function rigPartRequests(id: string): Array<{ key: string; url: string }> {
  const rig = RIG_MANIFEST[id];
  if (!rig) return [];
  return [{ key: rigAtlasKey(id), url: `${import.meta.env.BASE_URL}${rig.atlas}` }];
}

/**
 * True once `id`'s atlas is loaded; adds a frame per part (named after it) the first time.
 * A failed file leaves the unit on its full-body art.
 */
export function ensureRigFrames(scene: Phaser.Scene, id: string): boolean {
  const rig = RIG_MANIFEST[id];
  const key = rigAtlasKey(id);
  if (!rig || !scene.textures.exists(key)) return false;
  const tex = scene.textures.get(key);
  for (const [part, p] of Object.entries(rig.parts)) if (!tex.has(part)) tex.add(part, 0, p.x, p.y, p.w, p.h);
  return true;
}

/**
 * Queue the textures for `ids` on the scene's loader (call inside preload, or before
 * `scene.load.start()`). Texture key is `unit:<id>`. SVGs are rasterised at 256x256, PNGs
 * are loaded as-is. Ids with a part sheet also get their rig atlas (`rig:<id>`); the
 * full-body art is still loaded (it sizes the rig and is the fallback). Cached keys are skipped.
 */
export function queueUnitArt(scene: Phaser.Scene, ids: string[]): void {
  for (const id of new Set(ids)) {
    for (const r of rigPartRequests(id)) if (!scene.textures.exists(r.key)) scene.load.image(r.key, r.url);
    const key = unitTextureKey(id);
    if (scene.textures.exists(key)) continue;
    const req = artRequestFor(id);
    if (req.kind === "file" && req.ext === "png") {
      scene.load.image(key, req.url);
    } else {
      scene.load.svg(key, req.url, { width: ART_SIZE, height: ART_SIZE });
    }
  }
}

/** Texture keys of the battle scenery. Art keys exist only when the art was queued. */
export const SCENERY_KEYS = {
  basePlayer: "scenery:base_player",
  baseEnemy: "scenery:base_enemy",
  farArt: (t: TerrainId): string => `scenery:${farArtId(t)}`,
  farCode: (t: TerrainId): string => `terrain:far:${t}`,
  groundCode: (t: TerrainId): string => `terrain:ground:${t}`,
} as const;

export interface SceneryRequest {
  key: string;
  url: string;
  ext: "svg" | "png";
  width: number;
  height: number;
}

const BASE_RASTER = 512;
const FAR_RASTER = { width: 1536, height: 768 };
const CODE_FAR = { width: 2048, height: 512 };
const CODE_GROUND = { width: 2048, height: 128 };

/**
 * What to load for a battle on terrain `t`: the code ground strip always, the code far
 * layer only as the fallback when there is no far-background art, plus the base and
 * far-background art that exists in the manifest.
 */
export function sceneryRequests(t: TerrainId): SceneryRequest[] {
  const { far, ground } = terrainLayers(t);
  const out: SceneryRequest[] = [
    { key: SCENERY_KEYS.groundCode(t), url: svgDataUrl(ground), ext: "svg", ...CODE_GROUND },
  ];
  if (!SCENERY_ART[farArtId(t)]) {
    out.push({ key: SCENERY_KEYS.farCode(t), url: svgDataUrl(far), ext: "svg", ...CODE_FAR });
  }
  const art = (id: string, key: string, size: { width: number; height: number }): void => {
    const e = SCENERY_ART[id];
    if (e) out.push({ key, url: `${import.meta.env.BASE_URL}${e.file}`, ext: e.ext, ...size });
  };
  art("base_player", SCENERY_KEYS.basePlayer, { width: BASE_RASTER, height: BASE_RASTER });
  art("base_enemy", SCENERY_KEYS.baseEnemy, { width: BASE_RASTER, height: BASE_RASTER });
  art(farArtId(t), SCENERY_KEYS.farArt(t), FAR_RASTER);
  return out;
}

export function queueSceneryArt(scene: Phaser.Scene, t: TerrainId): void {
  for (const r of sceneryRequests(t)) {
    if (scene.textures.exists(r.key)) continue;
    if (r.ext === "png") scene.load.image(r.key, r.url);
    else scene.load.svg(r.key, r.url, { width: r.width, height: r.height });
  }
}

export const TRIM_FRAME = "trim";

/**
 * Adds a frame named `trim` to the texture that crops its transparent margins (computed
 * once per texture from the pixels) and returns the frame name to draw with. Falls back to
 * the whole texture if the pixels cannot be read.
 */
export function trimmedFrame(scene: Phaser.Scene, key: string): string | undefined {
  const tex = scene.textures.get(key);
  if (tex.has(TRIM_FRAME)) return TRIM_FRAME;
  const src = tex.getSourceImage() as CanvasImageSource & { width: number; height: number };
  const w = src.width;
  const h = src.height;
  if (!w || !h) return undefined;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return undefined;
    ctx.drawImage(src, 0, 0);
    const b = alphaBounds(ctx.getImageData(0, 0, w, h).data, w, h);
    tex.add(TRIM_FRAME, 0, b.x, b.y, b.w, b.h);
    return TRIM_FRAME;
  } catch {
    return undefined;
  }
}
