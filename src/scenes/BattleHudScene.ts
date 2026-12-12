import Phaser from "phaser";
import type { BattleEvent, BattleState } from "../core/battle/state";
import { isTouch, minTouchLogical, prefersReducedMotion } from "../platform/device";
import { ControlPanel, queueControlPanelArt } from "../ui/hud/controlPanel";
import { hudModel } from "../ui/hud/hudModel";
import { EdgeCues, Minimap } from "../ui/hud/minimap";
import { PausePanel } from "../ui/hud/pausePanel";
import { TopBar } from "../ui/hud/topBar";
import type { InputMapper } from "./battle/input";

export const HUD_SCENE = "BattleHud";

/** What the HUD needs from the running battle. Distances are core x units. */
export interface HudBridge {
  state: BattleState;
  mapper: InputMapper;
  /** This frame's battle events (empty while paused). */
  events(): readonly BattleEvent[];
  /** The main camera's visible range. */
  view(): { left: number; right: number };
  /** Hold-to-peek from the minimap; null = follow the hero again. */
  peek(x: number | null): void;
  /** True while the pause menu holds the battle. */
  menuOpen(): boolean;
  /** Opens / closes the pause menu (pause button, Tiếp tục, Esc / P). */
  togglePause(): void;
  worldLeft: number;
  worldRight: number;
}

/**
 * The battle HUD, a scene of its own launched on top of BattleScene. Why a scene and not
 * scroll-factor-0 objects in BattleScene: its camera never scrolls, shakes or peeks with
 * the world camera, so the controls stay put and their hit areas stay in screen space;
 * and being the top scene it gets every pointer first, so a tap on a control never falls
 * through to the world. It only reads the battle state and writes to the input mapper.
 */
export class BattleHudScene extends Phaser.Scene {
  private bridge!: HudBridge;
  private panel?: ControlPanel;
  private topBar?: TopBar;
  private minimap?: Minimap;
  private edges?: EdgeCues;
  private pausePanel?: PausePanel;
  private builtFor = "";

  constructor() {
    super(HUD_SCENE);
  }

  init(bridge: HudBridge): void {
    this.bridge = bridge;
  }

  preload(): void {
    const { skills } = this.bridge.state.cfg;
    const ids = [signatureId(this.bridge.state), ...skills.slots.flatMap((s) => (s ? [s.def.id] : []))];
    queueControlPanelArt(this, ids);
  }

  create(): void {
    this.build();
    const onResize = (): void => {
      if (this.scene.isActive()) this.build();
    };
    this.scale.on("resize", onResize);
    this.events.once("shutdown", () => {
      this.scale.off("resize", onResize);
      this.clear();
      this.builtFor = "";
    });
  }

  /** (Re)builds every control for the current touch size; a no-op if nothing changed. */
  private build(): void {
    const mt = minTouchLogical(this);
    const touch = isTouch();
    const key = `${mt}|${touch}`;
    if (key === this.builtFor) return;
    this.builtFor = key;
    this.clear();
    const b = this.bridge;
    const model = hudModel(b.state);
    this.panel = new ControlPanel(this, { mt, touch, mapper: b.mapper, model });
    this.topBar = new TopBar(this, {
      mt,
      touch,
      onPause: () => b.togglePause(),
    });
    this.minimap = new Minimap(this, {
      mt,
      y: this.topBar.layout.bottom + 6,
      worldLeft: b.worldLeft,
      worldRight: b.worldRight,
      peek: (x) => b.peek(x),
    });
    this.edges = new EdgeCues(this, prefersReducedMotion());
    this.syncPause(mt, touch, true);
  }

  private clear(): void {
    this.panel?.destroy();
    this.topBar?.destroy();
    this.minimap?.destroy();
    this.edges?.destroy();
    this.pausePanel?.destroy();
    this.panel = this.topBar = this.minimap = this.edges = this.pausePanel = undefined;
  }

  update(): void {
    const b = this.bridge;
    const view = b.view();
    const m = hudModel(b.state, { events: b.events(), view });
    this.topBar?.update(m);
    this.panel?.update(m);
    this.minimap?.update(b.state, view);
    this.edges?.update(m);
    this.syncPause(minTouchLogical(this), isTouch(), false);
  }

  /** Shows the pause cover while the menu pause holds (rebuilt on re-layout). */
  private syncPause(mt: number, touch: boolean, rebuild: boolean): void {
    const open = this.bridge.menuOpen();
    if (rebuild) {
      this.pausePanel?.destroy();
      this.pausePanel = undefined;
    }
    if (open && !this.pausePanel) {
      this.pausePanel = new PausePanel(this, {
        mt,
        touch,
        onResume: () => this.bridge.togglePause(),
      });
    } else if (!open && this.pausePanel) {
      this.pausePanel.destroy();
      this.pausePanel = undefined;
    }
  }
}

const signatureId = (s: BattleState): string => s.cfg.skills.signature.id;
