/**
 * Imports art dropped in the incoming folder into the game.
 *
 *   pnpm art:import
 *
 * Scans <ART_INCOMING>/{heroes,units,enemies,bases}/<id>_full.(svg|png) and
 * <ART_INCOMING>/backgrounds/<terrain>_far.(svg|png), copies each to
 * public/art/<group>/<id>.<ext> (SVGs lose their c2pa metadata, and every group but
 * backgrounds its paper background, on the way; character PNGs lose their cream paper by\r
 * colour and are scaled to at most 512 px) and regenerates src/art/manifest.generated.ts.
 *
 * Part sheets <ART_INCOMING>/parts/<id>_parts.png (4x3 grid, see src/art/rig/templates.ts)
 * are sliced and packed into public/art/parts/<id>/atlas.png (one image per unit) + rig.json
 * (frame, size and anchor of every part) and listed in RIG_MANIFEST.
 * Anchors are computed per part; to correct one, drop <ART_INCOMING>/parts/<id>_rig.json
 *   { "anchors": { "weapon": [0.3, 0.5], "head": [0.5, 0.95] }, "keepWhite": ["torso"] }
 * (anchors 0..1 of the part image, [0,0] = top-left; keepWhite lists parts whose large
 * enclosed white areas are white cloth rather than see-through gaps) and run the import again.
 * Two more optional keys: "cells": { "tail": [3, 0] } reads a part from another grid cell
 * ([col, row], 0-based) when the sheet was drawn out of order, and "rotate": { "forearmFront": -90 }
 * says a part is drawn turned that many degrees from the contract (limb down, joint on top);
 * "scale": { "head": 1.1 } resizes a part on the rig to match the full-body art.
 * An override naming a part the template does not have fails that id (warning, exit code 1);
 * its previously imported parts are kept.
 * ART_INCOMING comes from .env and defaults to the committed assets/incoming of this checkout.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { content } from "../src/content";
import { PNG } from "pngjs";
import {
  ALL_GROUPS,
  manifestFromFiles,
  parseRigOverride,
  planImport,
  planParts,
  rigManifestSource,
  rigOverrideProblems,
  shouldStripBackground,
  staleFiles,
  type RigJson,
  type RigOverride,
} from "../src/art/importPlan";
import { packAtlas } from "../src/art/rig/atlas";
import { slicePartSheet } from "../src/art/rig/slice";
import { TEMPLATE_PARTS } from "../src/art/rig/templates";
import { stripBackground } from "../src/art/stripBackground";
import { downscale, stripPaperPng } from "../src/art/stripPaperPng";

/** Longest side of an imported character PNG; the battle draws heroes ~150 px, bosses ~190. */
const PNG_MAX_SIDE = 512;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GROUPS = ALL_GROUPS;

function readEnvVar(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  const envFile = join(ROOT, ".env");
  if (!existsSync(envFile)) return undefined;
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && m[1] === name && m[2]) return m[2].replace(/^["']|["']$/g, "");
  }
  return undefined;
}

const incoming = resolve(ROOT, readEnvVar("ART_INCOMING") ?? "assets/incoming");
if (!existsSync(incoming)) {
  console.error(`ART_INCOMING folder not found: ${incoming}`);
  process.exit(1);
}

const files: string[] = [];
for (const g of GROUPS) {
  const dir = join(incoming, g);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) files.push(`${g}/${f}`);
}

const ids = [...Object.keys(content.units), ...Object.keys(content.heroes)];
const plan = planImport(files, ids);

const outRoot = join(ROOT, "public", "art");
const listPresent = (): string[] =>
  GROUPS.flatMap((g) =>
    existsSync(join(outRoot, g)) ? readdirSync(join(outRoot, g)).map((f) => `${g}/${f}`) : [],
  );
for (const g of GROUPS) mkdirSync(join(outRoot, g), { recursive: true });
// Non-destructive: only files this import writes are touched, plus an id's old extension.
for (const stale of staleFiles(listPresent(), plan.entries)) rmSync(join(outRoot, stale));

for (const e of plan.entries) {
  const from = join(incoming, e.source);
  const to = join(outRoot, e.dest);
  if (e.ext === "svg") {
    const text = readFileSync(from, "utf8")
      .replace(/<metadata[\s>][\s\S]*?<\/metadata>/g, "")
      .replace(/^﻿/, "");
    const out = shouldStripBackground(e.group) ? stripBackground(text) : text;
    writeFileSync(to, out.trimEnd() + "\n");
  } else if (shouldStripBackground(e.group)) {
    // AI PNGs come on opaque cream paper and at ~1250 px: clear the paper, and keep the
    // file near the size the battle draws it at (src/art/stripPaperPng)
    const png = PNG.sync.read(readFileSync(from));
    const cut = downscale(stripPaperPng({ width: png.width, height: png.height, data: new Uint8Array(png.data) }), PNG_MAX_SIDE);
    const out = new PNG({ width: cut.width, height: cut.height });
    out.data.set(cut.data);
    writeFileSync(to, PNG.sync.write(out));
  } else {
    copyFileSync(from, to);
  }
}

// Part sheets: parts/<id>_parts.png (+ optional parts/<id>_rig.json anchor overrides) are
// sliced into public/art/parts/<id>/<part>.png + rig.json. Only an id whose sheet is present
// has its folder rewritten; other ids' parts stay as they are.
const partsIn = join(incoming, "parts");
const partFiles = existsSync(partsIn) ? readdirSync(partsIn).map((f) => `parts/${f}`) : [];
const partsPlan = planParts(partFiles, ids);
const partsOut = join(outRoot, "parts");
let rigFailures = 0;
for (const e of partsPlan.entries) {
  let override: RigOverride = { anchors: {}, keepWhite: [], cells: {}, rotate: {}, scale: {} };
  if (e.rig) {
    // a bad override fails this id only: its previously imported parts stay as they were
    try {
      override = parseRigOverride(readFileSync(join(incoming, e.rig), "utf8"));
    } catch (err) {
      console.warn(`FAILED ${e.id}: ${e.rig}: ${(err as Error).message}`);
      rigFailures++;
      continue;
    }
    const problems = rigOverrideProblems(override, e.template);
    if (problems.length) {
      for (const p of problems) console.warn(`FAILED ${e.id}: ${e.rig}: ${p}`);
      rigFailures++;
      continue;
    }
  }
  const png = PNG.sync.read(readFileSync(join(incoming, e.sheet)));
  const sliced = slicePartSheet(
    { width: png.width, height: png.height, data: new Uint8Array(png.data) },
    e.template,
    override,
  );
  const dir = join(outRoot, e.destDir);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  // every part of the id goes into one atlas.png (one texture per unit on screen)
  const layout = packAtlas(sliced.map((p) => ({ name: p.name, w: p.w, h: p.h })));
  const atlas = new PNG({ width: layout.w, height: layout.h });
  atlas.data.fill(0);
  const rig: RigJson = { template: e.template, atlas: { w: layout.w, h: layout.h }, parts: {} };
  for (const p of sliced) {
    const { x, y } = layout.frames[p.name]!;
    for (let row = 0; row < p.h; row++) {
      const from = row * p.w * 4;
      atlas.data.set(p.image.data.subarray(from, from + p.w * 4), ((y + row) * layout.w + x) * 4);
    }
    const rot = override.rotate[p.name];
    const scale = override.scale[p.name];
    rig.parts[p.name] = { w: p.w, h: p.h, anchor: p.anchor, x, y, ...(rot ? { rot } : {}), ...(scale ? { scale } : {}) };
  }
  writeFileSync(join(dir, "atlas.png"), PNG.sync.write(atlas));
  writeFileSync(join(dir, "rig.json"), JSON.stringify(rig, null, 2) + "\n");
  const missing = TEMPLATE_PARTS[e.template].filter((n) => !rig.parts[n]);
  console.log(`sliced ${e.sheet}: ${sliced.length} part(s)${missing.length ? `, empty: ${missing.join(", ")}` : ""}`);
}

const rigs: Record<string, RigJson> = {};
if (existsSync(partsOut)) {
  for (const id of readdirSync(partsOut).sort()) {
    const file = join(partsOut, id, "rig.json");
    if (ids.includes(id) && existsSync(file)) rigs[id] = JSON.parse(readFileSync(file, "utf8")) as RigJson;
  }
}

const body = manifestFromFiles(listPresent(), ids)
  .map(
    (e) =>
      `  ${e.id}: { file: "art/${e.dest}", group: "${e.group}", ext: "${e.ext}", facing: "${e.facing}" },`,
  )
  .join("\n");
writeFileSync(
  join(ROOT, "src", "art", "manifest.generated.ts"),
  `// GENERATED by \`pnpm art:import\` (scripts/import-art.ts). Do not edit by hand.
export interface GeneratedArt {
  file: string;
  group: "heroes" | "units" | "enemies" | "bases" | "backgrounds";
  ext: "svg" | "png";
  facing: "left" | "right";
}

export const GENERATED_ART: Record<string, GeneratedArt> = {
${body}
};

export interface GeneratedRigPart {
  /** Frame of the part in the rig's atlas. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Pivot, normalised to the part image (0..1). */
  anchor: [number, number];
  /** Degrees the part is drawn turned from the sheet contract (limb down, joint on top). */
  rot?: number;
  /** Size tweak on the rig (from <id>_rig.json "scale"). */
  scale?: number;
}

export interface GeneratedRig {
  template: "humanoid" | "quadruped" | "chariot" | "rider";
  /** Every part packed into one image, under the site root. */
  atlas: string;
  parts: Record<string, GeneratedRigPart>;
}

/** Ids sliced from an AI part sheet (assets/incoming/parts/<id>_parts.png). */
export const RIG_MANIFEST: Record<string, GeneratedRig> = {
${rigManifestSource(rigs)}
};
`.replace("{\n\n};", "{};"),
);

for (const s of [...plan.skipped, ...partsPlan.skipped]) console.warn(`skipped ${s.source}: ${s.reason}`);
console.log(
  `imported ${plan.entries.length} file(s) and ${partsPlan.entries.length - rigFailures} part sheet(s) from ${incoming}`,
);
const undeclared = partsPlan.skipped.filter((s) => s.undeclared);
if (undeclared.length) {
  console.error(`${undeclared.length} part sheet(s) have no template: add the id to src/art/rig/templates.ts`);
  process.exitCode = 1;
}
if (rigFailures) {
  console.error(`${rigFailures} part sheet(s) not imported: fix the <id>_rig.json named above and run again`);
  process.exitCode = 1;
}
