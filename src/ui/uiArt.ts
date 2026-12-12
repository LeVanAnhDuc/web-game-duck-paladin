/**
 * Art-backed widgets (FR-55, ADR-0012): the painted kit in public/art/ui/ui.png, drawn as
 * Phaser 9-slices. Every widget asks `uiArtOn(scene)` first and keeps its code-drawn look
 * when the art is absent (no UI_ART, texture not loaded, Canvas renderer, or `?ui=code`).
 *
 * The plate helpers (paperPlate, cellPlate, tierPlate) draw into a Graphics the caller adds
 * to its layer afterwards, so the art cannot simply be added next to it. `underlay` ties
 * images to that Graphics instead: they sit right below it in whatever container it lands
 * in, are destroyed with it and are dropped by its `clear()`. Panels keep calling the same
 * helpers and get the art without knowing about it.
 */
import Phaser from "phaser";
import { UI_ART } from "../art/manifest";
import type { UiPartName } from "../art/uiKit";
import { partScale, sliceFit } from "./uiArtModel";

export const UI_TEXTURE = "ui:atlas";
export const HUB_BG_TEXTURE = "ui:hub_bg";

/** DEV/QA switch: `?ui=code` keeps every widget code-drawn (the fallback look). */
const forcedCode = typeof location !== "undefined" && new URLSearchParams(location.search).get("ui") === "code";

/** Queues the UI atlas (and with `hubBg` the Hub backdrop) once per game; cached keys are skipped. */
export function queueUiArt(scene: Phaser.Scene, opts: { hubBg?: boolean } = {}): void {
  if (!UI_ART || forcedCode) return;
  const base = import.meta.env.BASE_URL;
  if (!scene.textures.exists(UI_TEXTURE)) scene.load.image(UI_TEXTURE, `${base}${UI_ART.atlas}`);
  if (opts.hubBg && UI_ART.hubBg && !scene.textures.exists(HUB_BG_TEXTURE)) scene.load.image(HUB_BG_TEXTURE, `${base}${UI_ART.hubBg}`);
}

/** True when widgets should draw with the painted kit. */
export function uiArtOn(scene: Phaser.Scene): boolean {
  return !forcedCode && UI_ART !== null && scene.renderer.type === Phaser.WEBGL && scene.textures.exists(UI_TEXTURE);
}

/** True when the Hub backdrop painting is loaded. */
export function hubBgOn(scene: Phaser.Scene): boolean {
  return uiArtOn(scene) && scene.textures.exists(HUB_BG_TEXTURE);
}

/** The atlas frame of a part (added to the texture on first use), or null when the kit lacks it. */
export function uiFrame(scene: Phaser.Scene, name: UiPartName): string | null {
  const p = UI_ART?.parts[name];
  if (!p) return null;
  const tex = scene.textures.get(UI_TEXTURE);
  if (!tex.has(name)) tex.add(name, 0, p.x, p.y, p.w, p.h);
  return name;
}

export const uiPart = (name: UiPartName) => UI_ART?.parts[name] ?? null;

/**
 * A part as a 9-slice filling the box (x, y, w, h), top-left origin, at its part scale (or
 * `k0`). Null when the art is off or lacks the part.
 */
export function uiSlice(
  scene: Phaser.Scene,
  name: UiPartName,
  x: number,
  y: number,
  w: number,
  h: number,
  k0?: number,
): Phaser.GameObjects.NineSlice | null {
  const part = uiPart(name);
  if (!part || !uiArtOn(scene) || w <= 0 || h <= 0) return null;
  const frame = uiFrame(scene, name)!;
  const fit = sliceFit(part, w, h, k0 ?? partScale(name, part, w, h));
  const { l, r, t, b } = part.insets;
  const ns = scene.make.nineslice({ x, y, key: UI_TEXTURE, frame, width: fit.sw, height: fit.sh, leftWidth: l, rightWidth: r, topHeight: t, bottomHeight: b }, false);
  ns.setOrigin(0, 0).setScale(fit.k);
  return ns;
}

/** Re-fits an existing slice to a new box (bars resizing their fill): no new object. */
export function refitSlice(ns: Phaser.GameObjects.NineSlice, name: UiPartName, x: number, y: number, w: number, h: number, k0?: number): void {
  const part = uiPart(name);
  if (!part) return;
  const fit = sliceFit(part, w, h, k0 ?? partScale(name, part, w, h));
  ns.setPosition(x, y);
  ns.setScale(fit.k);
  ns.setSize(fit.sw, fit.sh);
}

/** The inner box of a part drawn by `uiSlice` in (x, y, w, h). */
export function innerBox(scene: Phaser.Scene, name: UiPartName, w: number, h: number, k0?: number): { l: number; r: number; t: number; b: number } {
  const part = uiPart(name);
  if (!part) return { l: 0, r: 0, t: 0, b: 0 };
  void scene;
  const { k } = sliceFit(part, w, h, k0 ?? partScale(name, part, w, h));
  return { l: part.inner.l * k, r: part.inner.r * k, t: part.inner.t * k, b: part.inner.b * k };
}

/**
 * The painted round button (vermilion disc in a gold ring) of diameter `d` centred on
 * (cx, cy), under `g`; the caller draws its glyph into `g`. False when the art is off.
 */
export function roundPlate(g: Phaser.GameObjects.Graphics, cx: number, cy: number, d: number): boolean {
  const disc = uiSlice(g.scene, "roundButton", cx - d / 2, cy - d / 2, d, d, d / (uiPart("roundButton")?.h ?? d));
  if (!disc) return false;
  underlay(g, [disc]);
  return true;
}

// -- underlay: images that belong to a Graphics drawn before it reaches its container

const tied = new WeakMap<Phaser.GameObjects.Graphics, Phaser.GameObjects.GameObject[]>();

function place(g: Phaser.GameObjects.Graphics): void {
  const list = tied.get(g);
  if (!list) return;
  const parent = g.parentContainer;
  for (const o of list) {
    if (parent) {
      if (o.parentContainer !== parent) parent.addAt(o, parent.getIndex(g));
      else parent.moveBelow(o as never, g as never);
    } else if (g.displayList) {
      if (o.displayList !== g.displayList) g.scene.add.existing(o);
      g.scene.children.moveBelow(o as never, g as never);
      (o as unknown as { cameraFilter: number }).cameraFilter = g.cameraFilter;
    }
  }
}

/**
 * Ties `objs` to `g`: drawn right below it (in its container, or on the display list when it
 * has none), destroyed with it, and dropped when it is cleared for a redraw.
 */
export function underlay(g: Phaser.GameObjects.Graphics, objs: Phaser.GameObjects.GameObject[]): void {
  let list = tied.get(g);
  if (!list) {
    list = [];
    tied.set(g, list);
    const added = g.addedToScene.bind(g);
    g.addedToScene = () => {
      added();
      place(g);
    };
    const clear = g.clear.bind(g);
    g.clear = () => {
      for (const o of tied.get(g) ?? []) o.destroy();
      tied.get(g)!.length = 0;
      return clear();
    };
    g.once(Phaser.GameObjects.Events.DESTROY, () => {
      for (const o of tied.get(g) ?? []) o.destroy();
      tied.delete(g);
    });
  }
  list.push(...objs);
  place(g);
}
