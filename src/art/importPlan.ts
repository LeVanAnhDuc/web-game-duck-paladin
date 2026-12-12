import type { TerrainId } from "../core/types";

export type ArtGroup = "heroes" | "units" | "enemies" | "bases" | "backgrounds";
export type ArtExt = "svg" | "png";

/** Groups whose ids are content unit/hero ids. */
export const CONTENT_GROUPS = ["heroes", "units", "enemies"] as const;
/** Scenery groups: their ids are allow-listed here, not taken from content. */
export const SCENERY_GROUPS = ["bases", "backgrounds"] as const;
export const ALL_GROUPS: readonly ArtGroup[] = [...CONTENT_GROUPS, ...SCENERY_GROUPS];

const TERRAINS: readonly TerrainId[] = ["village", "plain", "bamboo", "mountain", "river"];

export const BASE_IDS = ["base_player", "base_enemy"] as const;
export const farArtId = (t: TerrainId): string => `${t}_far`;
export const FAR_IDS: readonly string[] = TERRAINS.map(farArtId);

export interface ImportEntry {
  id: string;
  group: ArtGroup;
  ext: ArtExt;
  /** Path relative to the incoming folder, `/` separated. */
  source: string;
  /** Path relative to `public/art`, `/` separated. */
  dest: string;
  facing: "left" | "right";
}

export interface ImportPlan {
  entries: ImportEntry[];
  /** Matching files whose id is not allowed for their group. */
  skipped: Array<{ source: string; reason: string }>;
}

/** Characters and bases are `<id>_full.<ext>`; backgrounds are `<terrain>_far.<ext>`. */
const FILE = /^(?:(heroes|units|enemies|bases)\/([a-z0-9_]+)_full|(backgrounds)\/([a-z0-9]+_far))\.(svg|png)$/;
const DEST = /^(heroes|units|enemies|bases|backgrounds)\/([a-z0-9_]+)\.(svg|png)$/;

/**
 * Backgrounds keep their own painted sky; every other group loses its paper background so
 * the sprite sits on the battlefield.
 */
export function shouldStripBackground(group: ArtGroup): boolean {
  return group !== "backgrounds";
}

function allowedIds(contentIds: string[]): (group: ArtGroup, id: string) => boolean {
  const content = new Set(contentIds);
  const bases = new Set<string>(BASE_IDS);
  const fars = new Set(FAR_IDS);
  return (group, id) =>
    group === "bases" ? bases.has(id) : group === "backgrounds" ? fars.has(id) : content.has(id);
}

const facingFor = (group: ArtGroup, id: string): "left" | "right" =>
  group === "enemies" || id === "base_enemy" ? "left" : "right";

function entry(id: string, group: ArtGroup, ext: ArtExt, source: string): ImportEntry {
  return { id, group, ext, source, dest: `${group}/${id}.${ext}`, facing: facingFor(group, id) };
}

/**
 * Pure planning step of `pnpm art:import`. `fileNames` are paths relative to the incoming
 * folder. Non-matching files are ignored silently; matching files with an id that is not
 * allowed for their group (content ids, or the scenery allow-list) are reported in
 * `skipped`. When both png and svg exist for an id, png wins.
 */
export function planImport(fileNames: string[], contentIds: string[]): ImportPlan {
  const allowed = allowedIds(contentIds);
  const byId = new Map<string, ImportEntry>();
  const skipped: ImportPlan["skipped"] = [];
  for (const raw of fileNames) {
    const source = raw.replace(/\\/g, "/");
    const m = FILE.exec(source);
    if (!m) continue;
    const group = (m[1] ?? m[3]) as ArtGroup;
    const id = (m[2] ?? m[4]) as string;
    const ext = m[5] as ArtExt;
    if (!allowed(group, id)) {
      skipped.push({
        source,
        reason: CONTENT_GROUPS.includes(group as (typeof CONTENT_GROUPS)[number])
          ? `id "${id}" is not in content`
          : `id "${id}" is not an allowed ${group} id`,
      });
      continue;
    }
    const prev = byId.get(id);
    if (prev && !(prev.ext === "svg" && ext === "png")) continue;
    byId.set(id, entry(id, group, ext, source));
  }
  return { entries: [...byId.values()], skipped };
}

/**
 * Builds manifest entries from what is actually present in public/art (paths relative to it).
 * Ids not allowed for their group are ignored; png wins over svg for the same id.
 */
export function manifestFromFiles(present: string[], contentIds: string[]): ImportEntry[] {
  const allowed = allowedIds(contentIds);
  const byId = new Map<string, ImportEntry>();
  for (const raw of present) {
    const dest = raw.replace(/\\/g, "/");
    const m = DEST.exec(dest);
    if (!m) continue;
    const group = m[1] as ArtGroup;
    const id = m[2] as string;
    const ext = m[3] as ArtExt;
    if (!allowed(group, id)) continue;
    const prev = byId.get(id);
    if (prev && !(prev.ext === "svg" && ext === "png")) continue;
    byId.set(id, { ...entry(id, group, ext, dest), source: dest });
  }
  return [...byId.values()];
}

/** Files in `present` that an imported entry supersedes (same id, other extension). */
export function staleFiles(present: string[], imported: ImportEntry[]): string[] {
  const wanted = new Set(imported.map((e) => e.dest));
  const ids = new Set(imported.map((e) => `${e.group}/${e.id}`));
  return present
    .map((p) => p.replace(/\\/g, "/"))
    .filter((p) => {
      const m = DEST.exec(p);
      return !!m && ids.has(`${m[1]}/${m[2]}`) && !wanted.has(p);
    });
}
