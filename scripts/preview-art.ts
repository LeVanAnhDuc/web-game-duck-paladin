import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { RIG_MANIFEST, type GeneratedRig } from "../src/art/manifest.generated";
import { content } from "../src/content";
import { iconSvg } from "../src/art/icons";
import { terrainLayers } from "../src/art/terrain";
import type { TerrainId } from "../src/core/types";

const out = ".superpowers/preview";

/** Part png as a data url, so the preview html opens on its own. */
const partUrl = (file: string): string =>
  `data:image/png;base64,${readFileSync(join("public", file)).toString("base64")}`;

/** Every sliced part, at full size, on a dark and on a checker background, with its anchor. */
function partsGrid(id: string, rig: GeneratedRig): string {
  return `<div class="parts">${Object.entries(rig.parts)
    .flatMap(([name, p]) =>
      ["dark", "check"].map(
        (bg) =>
          `<div class="part ${bg}" title="${id}/${name}"><img src="${partUrl(p.file)}" width="${p.w}" height="${p.h}">` +
          `<span class="dot" style="left:${p.anchor[0] * p.w}px;top:${p.anchor[1] * p.h}px"></span>` +
          `<div class="cap">${name}</div></div>`,
      ),
    )
    .join("")}</div>`;
}

/**
 * A naive standing pose for eyeballing a humanoid sheet: torso centred, head on its top,
 * limbs hung from their anchors, each lower limb on the end of the upper one, the weapon in
 * the front hand. Joint offsets on the torso are rough guesses; Task 2's rig owns the real ones.
 */
function standingPose(id: string, rig: GeneratedRig): string {
  const scale = 0.6;
  const P = rig.parts;
  const imgs: string[] = [];
  const place = (name: string, jx: number, jy: number, behind = false): void => {
    const p = P[name];
    if (!p) return;
    const left = jx - p.anchor[0] * p.w * scale;
    const top = jy - p.anchor[1] * p.h * scale;
    imgs.push(
      `<img src="${partUrl(p.file)}" style="left:${left}px;top:${top}px;width:${p.w * scale}px;z-index:${behind ? 0 : 1}" title="${id}/${name}">`,
    );
  };
  /** Distal joint of a limb hung from its anchor: as far above the content bottom as the anchor is below the top. */
  const end = (name: string, jx: number, jy: number): [number, number] => {
    const p = P[name];
    if (!p) return [jx, jy];
    const ay = p.anchor[1] * p.h;
    const len = p.h - 2 * ay;
    return [jx, jy + len * scale];
  };
  const t = P.torso ?? { w: 160, h: 180, anchor: [0.5, 0.5] as [number, number], file: "" };
  const cx = 210;
  const cy = 230;
  const tw = t.w * scale;
  const th = t.h * scale;
  const shoulderY = cy - th * 0.32;
  const hipY = cy + th * 0.38;
  const order: Array<() => void> = [];
  order.push(() => place("accessory", cx - tw * 0.1, cy - th * 0.05, true));
  const limb = (upper: string, lower: string, x: number, y: number): [number, number] => {
    order.push(() => place(upper, x, y));
    const [ex, ey] = end(upper, x, y);
    order.push(() => place(lower, ex, ey));
    return end(lower, ex, ey);
  };
  limb("upperArmBack", "forearmBack", cx - tw * 0.18, shoulderY);
  limb("thighBack", "shinBack", cx - tw * 0.12, hipY);
  limb("thighFront", "shinFront", cx + tw * 0.12, hipY);
  order.push(() => place("torso", cx, cy));
  order.push(() => place("head", cx, cy - th * 0.42));
  const hand = end("forearmFront", ...end("upperArmFront", cx + tw * 0.18, shoulderY));
  order.push(() => place("weapon", hand[0], hand[1] - 6));
  limb("upperArmFront", "forearmFront", cx + tw * 0.18, shoulderY);
  for (const f of order) f();
  return `<div class="pose check">${imgs.join("")}</div>`;
}
mkdirSync(out, { recursive: true });

const terrains: TerrainId[] = ["village", "plain", "bamboo", "mountain", "river"];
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
  .map(([id, rig]) => `<h3>${id} · ${rig.template}</h3>${partsGrid(id, rig)}${rig.template === "humanoid" ? standingPose(id, rig) : ""}`)
  .join("");

const html = `<!doctype html><meta charset="utf-8"><title>art preview</title>
<style>body{background:#888;font:14px sans-serif;margin:16px}
.strip{display:flex;width:max-content;margin-bottom:4px}.strip img{display:block}
figure{display:inline-block;margin:8px;text-align:center;background:#bbb;padding:8px}
.parts{display:flex;flex-wrap:wrap;gap:6px}
.part{position:relative;display:inline-block;vertical-align:top}
.part img{display:block}
.dark{background:#1d2333}.check{background:repeating-conic-gradient(#ccc 0 25%,#fff 0 50%) 0 0/16px 16px}
.dot{position:absolute;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#f0f;outline:2px solid #fff}
.cap{font-size:12px;color:#fff;background:#0008;text-align:center}
.pose{position:relative;display:inline-block;width:420px;height:520px;margin:8px;vertical-align:top}
.pose img{position:absolute}</style>
<h2>Rig parts (magenta = anchor; dark and checker backgrounds show fringes)</h2>${rigs}
<h2>Terrains (each layer shown twice to check the seam)</h2>${sections.join("")}
<h2>Icons</h2>${icons}`;
writeFileSync(`${out}/index.html`, html);
console.log(`wrote ${terrains.length * 2 + ids.length} svgs + index.html to ${out}`);
