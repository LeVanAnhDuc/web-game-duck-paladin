export type ArtGroup = "heroes" | "units" | "enemies";
export type ArtExt = "svg" | "png";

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
  /** Matching files whose id is not in content. */
  skipped: Array<{ source: string; reason: string }>;
}

const FILE = /^(heroes|units|enemies)\/([a-z0-9_]+)_full\.(svg|png)$/;

/**
 * Pure planning step of `pnpm art:import`. `fileNames` are paths relative to the incoming
 * folder. Non-matching files are ignored silently; matching files with an unknown id are
 * reported in `skipped`. When both png and svg exist for an id, png wins.
 */
export function planImport(fileNames: string[], contentIds: string[]): ImportPlan {
  const known = new Set(contentIds);
  const byId = new Map<string, ImportEntry>();
  const skipped: ImportPlan["skipped"] = [];
  for (const raw of fileNames) {
    const source = raw.replace(/\\/g, "/");
    const m = FILE.exec(source);
    if (!m) continue;
    const group = m[1] as ArtGroup;
    const id = m[2] as string;
    const ext = m[3] as ArtExt;
    if (!known.has(id)) {
      skipped.push({ source, reason: `id "${id}" is not in content` });
      continue;
    }
    const prev = byId.get(id);
    if (prev && !(prev.ext === "svg" && ext === "png")) continue;
    byId.set(id, {
      id,
      group,
      ext,
      source,
      dest: `${group}/${id}.${ext}`,
      facing: group === "enemies" ? "left" : "right",
    });
  }
  return { entries: [...byId.values()], skipped };
}
