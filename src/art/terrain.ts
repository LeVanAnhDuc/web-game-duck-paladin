import type { TerrainId } from "../core/types";
import { TOKENS } from "./tokens";

/** Every terrain, in campaign order: one list so a new TerrainId is added in one place (see terrain.test.ts). */
export const TERRAINS: readonly TerrainId[] = ["village", "plain", "bamboo", "mountain", "river", "citadel"];

const { css, stroke } = TOKENS;
const W = 2048;
const FAR_H = 512;
const GROUND_H = 128;
const INK = `stroke="${css.ink}" stroke-width="${stroke.main}" stroke-linecap="round" stroke-linejoin="round"`;
const INK2 = `stroke="${css.ink}" stroke-width="${stroke.small}" stroke-linecap="round" stroke-linejoin="round"`;

const r = (n: number): number => Math.round(n * 10) / 10;

/** Deterministic pseudo-random in [0,1) from an integer seed. */
function rnd(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Periodic height: integer cycles over the width, so left and right edges match exactly. */
function wave(x: number, base: number, amp: number, cycles: number, phase: number): number {
  const t = (x / W) * Math.PI * 2;
  return base + amp * Math.sin(t * cycles + phase) + amp * 0.35 * Math.sin(t * cycles * 3 + phase * 1.9);
}

function ridge(
  base: number,
  amp: number,
  cycles: number,
  phase: number,
  bottom: number,
  fill: string,
  step = 32,
): { svg: string; first: number; last: number } {
  const pts: Array<[number, number]> = [];
  for (let x = 0; x <= W; x += step) pts.push([x, r(wave(x, base, amp, cycles, phase))]);
  const top = pts.map(([x, y]) => `${x} ${y}`).join(" L");
  const svg =
    `<path d="M${top} L${W} ${bottom} L0 ${bottom} Z" fill="${fill}"/>` +
    `<path d="M${top}" fill="none" ${INK}/>`;
  return { svg, first: pts[0]![1], last: pts[pts.length - 1]![1] };
}

/** Draw an element at x, plus a copy shifted by +-W when it crosses an edge (seamless wrap). */
function wrap(x: number, halfWidth: number, draw: (cx: number) => string): string {
  let out = draw(x);
  if (x - halfWidth < 0) out += draw(x + W);
  if (x + halfWidth > W) out += draw(x - W);
  return out;
}

function sun(cx: number, cy: number, rad: number): string {
  return (
    `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${css.nghe}" ${INK}/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r(rad * 0.62)}" fill="${css.ngheHi}" ${INK2}/>`
  );
}

function cloud(cx: number, cy: number, s: number): string {
  const c = (dx: number, dy: number, rad: number): string =>
    `<circle cx="${r(cx + dx * s)}" cy="${r(cy + dy * s)}" r="${r(rad * s)}" fill="${css.da}" ${INK2}/>`;
  return (
    c(-34, 6, 18) + c(0, -4, 26) + c(36, 6, 18) +
    `<rect x="${r(cx - 50 * s)}" y="${r(cy + 6 * s)}" width="${r(100 * s)}" height="${r(18 * s)}" fill="${css.da}"/>` +
    `<path d="M${r(cx - 50 * s)} ${r(cy + 24 * s)} L${r(cx + 50 * s)} ${r(cy + 24 * s)}" ${INK2}/>`
  );
}

function clouds(ys: number[], seed: number): string {
  return ys
    .map((y, i) => {
      const x = Math.round((i + 0.5 + (rnd(seed + i) - 0.5) * 0.4) * (W / ys.length));
      return wrap(x, 70, (cx) => cloud(cx, y, 0.8 + rnd(seed + i * 3) * 0.5));
    })
    .join("");
}

function house(cx: number, baseY: number, s: number): string {
  const w = 70 * s;
  const h = 44 * s;
  const roofH = 34 * s;
  return (
    `<rect x="${r(cx - w / 2)}" y="${r(baseY - h)}" width="${r(w)}" height="${r(h)}" fill="${css.da}" ${INK}/>` +
    `<rect x="${r(cx - w / 2 + w * 0.62)}" y="${r(baseY - h * 0.7)}" width="${r(w * 0.2)}" height="${r(h * 0.7)}" fill="${css.go}" ${INK2}/>` +
    `<rect x="${r(cx - w / 2 + w * 0.14)}" y="${r(baseY - h * 0.7)}" width="${r(w * 0.22)}" height="${r(h * 0.3)}" fill="${css.cham}" ${INK2}/>` +
    `<path d="M${r(cx - w / 2 - 8 * s)} ${r(baseY - h)} L${r(cx - w / 2 + 10 * s)} ${r(baseY - h - roofH)} L${r(cx + w / 2 - 10 * s)} ${r(baseY - h - roofH)} L${r(cx + w / 2 + 8 * s)} ${r(baseY - h)} Z" fill="${css.son}" ${INK}/>` +
    `<path d="M${r(cx - w / 2 - 2 * s)} ${r(baseY - h - 6 * s)} L${r(cx + w / 2 + 2 * s)} ${r(baseY - h - 6 * s)} L${r(cx + w / 2 + 8 * s)} ${r(baseY - h)} L${r(cx - w / 2 - 8 * s)} ${r(baseY - h)} Z" fill="${css.sonLo}" ${INK2}/>`
  );
}

function banyan(cx: number, baseY: number, s: number): string {
  const trunk = `<path d="M${r(cx - 12 * s)} ${baseY} L${r(cx - 7 * s)} ${r(baseY - 70 * s)} L${r(cx + 7 * s)} ${r(baseY - 70 * s)} L${r(cx + 12 * s)} ${baseY} Z" fill="${css.go}" ${INK}/>`;
  const blob = (dx: number, dy: number, rad: number, fill: string): string =>
    `<circle cx="${r(cx + dx * s)}" cy="${r(baseY - dy * s)}" r="${r(rad * s)}" fill="${fill}" ${INK}/>`;
  return (
    trunk +
    blob(-34, 92, 34, css.lucLo) + blob(34, 92, 34, css.lucLo) + blob(0, 112, 42, css.luc) +
    `<path d="M${r(cx - 20 * s)} ${r(baseY - 128 * s)} Q${r(cx)} ${r(baseY - 142 * s)} ${r(cx + 22 * s)} ${r(baseY - 124 * s)}" fill="none" stroke="${css.lucHi}" stroke-width="5" stroke-linecap="round"/>`
  );
}

function hedge(cx: number, baseY: number, n: number): string {
  let out = "";
  for (let i = 0; i < n; i++) {
    const x = cx + i * 26;
    out += `<circle cx="${x}" cy="${baseY - 12}" r="${16 + (i % 2) * 4}" fill="${i % 2 ? css.luc : css.lucHi}" ${INK2}/>`;
  }
  return out;
}

function paddy(x0: number, y0: number, w: number, h: number): string {
  let out = `<path d="M${x0} ${y0} L${x0 + w} ${y0} L${x0 + w + 24} ${y0 + h} L${x0 - 24} ${y0 + h} Z" fill="${css.lucHi}" ${INK2}/>`;
  for (let i = 1; i < 4; i++) {
    const y = y0 + (h * i) / 4;
    const inset = 24 * (i / 4);
    out += `<path d="M${r(x0 - inset)} ${r(y)} L${r(x0 + w + inset)} ${r(y)}" stroke="${css.lucLo}" stroke-width="2" fill="none"/>`;
  }
  return out;
}

function bambooStalk(cx: number, baseY: number, h: number, fill: string, hi: string): string {
  let out = `<rect x="${cx - 7}" y="${baseY - h}" width="14" height="${h}" fill="${fill}" ${INK}/>`;
  out += `<rect x="${cx + 1}" y="${baseY - h}" width="5" height="${h}" fill="${hi}"/>`;
  for (let y = baseY - 46; y > baseY - h + 10; y -= 46) {
    out += `<path d="M${cx - 9} ${y} L${cx + 9} ${y}" ${INK}/>`;
  }
  const lx = cx + 7;
  const ly = baseY - h + 40;
  out += `<path d="M${lx} ${ly} Q${lx + 34} ${ly - 8} ${lx + 52} ${ly + 16} Q${lx + 24} ${ly + 8} ${lx} ${ly} Z" fill="${hi}" ${INK2}/>`;
  out += `<path d="M${cx - 7} ${ly + 30} Q${cx - 40} ${ly + 18} ${cx - 56} ${ly + 44} Q${cx - 28} ${ly + 38} ${cx - 7} ${ly + 30} Z" fill="${hi}" ${INK2}/>`;
  return out;
}

function pine(cx: number, baseY: number, s: number): string {
  const tier = (i: number, wd: number): string => {
    const y = baseY - 26 * s - i * 26 * s;
    return `<path d="M${r(cx - wd * s)} ${r(y)} L${cx} ${r(y - 44 * s)} L${r(cx + wd * s)} ${r(y)} Z" fill="${i % 2 ? css.luc : css.lucLo}" ${INK2}/>`;
  };
  return (
    `<rect x="${r(cx - 4 * s)}" y="${r(baseY - 28 * s)}" width="${r(8 * s)}" height="${r(28 * s)}" fill="${css.go}" ${INK2}/>` +
    tier(0, 26) + tier(1, 21) + tier(2, 15)
  );
}

/** Mountain with a two-tone shaded face; peak shapes wrap across the seam. */
function mountain(cx: number, baseY: number, wd: number, h: number, fill: string, lo: string): string {
  const top = baseY - h;
  const body = `M${r(cx - wd / 2)} ${baseY} L${r(cx - wd * 0.06)} ${r(top + h * 0.04)} L${cx} ${top} L${r(cx + wd * 0.1)} ${r(top + h * 0.08)} L${r(cx + wd / 2)} ${baseY} Z`;
  const shade = `M${cx} ${top} L${r(cx + wd * 0.1)} ${r(top + h * 0.08)} L${r(cx + wd / 2)} ${baseY} L${r(cx + wd * 0.04)} ${baseY} L${r(cx - wd * 0.02)} ${r(top + h * 0.5)} Z`;
  return (
    `<path d="${body}" fill="${fill}"/><path d="${shade}" fill="${lo}"/>` +
    `<path d="${body}" fill="none" ${INK}/>` +
    `<path d="M${r(cx - wd * 0.1)} ${r(top + h * 0.3)} Q${r(cx - wd * 0.04)} ${r(top + h * 0.36)} ${r(cx + wd * 0.02)} ${r(top + h * 0.3)}" fill="none" ${INK2}/>`
  );
}

function stilt(cx: number, baseY: number): string {
  return (
    `<rect x="${cx - 40}" y="${baseY - 70}" width="6" height="70" fill="${css.go}" ${INK2}/>` +
    `<rect x="${cx + 34}" y="${baseY - 70}" width="6" height="70" fill="${css.go}" ${INK2}/>` +
    `<rect x="${cx - 46}" y="${baseY - 74}" width="92" height="10" fill="${css.goLo}" ${INK2}/>` +
    `<rect x="${cx - 36}" y="${baseY - 112}" width="72" height="38" fill="${css.da}" ${INK}/>` +
    `<path d="M${cx - 52} ${baseY - 112} L${cx - 22} ${baseY - 146} L${cx + 22} ${baseY - 146} L${cx + 52} ${baseY - 112} Z" fill="${css.nghe}" ${INK}/>`
  );
}

function boat(cx: number, y: number): string {
  return (
    `<path d="M${cx - 44} ${y - 14} L${cx + 44} ${y - 14} L${cx + 30} ${y + 6} L${cx - 30} ${y + 6} Z" fill="${css.go}" ${INK}/>` +
    `<path d="M${cx - 18} ${y - 14} Q${cx} ${y - 38} ${cx + 18} ${y - 14}" fill="${css.thep}" ${INK2}/>`
  );
}

/** A wooden watchtower on a stone-and-earth foot, with a pennant on its roof (the citadel's far layer). */
function tower(cx: number, baseY: number, s: number): string {
  const footW = 90 * s;
  const footH = 120 * s;
  const cabW = 64 * s;
  const cabH = 46 * s;
  const roofH = 30 * s;
  const top = baseY - footH - cabH;
  const pole = `<path d="M${r(cx)} ${r(top - roofH)} L${r(cx)} ${r(top - roofH - 36 * s)}" ${INK}/>`;
  const flag = `<path d="M${r(cx)} ${r(top - roofH - 36 * s)} L${r(cx + 34 * s)} ${r(top - roofH - 30 * s)} L${r(cx + 24 * s)} ${r(top - roofH - 22 * s)} L${r(cx + 36 * s)} ${r(top - roofH - 14 * s)} L${r(cx)} ${r(top - roofH - 16 * s)} Z" fill="${css.son}" ${INK2}/>`;
  return (
    `<path d="M${r(cx - footW / 2)} ${baseY} L${r(cx - cabW / 2)} ${r(baseY - footH)} L${r(cx + cabW / 2)} ${r(baseY - footH)} L${r(cx + footW / 2)} ${baseY} Z" fill="${css.nghe}" ${INK}/>` +
    `<rect x="${r(cx - cabW / 2)}" y="${r(top)}" width="${r(cabW)}" height="${r(cabH)}" fill="${css.go}" ${INK}/>` +
    `<rect x="${r(cx - cabW * 0.32)}" y="${r(top + cabH * 0.3)}" width="${r(cabW * 0.64)}" height="${r(cabH * 0.4)}" fill="${css.goLo}" ${INK2}/>` +
    `<path d="M${r(cx - cabW / 2 - 12 * s)} ${r(top)} L${r(cx - cabW / 2 + 8 * s)} ${r(top - roofH)} L${r(cx + cabW / 2 - 8 * s)} ${r(top - roofH)} L${r(cx + cabW / 2 + 12 * s)} ${r(top)} Z" fill="${css.thep}" ${INK}/>` +
    pole + flag
  );
}

/** A run of sharpened palisade stakes along the wall top, from x0 to x1. */
function palisade(x0: number, x1: number, baseY: number): string {
  let d = "";
  for (let x = x0; x < x1; x += 24) d += `M${x} ${baseY}v-34l10-12l10 12v34Z`;
  const out = `<path d="${d}" fill="${css.go}" ${INK2}/>`;
  return out;
}

function svgOpen(w: number, h: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`;
}

function far(sky: string, build: () => { back: string; edge: { first: number; last: number } }): string {
  const { back, edge } = build();
  const wm = `<g data-tile-edge="${edge.first},${edge.last}">`;
  return `${svgOpen(W, FAR_H)}<rect width="${W}" height="${FAR_H}" fill="${sky}"/>${wm}${back}</g></svg>`;
}

function farLayer(t: TerrainId): string {
  switch (t) {
    case "village":
      return far(css.paper, () => {
        const hills = ridge(340, 22, 3, 0.6, FAR_H, css.lucHi);
        const near = ridge(400, 14, 5, 2.1, FAR_H, css.luc);
        let items = "";
        const xs = [140, 460, 760, 1090, 1400, 1720, 1990];
        xs.forEach((x, i) => {
          items += wrap(x, 60, (cx) => house(cx, 410 + (i % 2) * 6, 0.9 + rnd(i + 3) * 0.35));
        });
        items += wrap(300, 90, (cx) => banyan(cx, 420, 1.15));
        items += wrap(1250, 90, (cx) => banyan(cx, 420, 1.0));
        items += wrap(1900, 50, (cx) => hedge(cx - 40, 430, 4));
        items += wrap(620, 50, (cx) => hedge(cx - 40, 430, 4));
        const back =
          sun(1500, 120, 52) + clouds([90, 150, 70, 130], 11) + hills.svg + paddy(900, 350, 220, 40) + items + near.svg;
        return { back, edge: { first: hills.first, last: hills.last } };
      });
    case "plain":
      return far(css.paper, () => {
        const lo = ridge(300, 26, 2, 1.2, FAR_H, css.lucLo);
        const hi = ridge(340, 18, 4, 0.2, FAR_H, css.lucHi);
        let fields = "";
        for (let i = 0; i < 8; i++) fields += wrap(i * 256 + 128, 150, (cx) => paddy(cx - 100, 372 + (i % 2) * 6, 200, 70));
        const back =
          sun(540, 130, 64) + clouds([80, 140, 100], 31) + lo.svg + hi.svg + fields +
          `<path d="M0 372 L${W} 372" stroke="${css.go}" stroke-width="6" fill="none"/>`;
        return { back, edge: { first: lo.first, last: lo.last } };
      });
    case "bamboo":
      return far(css.paper, () => {
        const hills = ridge(300, 20, 3, 1.5, FAR_H, css.lucLo);
        let back = hills.svg;
        let defs = "";
        for (let v = 0; v < 8; v++) {
          defs += `<g id="b${v}">${bambooStalk(0, 0, 260 + (v >> 1) * 45, v % 2 ? css.lucLo : css.luc, css.lucHi)}</g>`;
        }
        back = `<defs>${defs}</defs>` + back;
        for (let i = 0; i < 26; i++) {
          const x = Math.round((i + 0.5) * (W / 26) + (rnd(i) - 0.5) * 30);
          const v = (i % 4) * 2 + (i % 3 ? 0 : 1);
          back += wrap(x, 60, (cx) => `<use href="#b${v}" x="${cx}" y="470"/>`);
        }
        const front = ridge(466, 8, 7, 0.4, FAR_H, css.lucLo);
        return { back: back + front.svg, edge: { first: hills.first, last: hills.last } };
      });
    case "mountain":
      return far(css.paper, () => {
        let back = sun(1700, 110, 48) + clouds([70, 120, 90], 51);
        const peaksFar: Array<[number, number, number]> = [[200, 300, 200], [620, 340, 260], [1100, 280, 190], [1480, 350, 280], [1900, 310, 220]];
        for (const [x, w, h] of peaksFar) back += wrap(x, w / 2, (cx) => mountain(cx, 400, w, h, css.chamHi, css.cham));
        back += ridge(352, 10, 6, 0.5, 372, css.paperDot).svg;
        const peaksNear: Array<[number, number, number]> = [[60, 260, 150], [460, 300, 190], [900, 280, 160], [1300, 320, 200], [1740, 280, 170]];
        for (const [x, w, h] of peaksNear) back += wrap(x, w / 2, (cx) => mountain(cx, 440, w, h, css.lucLo, css.goLo));
        const base = ridge(446, 10, 4, 0.9, FAR_H, css.luc);
        let trees = "";
        for (let i = 0; i < 12; i++) trees += wrap(i * 170 + 60, 30, (cx) => pine(cx, 452, 0.9 + rnd(i + 7) * 0.4));
        return { back: back + base.svg + trees, edge: { first: base.first, last: base.last } };
      });
    case "river":
      return far(css.paper, () => {
        const bank = ridge(300, 18, 3, 0.3, FAR_H, css.lucHi);
        let back = sun(400, 120, 50) + clouds([80, 130, 100], 71) + bank.svg;
        back += `<rect y="340" width="${W}" height="${FAR_H - 340}" fill="${css.chamHi}"/><path d="M0 340 L${W} 340" ${INK}/>`;
        for (let i = 0; i < 16; i++) {
          const y = 360 + (i % 4) * 28;
          const x = (i * 131) % W;
          back += wrap(x, 40, (cx) => `<path d="M${cx - 30} ${y} Q${cx - 15} ${y - 8} ${cx} ${y} Q${cx + 15} ${y + 8} ${cx + 30} ${y}" fill="none" stroke="${css.manaB}" stroke-width="3" stroke-linecap="round"/>`);
        }
        back += wrap(900, 60, (cx) => stilt(cx, 340));
        back += wrap(1500, 50, (cx) => boat(cx, 410)) + wrap(200, 50, (cx) => boat(cx, 440));
        return { back, edge: { first: bank.first, last: bank.last } };
      });
    case "citadel":
      return far(css.paper, () => {
        const hills = ridge(330, 20, 3, 0.8, FAR_H, css.lucLo);
        const wallTop = 400;
        let back = sun(1500, 130, 56) + clouds([90, 140, 100], 91) + hills.svg;
        // the earth wall, its palisade, then a tower every ~680 px and a gate in the middle
        back += palisade(0, W, wallTop);
        back += `<rect x="0" y="${wallTop}" width="${W}" height="${FAR_H - wallTop}" fill="${css.nghe}"/><path d="M0 ${wallTop} L${W} ${wallTop}" ${INK}/>`;
        for (let x = 0; x < W; x += 128) back += `<path d="M${x} ${wallTop + 40} L${x + 64} ${wallTop + 40}" fill="none" ${INK2}/>`;
        for (const x of [120, 800, 1480]) back += wrap(x, 60, (cx) => tower(cx, FAR_H - 10, 1));
        back += wrap(1140, 80, (cx) => `<rect x="${cx - 60}" y="${wallTop + 30}" width="120" height="${FAR_H - wallTop - 40}" fill="${css.goLo}" ${INK}/>`);
        return { back, edge: { first: hills.first, last: hills.last } };
      });
  }
}

/** Ground strip: transparent above the walkable line (y = SURFACE), earth below it. */
const SURFACE = 28;

/**
 * River ground (spec 5.12: units stand on a bamboo raft): two lashed bamboo poles whose top is
 * the walkable line, floating on a water band. Only its top ~36 px shows above the HUD panel,
 * so the raft is kept thin and the water starts right under it.
 */
function riverGround(): string {
  const POLE = 9;
  const raftTop = SURFACE - 1;
  const waterTop = raftTop + POLE * 2 - 3;
  let out = `${svgOpen(W, GROUND_H)}<g data-raft="bamboo">`;
  // water band under the raft, ripples and a few glints
  out += `<path d="M0 ${waterTop} L${W} ${waterTop} L${W} ${GROUND_H} L0 ${GROUND_H} Z" fill="${css.chamHi}"/>`;
  out += `<path d="M0 ${waterTop + 30} L${W} ${waterTop + 30} L${W} ${GROUND_H} L0 ${GROUND_H} Z" fill="${css.cham}"/>`;
  for (let i = 0; i < 24; i++) {
    const x0 = Math.round(i * 86 + rnd(i + 40) * 40);
    const y = waterTop + 10 + Math.round(rnd(i + 70) * 44);
    out += wrap(x0, 30, (x) => `<path d="M${x - 24} ${y} Q${x - 12} ${y - 5} ${x} ${y} Q${x + 12} ${y + 5} ${x + 24} ${y}" fill="none" stroke="${css.manaB}" stroke-width="3" stroke-linecap="round"/>`);
  }
  // two poles along the lane: light top pole, darker lower pole, ink between
  out += `<rect x="0" y="${raftTop}" width="${W}" height="${POLE}" fill="${css.nghe}"/>`;
  out += `<rect x="0" y="${raftTop + 2}" width="${W}" height="2" fill="${css.ngheHi}"/>`;
  out += `<rect x="0" y="${raftTop + POLE}" width="${W}" height="${POLE}" fill="${css.ngheLo}"/>`;
  out += `<path d="M0 ${raftTop} L${W} ${raftTop}" fill="none" ${INK}/>`;
  out += `<path d="M0 ${raftTop + POLE} L${W} ${raftTop + POLE}" fill="none" ${INK2}/>`;
  out += `<path d="M0 ${raftTop + POLE * 2} L${W} ${raftTop + POLE * 2}" fill="none" ${INK}/>`;
  // bamboo nodes, staggered between the two poles
  for (let x = 23; x < W; x += 64) {
    out += `<path d="M${x} ${raftTop + 1} L${x} ${raftTop + POLE - 1}" ${INK2}/>`;
    out += `<path d="M${x + 32} ${raftTop + POLE + 1} L${x + 32} ${raftTop + POLE * 2 - 1}" ${INK2}/>`;
  }
  // rope lashings every 128 px, and a ripple where the raft meets the water
  for (let x = 64; x < W; x += 128) {
    out += `<rect x="${x - 4}" y="${raftTop - 1}" width="8" height="${POLE * 2 + 2}" rx="2" fill="${css.go}" ${INK2}/>`;
    out += `<path d="M${x + 20} ${waterTop + 4} q10 -4 20 0" fill="none" stroke="${css.da}" stroke-width="2" stroke-linecap="round"/>`;
  }
  return `${out}</g></svg>`;
}

function groundLayer(t: TerrainId): string {
  if (t === "river") return riverGround();
  const palette: Record<Exclude<TerrainId, "river">, { top: string; mid: string; low: string; dot: string }> = {
    village: { top: css.lucHi, mid: css.daLo, low: css.go, dot: css.paperDot },
    plain: { top: css.lucHi, mid: css.go, low: css.goLo, dot: css.daLo },
    bamboo: { top: css.luc, mid: css.ngheLo, low: css.go, dot: css.nghe },
    mountain: { top: css.paperDot, mid: css.thep, low: css.goLo, dot: css.da },
    // packed earth in front of the walls, like the painted citadel ground
    citadel: { top: css.nghe, mid: css.ngheLo, low: css.go, dot: css.goLo },
  };
  const p = palette[t];
  const pts: string[] = [];
  for (let x = 0; x <= W; x += 32) pts.push(`${x} ${r(SURFACE + 3 * Math.sin((x / W) * Math.PI * 2 * 16))}`);
  const edge = pts.join(" L");
  let out = `${svgOpen(W, GROUND_H)}`;
  out += `<path d="M${edge} L${W} ${GROUND_H} L0 ${GROUND_H} Z" fill="${p.mid}"/>`;
  out += `<path d="M0 ${SURFACE + 34} L${W} ${SURFACE + 34} L${W} ${GROUND_H} L0 ${GROUND_H} Z" fill="${p.low}"/>`;
  out += `<path d="M${edge} L${W} ${SURFACE + 14} L0 ${SURFACE + 14} Z" fill="${p.top}"/>`;
  out += `<path d="M${edge}" fill="none" ${INK}/>`;
  out += `<path d="M0 ${SURFACE + 34} L${W} ${SURFACE + 34}" fill="none" ${INK2}/>`;
  // Details every ~64px, wrapping cleanly because they are clipped by the viewBox.
  let det = "";
  for (let i = 0; i < 40; i++) {
    const x0 = Math.round(i * 51 + rnd(i + 5) * 30);
    const y = SURFACE + 50 + Math.round(rnd(i + 90) * 60);
    det += wrap(x0, 40, (x) => {
      if (t === "mountain") {
        return `<path d="M${x} ${y} l9 -7 l12 2 l6 7 l-8 5 l-14 -1 Z" fill="${css.da}" ${INK2}/>`;
      }
      if (t === "bamboo") {
        return `<path d="M${x} ${y} q12 -9 26 0 q-12 5 -26 0 Z" fill="${p.dot}" ${INK2}/>`;
      }
      return `<circle cx="${x}" cy="${y}" r="${3 + (i % 3)}" fill="${p.dot}" ${INK2}/>`;
    });
    if (i % 2 === 0) {
      const gx = Math.round(i * 51 + 20);
      det += wrap(gx, 20, (g) => `<path d="M${g} ${SURFACE + 2} l-4 -12 M${g + 4} ${SURFACE + 2} l1 -15 M${g + 8} ${SURFACE + 2} l5 -11" stroke="${css.lucLo}" stroke-width="2" stroke-linecap="round" fill="none"/>`);
    }
  }
  return `${out}${det}</svg>`;
}

export function terrainLayers(t: TerrainId): { far: string; ground: string } {
  return { far: farLayer(t), ground: groundLayer(t) };
}

export const WALKABLE_Y = SURFACE;

/** Token for the fill under the ground strip (down to the screen edge): water under the raft. */
export function groundUnderToken(t: TerrainId): "goLo" | "cham" {
  return t === "river" ? "cham" : "goLo";
}
