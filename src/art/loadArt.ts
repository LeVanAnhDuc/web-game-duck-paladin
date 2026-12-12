import type Phaser from "phaser";
import { content } from "../content";
import { ART_MANIFEST } from "./manifest";
import { placeholderSvg } from "./placeholder";

export const ART_SIZE = 256;

export const unitTextureKey = (id: string): string => `unit:${id}`;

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
  return { kind: "placeholder", url: `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}` };
}

/**
 * Queue the textures for `ids` on the scene's loader (call inside preload, or before
 * `scene.load.start()`). Texture key is `unit:<id>`. SVGs are rasterised at 256x256, PNGs
 * are loaded as-is. Ids already in the texture cache are skipped.
 */
export function queueUnitArt(scene: Phaser.Scene, ids: string[]): void {
  for (const id of new Set(ids)) {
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
