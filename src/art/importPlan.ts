import type { TerrainId } from "../core/types";
import type { Anchor } from "./rig/slice";
import { SHEET_COLS, SHEET_ROWS, TEMPLATE_PARTS, declaredTemplate, type RigTemplate } from "./rig/templates";

export type ArtGroup = "heroes" | "units" | "enemies" | "bases" | "backgrounds";
export type ArtExt = "svg" | "png";

/** Groups whose ids are content unit/hero ids. */
export const CONTENT_GROUPS = ["heroes", "units", "enemies"] as const;
/** Scenery groups: their ids are allow-listed here, not taken from content. */
export const SCENERY_GROUPS = ["bases", "backgrounds"] as const;
export const ALL_GROUPS: readonly ArtGroup[] = [...CONTENT_GROUPS, ...SCENERY_GROUPS];

/** Every terrain with far-layer art or a thumbnail; one list so a new TerrainId is added in one place. */
export const TERRAINS: readonly TerrainId[] = ["village", "plain", "bamboo", "mountain", "river", "citadel"];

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
  /** `undeclared`: a part sheet whose id has no template yet — the import fails on it. */
  skipped: Array<{ source: string; reason: string; undeclared?: true }>;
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

/** One AI part sheet to slice: `parts/<id>_parts.png`, plus `parts/<id>_rig.json` if present. */
export interface PartsEntry {
  id: string;
  template: RigTemplate;
  /** Path relative to the incoming folder, `/` separated. */
  sheet: string;
  /** Optional anchor override file, relative to the incoming folder. */
  rig?: string;
  /** Output folder relative to `public/art`; rewritten whole on import. */
  destDir: string;
}

const PARTS_FILE = /^parts\/([a-z0-9_]+)_(parts\.png|rig\.json)$/;

/**
 * Plans the `parts` group: one entry per content id that has a sheet and a declared template. A rig override without
 * a sheet does nothing (the already-imported parts keep their anchors until the sheet returns).
 */
export function planParts(
  fileNames: string[],
  contentIds: string[],
): { entries: PartsEntry[]; skipped: ImportPlan["skipped"] } {
  const content = new Set(contentIds);
  const sheets: string[] = [];
  const rigs = new Map<string, string>();
  const skipped: ImportPlan["skipped"] = [];
  for (const raw of fileNames) {
    const source = raw.replace(/\\/g, "/");
    const m = PARTS_FILE.exec(source);
    if (!m) continue;
    const id = m[1] as string;
    if (m[2] === "rig.json") {
      rigs.set(id, source);
      continue;
    }
    if (!content.has(id)) {
      skipped.push({ source, reason: `id "${id}" is not in content` });
      continue;
    }
    if (!declaredTemplate(id)) {
      // no silent humanoid fallback: a beast cut as a humanoid comes out broken
      skipped.push({ source, reason: `id "${id}" has no template declared in src/art/rig/templates.ts`, undeclared: true });
      continue;
    }
    sheets.push(source);
  }
  const entries = sheets.map((sheet): PartsEntry => {
    const id = (PARTS_FILE.exec(sheet) as RegExpExecArray)[1] as string;
    const rig = rigs.get(id);
    return { id, template: declaredTemplate(id)!, sheet, ...(rig ? { rig } : {}), destDir: `parts/${id}` };
  });
  return { entries, skipped };
}

export interface RigOverride {
  anchors: Record<string, Anchor>;
  /** Parts whose enclosed paper-white areas are white cloth, not gaps to clear. */
  keepWhite: string[];
  /** Cell remap for a sheet drawn out of order: part -> [col, row], 0-based. */
  cells: Record<string, [number, number]>;
  /**
   * Degrees a part is drawn turned from the contract (limb hanging down, joint on top), e.g.
   * -90 for a forearm drawn pointing forward. The rig turns it back.
   */
  rotate: Record<string, number>;
  /** Size tweak of a part on the rig (1 = as sliced), for matching the full-body art. */
  scale: Record<string, number>;
}

/**
 * Reads `<id>_rig.json`:
 * `{ "anchors": { "<part>": [ax, ay] }, "keepWhite": ["<part>"], "cells": { "<part>": [col, row] },
 *    "rotate": { "<part>": deg }, "scale": { "<part>": factor } }`, anchors 0..1 of the part
 * image, every key optional. Throws naming the bad key so a typo is not silently lost.
 */
export function parseRigOverride(text: string): RigOverride {
  const json = JSON.parse(text.replace(/^﻿/, "")) as {
    anchors?: Record<string, unknown>;
    keepWhite?: unknown;
    cells?: Record<string, unknown>;
    rotate?: Record<string, unknown>;
    scale?: Record<string, unknown>;
  };
  const anchors: Record<string, Anchor> = {};
  for (const [part, v] of Object.entries(json.anchors ?? {})) {
    const ok =
      Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && n >= 0 && n <= 1);
    if (!ok) throw new Error(`rig override: anchor of "${part}" must be [ax, ay] with values 0..1`);
    anchors[part] = [v[0], v[1]];
  }
  const keepWhite = json.keepWhite ?? [];
  if (!Array.isArray(keepWhite) || !keepWhite.every((s) => typeof s === "string")) {
    throw new Error(`rig override: keepWhite must be a list of part names`);
  }
  const cells: Record<string, [number, number]> = {};
  for (const [part, v] of Object.entries(json.cells ?? {})) {
    const ok =
      Array.isArray(v) &&
      v.length === 2 &&
      Number.isInteger(v[0]) &&
      Number.isInteger(v[1]) &&
      v[0] >= 0 &&
      v[0] < SHEET_COLS &&
      v[1] >= 0 &&
      v[1] < SHEET_ROWS;
    if (!ok) throw new Error(`rig override: cell of "${part}" must be [col, row] inside the ${SHEET_COLS}x${SHEET_ROWS} grid`);
    cells[part] = [v[0], v[1]];
  }
  const rotate: Record<string, number> = {};
  for (const [part, v] of Object.entries(json.rotate ?? {})) {
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 180) {
      throw new Error(`rig override: rotate of "${part}" must be degrees in -180..180`);
    }
    rotate[part] = v;
  }
  const scale: Record<string, number> = {};
  for (const [part, v] of Object.entries(json.scale ?? {})) {
    if (typeof v !== "number" || !(v >= 0.3 && v <= 3)) {
      throw new Error(`rig override: scale of "${part}" must be a factor in 0.3..3`);
    }
    scale[part] = v;
  }
  return { anchors, keepWhite, cells, rotate, scale };
}

/**
 * What is wrong with an override for this template: part names the template does not have
 * (a typo would otherwise be ignored) and two parts remapped onto one cell.
 */
export function rigOverrideProblems(o: RigOverride, template: RigTemplate): string[] {
  const known = new Set(TEMPLATE_PARTS[template]);
  const problems: string[] = [];
  const check = (key: string, names: string[]): void => {
    for (const n of names) if (!known.has(n)) problems.push(`${key}: unknown ${template} part "${n}"`);
  };
  check("anchors", Object.keys(o.anchors));
  check("keepWhite", o.keepWhite);
  check("cells", Object.keys(o.cells));
  check("rotate", Object.keys(o.rotate));
  check("scale", Object.keys(o.scale));
  // where every part ends up: its remap, else its own cell
  const seen = new Map<string, string>();
  TEMPLATE_PARTS[template].forEach((name, i) => {
    const [c, r] = o.cells[name] ?? [i % SHEET_COLS, Math.floor(i / SHEET_COLS)];
    const key = `${c},${r}`;
    const other = seen.get(key);
    if (other) problems.push(`cells: "${other}" and "${name}" both read cell [${c}, ${r}]`);
    else seen.set(key, name);
  });
  return problems;
}

/** Content of `public/art/parts/<id>/rig.json`. */
export interface RigJson {
  template: RigTemplate;
  /** Size of `atlas.png`, every part packed into one image. */
  atlas: { w: number; h: number };
  parts: Record<string, { w: number; h: number; anchor: Anchor; x: number; y: number; rot?: number; scale?: number }>;
}

/** Body lines of `RIG_MANIFEST` in manifest.generated.ts, one block per id. */
export function rigManifestSource(rigs: Record<string, RigJson>): string {
  return Object.entries(rigs)
    .map(([id, rig]) => {
      const parts = Object.entries(rig.parts)
        .map(
          ([name, p]) =>
            `    ${name}: { x: ${p.x}, y: ${p.y}, w: ${p.w}, h: ${p.h}, anchor: [${p.anchor[0]}, ${p.anchor[1]}]` +
            `${p.rot ? `, rot: ${p.rot}` : ""}${p.scale !== undefined && p.scale !== 1 ? `, scale: ${p.scale}` : ""} },`,
        )
        .join("\n");
      return `  ${id}: { template: "${rig.template}", atlas: "art/parts/${id}/atlas.png", parts: {\n${parts}\n  } },`;
    })
    .join("\n");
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
