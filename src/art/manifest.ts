import { content } from "../content";
import { GENERATED_ART } from "./manifest.generated";

export type Facing = "left" | "right";

export interface ArtEntry {
  /** Path under the site root, e.g. `art/units/danbinh.svg`. */
  file: string;
  ext: "svg" | "png";
  facing: Facing;
}

/** Only ids that have a file. Everything else falls back to a code placeholder. */
export const ART_MANIFEST: Record<string, ArtEntry> = GENERATED_ART;

/** Which way the art faces as drawn. Without a file: players face right, enemies left. */
export function artFacing(id: string): Facing {
  const entry = ART_MANIFEST[id];
  if (entry) return entry.facing;
  return content.units[id]?.side === "enemy" ? "left" : "right";
}
