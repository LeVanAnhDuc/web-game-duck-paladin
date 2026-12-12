import Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import { cssPerGamePx, GAME_H, GAME_W } from "../platform/device";
import type { GearInfo } from "./gearInfo";
import { clampText, fontPx, textStyleFor } from "./hud/draw";
import { LONG_PRESS_MS, placePopover, pressOutcome, type Rect } from "./popoverModel";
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

    const tier = tierStyle(info.tier, "gear");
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
    this.root = s.add.container(at.x, at.y, [g, ...parts]).setDepth(DEPTH);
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

/** The zone's box in game px (zones in the Hub and HUD are never scaled). */
function zoneRect(zone: Phaser.GameObjects.Zone): Rect {
  const b = zone.getBounds();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}

export interface InfoBinding {
  /** Called for a tap (mouse click, or a short still touch); never after a long press. */
  onTap?: (p: Phaser.Input.Pointer) => void;
  /** Called on a mouse press (the HUD acts on press with a mouse, as before). */
  onMouseDown?: (p: Phaser.Input.Pointer) => void;
  /** False while a press must not count as a tap (a scroll list that was dragged). */
  canTap?: () => boolean;
  /** Anchor rect override; default the zone's bounds. */
  anchor?: () => Rect;
}

/**
 * Hover (mouse) or long-press (touch, LONG_PRESS_MS) on `zone` shows `info` in the scene's
 * popover. A long press swallows its release, so it never equips, buys or casts. The hold
 * is timed on the wall clock: Phaser's clock runs on capped frame deltas and lags on a
 * slow frame, which made a held finger wait far longer than 400 ms.
 */
export function bindInfo(
  scene: Phaser.Scene,
  zone: Phaser.GameObjects.Zone,
  info: () => GearInfo | null,
  b: InfoBinding = {},
): void {
  const pop = Popover.for(scene);
  const anchor = (): Rect => b.anchor?.() ?? zoneRect(zone);
  let press: { id: number; x: number; y: number; at: number; timer: ReturnType<typeof setTimeout>; moved: number } | null = null;
  const movePx = (): number => MOVE_CSS / Math.max(0.01, cssPerGamePx(scene));
  const open = (): void => {
    const i = info();
    if (i) pop.show(anchor(), i, zone);
  };
  const cancel = (): void => {
    if (press) clearTimeout(press.timer);
    press = null;
  };

  zone.on("pointerover", (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) open();
  });
  zone.on("pointerout", (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) pop.hideFor(zone);
  });
  zone.on("pointerdown", (p: Phaser.Input.Pointer) => {
    if (!p.wasTouch) {
      b.onMouseDown?.(p);
      return;
    }
    cancel();
    press = { id: p.id, x: p.x, y: p.y, at: performance.now(), moved: 0, timer: setTimeout(open, LONG_PRESS_MS) };
  });
  const onMove = (p: Phaser.Input.Pointer): void => {
    if (!press || press.id !== p.id) return;
    press.moved = Math.max(press.moved, Math.hypot(p.x - press.x, p.y - press.y));
    if (press.moved > movePx()) cancel();
  };
  scene.input.on("pointermove", onMove);
  zone.once("destroy", () => {
    scene.input.off("pointermove", onMove);
    cancel();
    pop.hideFor(zone);
  });
  zone.on("pointerup", (p: Phaser.Input.Pointer) => {
    if (b.canTap && !b.canTap()) {
      cancel();
      return;
    }
    if (!p.wasTouch) {
      b.onTap?.(p);
      return;
    }
    if (!press || press.id !== p.id) return;
    const outcome = pressOutcome(performance.now() - press.at, press.moved, movePx());
    cancel();
    if (outcome === "tap") b.onTap?.(p);
    else if (outcome === "info" && !pop.isOpen) open();
  });
}
