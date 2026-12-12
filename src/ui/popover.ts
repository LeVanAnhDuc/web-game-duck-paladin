import Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import { cssPerGamePx, GAME_H, GAME_W } from "../platform/device";
import type { GearInfo } from "./gearInfo";
import { clampText, fontPx, textStyleFor } from "./hud/draw";
import { LONG_PRESS_MS, placePopover, releaseAction, type Rect } from "./popoverModel";
import { bandCamera, clipRect, inCameraBand, OVERLAY_REGION_Y, throughCamera } from "./screenSpace";
import { tierStyle } from "./tiers";

const { color, css, stroke, radius } = TOKENS;

/** Above every panel, overlay and toast of the Hub and the HUD. */
const DEPTH = 5000;
const PAD = 12;
/** A finger that travels this far (CSS px) is dragging, not holding. */
const MOVE_CSS = 8;

/**
 * The skill / item popover (FR-40): one per scene, drawn on the scene itself so a Hub
 * re-render (which destroys the panel layer) never leaves a stale one behind. Showing a
 * new one replaces the old; it hides on pointer out, a press anywhere, and scene shutdown.
 */
export class Popover {
  private static readonly byScene = new WeakMap<Phaser.Scene, Popover>();
  private root: Phaser.GameObjects.Container | null = null;
  /** Who opened the current popover (a zone), so a late pointer-out of another zone keeps it. */
  private owner: unknown = null;

  static for(scene: Phaser.Scene): Popover {
    let p = Popover.byScene.get(scene);
    if (!p) {
      p = new Popover(scene);
      Popover.byScene.set(scene, p);
    }
    return p;
  }

  private constructor(private readonly scene: Phaser.Scene) {
    const hide = (): void => this.hide();
    // a lifted finger also "leaves" the canvas: only a mouse leaving it dismisses
    const out = (): void => {
      if (!scene.input.activePointer.wasTouch) this.hide();
    };
    scene.input.on("pointerdown", hide);
    scene.input.on("gameout", out);
    scene.events.once("shutdown", () => {
      scene.input.off("pointerdown", hide);
      scene.input.off("gameout", out);
      this.hide();
      Popover.byScene.delete(scene);
    });
  }

  get isOpen(): boolean {
    return this.root !== null;
  }

  show(anchor: Rect, info: GearInfo, owner: unknown = null): void {
    this.hide();
    const s = this.scene;
    const w = Math.max(300, fontPx(s, 15) * 19);
    const inner = w - 2 * PAD;
    const parts: Phaser.GameObjects.Text[] = [];
    let y = PAD;
    const line = (text: string, role: "display" | "body", size: number, fill: string, weight?: "500" | "700", lines = 2): void => {
      const tx = s.add.text(PAD, y, text, textStyleFor(s, role, size, fill, weight)).setOrigin(0, 0);
      clampText(tx, inner, lines);
      parts.push(tx);
      y += tx.height + 4;
    };
    line(info.title, "display", 22, css.ink, undefined, 1);
    line(info.type, "body", 14, css.goLo, "700", 1);
    line(info.effect, "body", 15, css.ink, "700", 3);
    if (info.next !== null) line(info.next, "body", 14, css.lucLo, "700", 2);
    if (info.cost !== null) line(info.cost, "body", 14, css.chamLo, "700", 2);
    const h = y + PAD - 4;

    const tier = tierStyle(info.tier, info.tierKind ?? "gear");
    const g = s.add.graphics();
    if (tier.glow !== null) {
      g.fillStyle(tier.glow, 1);
      g.fillRoundedRect(-4, -4, w + 8, h + 8, radius.cell + 4);
    }
    g.fillStyle(color.ink, 1);
    g.fillRoundedRect(0, 4, w, h, radius.cell);
    g.fillStyle(color.paper, 1);
    g.fillRoundedRect(0, 0, w, h, radius.cell);
    g.lineStyle(stroke.main, color.ink, 1);
    g.strokeRoundedRect(0, 0, w, h, radius.cell);
    if (info.tier !== "plain") {
      g.lineStyle(stroke.small, tier.border, 1);
      g.strokeRoundedRect(4, 4, w - 8, h - 8, radius.cell - 2);
    }
    const at = placePopover(anchor, { w, h }, { w: GAME_W, h: GAME_H });
    // with an overlay camera (the Hub, whose scroll lists have a camera of their own) the
    // popover lives in the overlay band, so it draws above the lists
    const overlay = overlays.get(s);
    const band = overlay ? OVERLAY_REGION_Y : 0;
    this.root = s.add.container(at.x, at.y + band, [g, ...parts]).setDepth(DEPTH);
    // only the overlay camera draws it (the others would only cull it, every frame)
    if (overlay) for (const c of s.cameras.cameras) if (c !== overlay) c.ignore(this.root);
    this.owner = owner;
  }

  hide(): void {
    this.root?.destroy();
    this.root = null;
    this.owner = null;
  }

  /** Hides only if `owner` opened the current popover. */
  hideFor(owner: unknown): void {
    if (this.owner === owner) this.hide();
  }
}

const overlays = new WeakMap<Phaser.Scene, Phaser.Cameras.Scene2D.Camera>();

/** Keeps `obj` (the Hub's panel layer) out of the overlay camera. */
export function ignoreOnOverlay(scene: Phaser.Scene, obj: Phaser.GameObjects.GameObject): void {
  overlays.get(scene)?.ignore(obj);
}

/**
 * A full-screen camera over the overlay band, created after the scroll-list camera so the
 * popover renders above every list. Call once in `create`.
 */
export function installOverlayCamera(scene: Phaser.Scene): void {
  if (overlays.has(scene)) return;
  const cam = scene.cameras.add(0, 0, GAME_W, GAME_H, false, "overlay");
  cam.setScroll(0, OVERLAY_REGION_Y);
  // objects pinned to the screen (scrollFactor 0, the Hub's sky) would show in every camera
  cam.ignore(scene.children.list);
  overlays.set(scene, cam);
  scene.events.once("shutdown", () => {
    overlays.delete(scene);
    scene.cameras.remove(cam);
  });
}


/**
 * The zone's box on screen in game px. A zone in a scroll list is mapped through the list's
 * camera even when its centre is outside the viewport (a row half under the list edge),
 * then clipped to the viewport, so the popover anchors to the part that can be seen.
 */
function zoneRect(zone: Phaser.GameObjects.Zone): Rect {
  const b = zone.getBounds();
  const world = { x: b.x, y: b.y, w: b.width, h: b.height };
  if (!inCameraBand(b.y)) return world;
  const cam = bandCamera(zone.scene, b.y);
  if (!cam) return world;
  const r = throughCamera(cam, world);
  return clipRect(r, { x: cam.x, y: cam.y, w: cam.width, h: cam.height }) ?? r;
}

export interface InfoBinding {
  /** A tap: a mouse click, or a touch release that `releaseAction` lets through. */
  onTap?: (p: Phaser.Input.Pointer) => void;
  /** A mouse press (the HUD casts on press with a mouse, as before). */
  onMouseDown?: (p: Phaser.Input.Pointer) => void;
  /** A finger landing on the zone (press feedback; the action waits for the release). */
  onTouchDown?: (p: Phaser.Input.Pointer) => void;
  /** Touch rule, see `releaseAction`. Default `tapOrInfo`. */
  mode?: "tapOrInfo" | "actUnlessOpened";
  /** Anchor rect override; default the zone's visible box. */
  anchor?: () => Rect;
}

/**
 * Hover (mouse) or long-press (touch, LONG_PRESS_MS) on `zone` shows `info` in the scene's
 * popover. A long press that opened it swallows its release, so it never equips, buys or
 * casts. The hold is timed on the wall clock: Phaser's clock runs on capped frame deltas
 * and lags on a slow frame, which made a held finger wait far longer than 400 ms. A finger
 * lifted anywhere ends the press, so no popover pops up after the finger is gone.
 */
export function bindInfo(
  scene: Phaser.Scene,
  zone: Phaser.GameObjects.Zone,
  info: () => GearInfo | null,
  b: InfoBinding = {},
): void {
  const pop = Popover.for(scene);
  const mode = b.mode ?? "tapOrInfo";
  const anchor = (): Rect => b.anchor?.() ?? zoneRect(zone);
  let press: { id: number; x: number; y: number; at: number; timer: ReturnType<typeof setTimeout>; moved: number; opened: boolean } | null = null;
  let mouseArmed = false;
  const movePx = (): number => MOVE_CSS / Math.max(0.01, cssPerGamePx(scene));
  const open = (): boolean => {
    const i = info();
    if (!i) return false;
    pop.show(anchor(), i, zone);
    return true;
  };
  const cancel = (): void => {
    if (press) clearTimeout(press.timer);
    press = null;
  };

  zone.on("pointerover", (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) open();
  });
  zone.on("pointerout", (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) {
      pop.hideFor(zone);
      mouseArmed = false;
    }
  });
  zone.on("pointerdown", (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) {
      mouseArmed = true;
      b.onMouseDown?.(p);
      return;
    }
    cancel();
    const pr = { id: p.id, x: p.x, y: p.y, at: performance.now(), moved: 0, opened: false, timer: setTimeout(() => (pr.opened = open()), LONG_PRESS_MS) };
    press = pr;
    b.onTouchDown?.(p);
  });
  const onMove = (p: Phaser.Input.Pointer): void => {
    if (!press || press.id !== p.id) return;
    press.moved = Math.max(press.moved, Math.hypot(p.x - press.x, p.y - press.y));
    // a HUD button keeps its press while the finger rolls on it
    if (mode === "tapOrInfo" && press.moved > movePx()) cancel();
  };
  // runs after the zone's own pointerup: a finger lifted anywhere else ends the press
  const onUpAnywhere = (p: Phaser.Input.Pointer): void => {
    if (press && press.id === p.id) cancel();
    if (!p.wasTouch) mouseArmed = false;
  };
  scene.input.on("pointermove", onMove);
  scene.input.on("pointerup", onUpAnywhere);
  scene.input.on("pointerupoutside", onUpAnywhere);
  zone.once("destroy", () => {
    scene.input.off("pointermove", onMove);
    scene.input.off("pointerup", onUpAnywhere);
    scene.input.off("pointerupoutside", onUpAnywhere);
    cancel();
    pop.hideFor(zone);
  });
  zone.on("pointerup", (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) {
      // only a release that follows a press here (not the end of a drag from elsewhere)
      if (mouseArmed) b.onTap?.(p);
      mouseArmed = false;
      return;
    }
    if (!press || press.id !== p.id) return;
    const action = releaseAction(mode, { opened: press.opened, heldMs: performance.now() - press.at, movedPx: press.moved }, movePx());
    cancel();
    if (action === "tap") b.onTap?.(p);
    else if (action === "open") open();
  });
}
