import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RIG_MANIFEST, type GeneratedRig } from "../src/art/manifest.generated";
import { content } from "../src/content";
import { iconSvg } from "../src/art/icons";
import { terrainLayers } from "../src/art/terrain";
import type { TerrainId } from "../src/core/types";

const out = ".superpowers/preview";

/** A rig's atlas png as a data url, so the preview html opens on its own. */
const atlasUrl = (file: string): string =>
  `data:image/png;base64,${readFileSync(join("public", file)).toString("base64")}`;

/** Every sliced part (cropped from the atlas), at full size, on a dark and on a checker background, with its anchor. */
function partsGrid(id: string, rig: GeneratedRig): string {
  // the atlas is inlined once per rig as a class: inlined per part, 47 rigs passed V8's
  // string limit
  const cls = `atlas-${id}`;
  return `<style>.${cls}{background-image:url(${atlasUrl(rig.atlas)})}</style><div class="parts">${Object.entries(rig.parts)
    .flatMap(([name, p]) =>
      ["dark", "check"].map(
        (bg) =>
          `<div class="part ${bg}" title="${id}/${name}"><div class="sprite ${cls}" style="width:${p.w}px;height:${p.h}px;background-position:-${p.x}px -${p.y}px"></div>` +
          `<span class="dot" style="left:${p.anchor[0] * p.w}px;top:${p.anchor[1] * p.h}px"></span>` +
          `<div class="cap">${name}</div></div>`,
      ),
    )
    .join("")}</div>`;
}

mkdirSync(out, { recursive: true });

const terrains: TerrainId[] = ["village", "plain", "bamboo", "mountain", "river", "citadel"];
const sections: string[] = [];

for (const t of terrains) {
  const { far, ground } = terrainLayers(t);
  writeFileSync(`${out}/${t}_far.svg`, far);
  writeFileSync(`${out}/${t}_ground.svg`, ground);
  sections.push(
    `<h3>${t}</h3><div class="strip"><img src="${t}_far.svg"><img src="${t}_far.svg"></div>` +
      `<div class="strip"><img src="${t}_ground.svg"><img src="${t}_ground.svg"></div>`,
  );
}

const ids = [...Object.keys(content.skills), ...Object.keys(content.items)];
const icons = ids
  .map((id) => {
    writeFileSync(`${out}/icon_${id}.svg`, iconSvg(id));
    return `<figure><img src="icon_${id}.svg" width="128" height="128"><figcaption>${id}</figcaption></figure>`;
  })
  .join("");

const rigs = Object.entries(RIG_MANIFEST)
  .map(([id, rig]) => `<h3>${id} · ${rig.template}</h3>${partsGrid(id, rig)}`)
  .join("");

const html = `<!doctype html><meta charset="utf-8"><title>art preview</title>
<style>body{background:#888;font:14px sans-serif;margin:16px}
.strip{display:flex;width:max-content;margin-bottom:4px}.strip img{display:block}
figure{display:inline-block;margin:8px;text-align:center;background:#bbb;padding:8px}
.parts{display:flex;flex-wrap:wrap;gap:6px}
.part{position:relative;display:inline-block;vertical-align:top}
.sprite{display:block}
.dark{background:#1d2333}.check{background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px}
.dot{position:absolute;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#f0f;outline:2px solid #fff}
.cap{font-size:12px;color:#fff;background:#0008;text-align:center}
</style>
<h2>Rig parts (magenta = anchor; dark and checker backgrounds show fringes; assembled rigs: pnpm dev, /?riglab)</h2>${rigs}
<h2>Terrains (each layer shown twice to check the seam)</h2>${sections.join("")}
<h2>Icons</h2>${icons}`;
writeFileSync(`${out}/index.html`, html);
console.log(`wrote ${terrains.length * 2 + ids.length} svgs + index.html to ${out}`);
