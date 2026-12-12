import { content } from "../content";
import { GENERATED_ART, RIG_MANIFEST, UI_ART } from "./manifest.generated";

/**
 * The painted widget kit (panel frame, buttons, tabs, slots, ribbon, badge, bar) packed in
 * one atlas with measured 9-slice insets, plus the Hub backdrop; null when no UI art was
 * imported, and every widget is drawn in code (src/ui/uiArt.ts).
 */
export { UI_ART };
export type { GeneratedUiArt as UiArt, GeneratedUiPart as UiArtPart } from "./manifest.generated";

/**
 * Ids cut from an AI part sheet: template + per-part file, size and anchor. An id missing
 * here has no parts and keeps its full-body art.
 */
export { RIG_MANIFEST };
export type { GeneratedRig as RigEntry, GeneratedRigPart as RigPart } from "./manifest.generated";

export type Facing = "left" | "right";

export interface ArtEntry {
  /** Path under the site root, e.g. `art/units/danbinh.svg`. */
  file: string;
  ext: "svg" | "png";
  facing: Facing;
}

const pick = (groups: readonly string[]): Record<string, ArtEntry> =>
  Object.fromEntries(
    Object.entries(GENERATED_ART)
      .filter(([, e]) => groups.includes(e.group))
      .map(([id, e]) => [id, { file: e.file, ext: e.ext, facing: e.facing }]),
  );

/** Characters (content ids) that have a file. Everything else falls back to a code placeholder. */
export const ART_MANIFEST: Record<string, ArtEntry> = pick(["heroes", "units", "enemies"]);

/**
 * Scenery that has a file: bases (`base_player`, `base_enemy`) and far backgrounds
 * (`<terrain>_far`). A missing id means the scene draws it in code.
 */
export const SCENERY_ART: Record<string, ArtEntry> = pick(["bases", "backgrounds"]);

/** Which way the art faces as drawn. Without a file: players face right, enemies left. */
export function artFacing(id: string): Facing {
  const entry = ART_MANIFEST[id];
  if (entry) return entry.facing;
  return content.units[id]?.side === "enemy" ? "left" : "right";
}
