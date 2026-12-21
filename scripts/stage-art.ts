/**
 * Stages raw AI art for the importer: copies `<group>/<name>.png` from a staging folder into
 * assets/incoming/<group>/, erasing the Gemini sparkle listed in src/art/watermarks.ts on the
 * way (design chapters-4-5 §3.1). The staging folder is only ever read.
 *
 *   pnpm art:stage --from assets/staging/chapters-4-5 river_far ngoquyen_full
 *   pnpm art:stage --from assets/staging/chapters-4-5          (every PNG it holds)
 *
 * Then `pnpm art:import` takes the files from assets/incoming as usual.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import type { Rgba } from "../src/art/rig/slice";
import { patchRegion } from "../src/art/watermark";
import { WATERMARKS } from "../src/art/watermarks";

const GROUPS = ["backgrounds", "heroes", "units", "enemies", "parts"] as const;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const incoming = join(ROOT, "assets", "incoming");

const args = process.argv.slice(2);
const at = args.indexOf("--from");
const fromArg = at >= 0 ? args[at + 1] : undefined;
if (!fromArg) {
  console.error("usage: pnpm art:stage --from <staging dir> [name…]");
  process.exit(1);
}
const from = resolve(ROOT, fromArg);
if (!existsSync(from)) {
  console.error(`staging folder not found: ${from}`);
  process.exit(1);
}
const names = args.filter((_, i) => i !== at && i !== at + 1).map((n) => n.replace(/\.png$/, ""));

const available = GROUPS.flatMap((g) =>
  existsSync(join(from, g))
    ? readdirSync(join(from, g))
        .filter((f) => f.endsWith(".png"))
        .map((f) => `${g}/${f}`)
    : [],
);
const picked = names.length === 0 ? available : names.map((n) => available.find((f) => f.endsWith(`/${n}.png`)) ?? n);
const missing = picked.filter((f) => !available.includes(f));
if (missing.length > 0) {
  console.error(`not in ${from}: ${missing.join(", ")}`);
  process.exit(1);
}

let erased = 0;
for (const file of picked) {
  const src = join(from, file);
  const dest = join(incoming, file);
  const rel = relative(from, dest);
  if (!rel.startsWith("..") && !isAbsolute(rel)) throw new Error(`refusing to write inside the staging folder: ${dest}`);
  mkdirSync(dirname(dest), { recursive: true });
  const marks = WATERMARKS.filter((m) => m.file === file);
  if (marks.length === 0) {
    copyFileSync(src, dest);
    continue;
  }
  const png = PNG.sync.read(readFileSync(src));
  let img: Rgba = { width: png.width, height: png.height, data: new Uint8Array(png.data) };
  for (const m of marks) img = patchRegion(img, m.rect);
  const out = new PNG({ width: img.width, height: img.height });
  out.data.set(img.data);
  writeFileSync(dest, PNG.sync.write(out));
  erased++;
}
console.log(`staged ${picked.length} file(s) into ${incoming}, ${erased} with a watermark erased`);
