import Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { cssPerGamePx, prefersReducedMotion } from "../../platform/device";
import { Popover } from "../popover";
import type { Rect } from "../popoverModel";
import { SCROLL_REGION_Y } from "../screenSpace";
import { clampScroll, inertiaStep, isDrag, keepInView, maxScroll, releaseVelocity, thumbRect } from "../scrollModel";
import type { HubContext } from "./panel";

const { color, radius } = TOKENS;

/** Margin inside a list viewport around its cells: room for selection rings and glows. */
export const LIST_PAD = 8;
/** Width a list viewport adds on its right for the scrollbar. */
export const LIST_BAR = 12;

/** A drag starts after this many CSS px (the tap threshold). */
const TAP_CSS = 8;
/** The scrollbar: slim, inside the viewport's right edge. */
const BAR_W = 6;
const BAR_INSET = 3;

/** One camera per scene, kept across renders so cameras never pile up or reorder. */
const cameras = new WeakMap<Phaser.Scene, Phaser.Cameras.Scene2D.Camera>();

/**
 * Creates the scene's list camera. Call once in `create`, before the popover overlay
 * camera, so the popover draws above any list.
 */
export function installScrollCamera(scene: Phaser.Scene): Phaser.Cameras.Scene2D.Camera {
  let cam = cameras.get(scene);
  if (!cam) {
    cam = scene.cameras.add(0, 0, 1, 1, false, "scroll-list");
    cam.setVisible(false);
    // anything already on stage (the Hub's sky, pinned with scrollFactor 0, would otherwise
    // be drawn again by this camera over the panel)
    cam.ignore(scene.children.list);
    cameras.set(scene, cam);
    const c = cam;
    scene.events.once("shutdown", () => {
      cameras.delete(scene);
      scene.cameras.remove(c);
    });
  }
  return cam;
}

/** Where a list keeps its offset between renders (a panel's UI state). */
export interface ScrollHolder {
  scroll: number;
}

/**
 * A vertical scroll list in a Hub panel (FR-43). Panels draw rows into `layer` with the
 * same screen coordinates as without scrolling (row 0 at `view.y`); the list shows them
 * through its camera, scrolled by `holder.scroll`. Mouse wheel, or drag with a fling glide
 * (no glide under reduced motion). A drag is never a tap: wrap tap handlers in `guard`.
 */
export class ScrollList {
  readonly layer: Phaser.GameObjects.Container;
  private readonly cam: Phaser.Cameras.Scene2D.Camera;
  private readonly bar: Phaser.GameObjects.Graphics;
  private contentH = 0;
  private velocity = 0;
  private drag: { id: number; x: number; y: number; start: number; samples: { t: number; y: number }[] } | null = null;
  /** True from the moment the current press became a drag until the next press. */
  private dragged = false;
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly ctx: HubContext,
    private readonly view: Rect,
    private readonly holder: ScrollHolder,
  ) {
    const s = ctx.scene;
    this.cam = installScrollCamera(s);
    // the rows are a scene-level container, not part of the panel layer, so each camera can
    // skip what it never shows: the list camera skips the panel, the others skip the rows
    this.layer = s.add.container(0, SCROLL_REGION_Y - view.y);
    ctx.layer.once("destroy", () => this.layer.destroy());
    this.cam.ignore(ctx.layer);
    for (const c of s.cameras.cameras) if (c !== this.cam) c.ignore(this.layer);
    this.bar = s.add.graphics();
    ctx.layer.add(this.bar);
    this.cam.setViewport(view.x, view.y, view.w, view.h);
    this.cam.setVisible(true);

    const on = <T extends unknown[]>(ev: string, fn: (...a: T) => void): void => {
      s.input.on(ev, fn);
      this.off.push(() => s.input.off(ev, fn));
    };
    on("wheel", (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (!this.inside(p)) return;
      this.velocity = 0;
      this.scrollTo(this.holder.scroll + dy);
    });
    on("pointerdown", (p: Phaser.Input.Pointer) => {
      // a press that catches a gliding list only stops it: it counts as a drag, never a tap
      this.dragged = this.velocity !== 0 && this.inside(p);
      this.velocity = 0;
      if (!this.inside(p)) return;
      this.drag = { id: p.id, x: p.x, y: p.y, start: this.holder.scroll, samples: [{ t: performance.now(), y: p.y }] };
    });
    on("pointermove", (p: Phaser.Input.Pointer) => {
      const d = this.drag;
      if (!d || d.id !== p.id || !p.isDown) return;
      if (!this.dragged && isDrag(p.x - d.x, p.y - d.y, TAP_CSS / Math.max(0.01, cssPerGamePx(s)))) this.dragged = true;
      if (!this.dragged) return;
      d.samples.push({ t: performance.now(), y: p.y });
      if (d.samples.length > 12) d.samples.shift();
      this.scrollTo(d.start + (d.y - p.y));
    });
    const up = (p: Phaser.Input.Pointer): void => {
      const d = this.drag;
      if (!d || d.id !== p.id) return;
      this.drag = null;
      // content follows the finger, so the glide goes against the pointer's own speed
      if (this.dragged && !prefersReducedMotion()) this.velocity = -releaseVelocity(d.samples);
    };
    on("pointerup", up);
    on("pointerupoutside", up);
    const tick = (_t: number, dt: number): void => this.glide(dt);
    s.events.on("update", tick);
    this.off.push(() => s.events.off("update", tick));
    this.layer.once("destroy", () => this.destroy());
  }

  /** Sets the content height (bottom of the last row, from `view.y`) and applies the offset. */
  setContentHeight(h: number): void {
    this.contentH = h;
    this.scrollTo(this.holder.scroll, false);
  }

  /** Scrolls the least so the band [top, bottom] (screen y at offset 0) is in view. */
  reveal(top: number, bottom: number): void {
    this.scrollTo(keepInView(this.holder.scroll, top - this.view.y, bottom - this.view.y, this.view.h), false);
  }

  /** `fn` that does nothing when the press was a drag or started outside the viewport. */
  guard<A extends unknown[]>(fn: (...a: A) => void): (...a: A) => void {
    return (...a: A) => {
      if (this.dragged) return;
      fn(...a);
    };
  }

  private inside(p: Phaser.Input.Pointer): boolean {
    const v = this.view;
    return p.x >= v.x && p.x <= v.x + v.w && p.y >= v.y && p.y <= v.y + v.h;
  }

  private scrollTo(offset: number, hidePopover = true): void {
    const next = clampScroll(offset, this.contentH, this.view.h);
    if (hidePopover && next !== this.holder.scroll) Popover.for(this.ctx.scene).hide();
    this.holder.scroll = next;
    this.cam.setScroll(this.view.x, SCROLL_REGION_Y + next);
    this.drawBar();
  }

  private glide(dt: number): void {
    if (this.velocity === 0 || this.drag) return;
    const r = inertiaStep({ offset: this.holder.scroll, velocity: this.velocity }, Math.min(dt, 50), maxScroll(this.contentH, this.view.h));
    this.velocity = r.velocity;
    this.scrollTo(r.offset);
  }

  private drawBar(): void {
    const g = this.bar;
    g.clear();
    const v = this.view;
    const trackH = v.h - 2 * BAR_INSET;
    const th = thumbRect(this.holder.scroll, this.contentH, v.h, trackH);
    if (!th) return;
    const x = v.x + v.w - BAR_W - BAR_INSET;
    g.fillStyle(color.scrollTrack, 0.8);
    g.fillRoundedRect(x, v.y + BAR_INSET, BAR_W, trackH, BAR_W / 2);
    g.fillStyle(color.scrollThumb, 1);
    g.fillRoundedRect(x, v.y + BAR_INSET + th.y, BAR_W, th.h, Math.min(radius.bar, BAR_W / 2));
  }

  private destroy(): void {
    for (const f of this.off) f();
    this.off.length = 0;
    this.velocity = 0;
    // the next render's list (if any) shows the camera again
    this.cam.setVisible(false);
  }
}
