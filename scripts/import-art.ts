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
 * UI art <ART_INCOMING>/ui/ui_kit.png (4x3 widget sheet, see src/art/uiKit.ts) and
 * ui/panel_frame.png are packed into public/art/ui/ui.png + ui.json (frames, 9-slice insets,
 * inner boxes) and listed in UI_ART; ui/hub_bg.png becomes public/art/ui/hub_bg.jpg.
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
import { makeSeamless } from "../src/art/seamless";
import { stripBackground } from "../src/art/stripBackground";
import { downscale, stripPaperPng } from "../src/art/stripPaperPng";
import type { Rgba } from "../src/art/rig/slice";
import { clearHidden, measureInner, partInsets, posterize, recolourBody, preparePanel, sliceUiKit, uiManifestSource, type UiJson, type UiPartName } from "../src/art/uiKit";
import jpeg from "jpeg-js";

/** Longest side of an imported character PNG; the battle draws heroes ~150 px, bosses ~190. */
const PNG_MAX_SIDE = 512;
/** Longest side of an imported painted backdrop: the 1536 x 768 far-layer raster. */
const BACKDROP_MAX_SIDE = 1536;
/** Columns at each edge of an AI backdrop that are cross-faded so its left and right edges meet. */
/** Wider than this the mirrored edge ghosts the towers and flag at the edges of citadel_far. */
const SEAM_BAND = 24;
/** Width and JPEG quality of the Hub backdrop. */
const HUB_BG_WIDTH = 1536;
const HUB_BG_QUALITY = 74;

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
  } else if (e.group === "backgrounds") {
    // a painted backdrop is tiled by the battle: cross-fade its edges so the join does not show
    const png = PNG.sync.read(readFileSync(from));
    // at the raster the battle scenery and the ambient flag positions use (1536 px wide)
    const small = downscale({ width: png.width, height: png.height, data: new Uint8Array(png.data) }, BACKDROP_MAX_SIDE);
    const tiled = makeSeamless(small, SEAM_BAND);
    const out = new PNG({ width: tiled.width, height: tiled.height });
    out.data.set(tiled.data);
    writeFileSync(to, PNG.sync.write(out, { deflateLevel: 9 }));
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

// UI art: ui/ui_kit.png (4x3 widget sheet) + ui/panel_frame.png are cut, measured and packed
// into public/art/ui/ui.png + ui.json; ui/hub_bg.png becomes a JPEG backdrop. Rewritten only
// when the kit or the panel is present, so an import without them keeps the last UI art.
const uiIn = join(incoming, "ui");
const uiOut = join(outRoot, "ui");
const readRgba = (file: string): Rgba => {
  const png = PNG.sync.read(readFileSync(file));
  return { width: png.width, height: png.height, data: new Uint8Array(png.data) };
};
if (existsSync(join(uiIn, "ui_kit.png")) || existsSync(join(uiIn, "panel_frame.png"))) {
  mkdirSync(uiOut, { recursive: true });
  const parts: Partial<Record<UiPartName, Rgba>> = existsSync(join(uiIn, "ui_kit.png")) ? sliceUiKit(readRgba(join(uiIn, "ui_kit.png"))) : {};
  // the kit has no neutral plate: the secondary button is the normal one in cream (da)
  if (parts.button) parts.buttonSecondary = recolourBody(parts.button, [0xfd, 0xe2, 0xc2]);
  if (existsSync(join(uiIn, "panel_frame.png"))) {
    const panel = preparePanel(readRgba(join(uiIn, "panel_frame.png")));
    if (panel) parts.panel = panel;
  }
  const named = Object.entries(parts) as Array<[UiPartName, Rgba]>;
  const layout = packAtlas(named.map(([name, img]) => ({ name, w: img.width, h: img.height })), 1100);
  const atlas = new PNG({ width: layout.w, height: layout.h });
  atlas.data.fill(0);
  const json: UiJson = { atlas: { w: layout.w, h: layout.h }, parts: {}, hubBg: null };
  for (const [name, img] of named) {
    const { x, y } = layout.frames[name]!;
    for (let row = 0; row < img.height; row++) {
      const from = row * img.width * 4;
      atlas.data.set(img.data.subarray(from, from + img.width * 4), ((y + row) * layout.w + x) * 4);
    }
    json.parts[name] = { x, y, w: img.width, h: img.height, insets: partInsets(name, img), inner: measureInner(img) };
  }
  posterize(clearHidden({ width: atlas.width, height: atlas.height, data: atlas.data }));
  writeFileSync(join(uiOut, "ui.png"), PNG.sync.write(atlas, { deflateLevel: 9 }));
  const bg = join(uiIn, "hub_bg.png");
  if (existsSync(bg)) {
    // a painted backdrop: JPEG at 1536 px keeps it under 400 KB (a PNG would be ~2 MB)
    const img = downscale(readRgba(bg), HUB_BG_WIDTH);
    writeFileSync(join(uiOut, "hub_bg.jpg"), jpeg.encode({ width: img.width, height: img.height, data: Buffer.from(img.data) }, HUB_BG_QUALITY).data);
    json.hubBg = "art/ui/hub_bg.jpg";
  } else if (existsSync(join(uiOut, "hub_bg.jpg"))) {
    json.hubBg = "art/ui/hub_bg.jpg";
  }
  writeFileSync(join(uiOut, "ui.json"), JSON.stringify(json, null, 2) + "\n");
  console.log(`ui: ${named.length} part(s) packed${json.hubBg ? " + hub backdrop" : ""}`);
}
const uiJsonFile = join(uiOut, "ui.json");
const uiJson = existsSync(uiJsonFile) ? (JSON.parse(readFileSync(uiJsonFile, "utf8")) as UiJson) : null;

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

export interface GeneratedUiInsets {
  l: number;
  r: number;
  t: number;
  b: number;
}

export interface GeneratedUiPart {
  /** Frame in the UI atlas. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 9-slice insets: the sides that never stretch. */
  insets: GeneratedUiInsets;
  /** The flat inner box (where a fill or a label sits). */
  inner: GeneratedUiInsets;
}

export interface GeneratedUiArt {
  /** Every widget image packed into one atlas, under the site root. */
  atlas: string;
  size: { w: number; h: number };
  /** The Hub backdrop, or null. */
  hubBg: string | null;
  parts: Partial<Record<"button" | "buttonPressed" | "buttonDisabled" | "roundButton" | "tabActive" | "tabInactive" | "slot" | "slotSelected" | "ribbon" | "badge" | "barFrame" | "barFill" | "panel" | "buttonSecondary", GeneratedUiPart>>;
}

/** Widget art cut from assets/incoming/ui (null: every widget is drawn in code). */
export const UI_ART: GeneratedUiArt | null = ${uiManifestSource(uiJson)};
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
