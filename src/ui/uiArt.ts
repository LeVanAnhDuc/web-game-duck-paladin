/**
 * Art-backed widgets (FR-55, ADR-0014): the painted kit in public/art/ui/ui.png, drawn as
 * Phaser 9-slices. Every widget asks `uiArtOn(scene)` first and keeps its code-drawn look
 * when the art is absent (no UI_ART, texture not loaded, Canvas renderer, or `?ui=code`).
 *
 * The plate helpers (paperPlate, cellPlate, tierPlate, Bar) draw into a Graphics the caller
 * adds to its layer afterwards, so the art cannot simply be added next to it. `underlay`
 * returns a `PlateArt` handle (src/ui/plateArt.ts) that a per-scene pre-render pass keeps
 * right below that Graphics. Panels keep calling the same helpers and get the art.
 */
import Phaser from "phaser";
import { UI_ART } from "../art/manifest";
import type { UiPartName } from "../art/uiKit";
import { PlateArt, type ArtObjectLike, type PlateHostLike } from "./plateArt";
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

/** Live plate art per scene, synced once per frame before render. */
const plates = new WeakMap<Phaser.Scene, Set<PlateArt>>();

/** An image under a host on the scene's display list (the host is in no container). */
function placeTop(o: ArtObjectLike, host: PlateHostLike): void {
  const g = host as unknown as Phaser.GameObjects.Graphics;
  const obj = o as unknown as Phaser.GameObjects.GameObject;
  if (obj.displayList !== g.displayList) g.scene.add.existing(obj);
  g.scene.children.moveBelow(obj as never, g as never);
  (obj as unknown as { cameraFilter: number }).cameraFilter = g.cameraFilter;
}

function platesOf(scene: Phaser.Scene): Set<PlateArt> {
  let set = plates.get(scene);
  if (!set) {
    const live = new Set<PlateArt>();
    set = live;
    plates.set(scene, live);
    const step = (p: PlateArt): void => {
      if (!p.sync(placeTop)) live.delete(p);
    };
    const sync = (): void => live.forEach(step);
    scene.events.on(Phaser.Scenes.Events.PRE_RENDER, sync);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.PRE_RENDER, sync);
      live.forEach((p) => p.destroy());
      plates.delete(scene);
    });
  }
  return set;
}

/**
 * Ties `objs` (made with `add: false`) to `g`: from the next frame on they sit right below it
 * in its container (or on the display list), follow its visibility and alpha, and are
 * destroyed when it is destroyed or cleared. Returns the handle.
 */
export function underlay(g: Phaser.GameObjects.Graphics, objs: Phaser.GameObjects.GameObject[]): PlateArt {
  const art = new PlateArt(g as unknown as PlateHostLike, objs as unknown as ArtObjectLike[]);
  platesOf(g.scene).add(art);
  g.once(Phaser.GameObjects.Events.DESTROY, () => art.destroy());
  return art;
}

