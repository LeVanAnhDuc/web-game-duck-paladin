import Phaser from "phaser";
import { queueSceneryArt, queueUnitArt } from "../art/loadArt";
import { content } from "../content";
import { buildBattleConfig } from "../core/battle/config";
import { barrierX, createBattle, type BattleEvent, type BattleState } from "../core/battle/state";
import type { Profile } from "../core/profile";
import type { StageDef } from "../core/types";
import { GAME_H } from "../platform/device";
import { prefersReducedMotion } from "../platform/device";
import { loadProfile } from "../platform/storage";
import { expectedProfileAt } from "../sim/expectedProfile";
import { ROTATE_OVERLAY_EVENT, rotateOverlayVisible } from "../ui/rotateOverlay";
import { dust, skillRing } from "./battle/fx";
import { GROUND_Y, PX_PER_UNIT, diffUnits, snapshotUnits, worldX, type UnitSnapshot } from "./battle/layout";
import { createLoop, type BattleLoop } from "./battle/loop";
import { InputMapper } from "./battle/input";
import { bindKeyboard } from "./battle/inputBinding";
import { UnitView } from "./battle/unitView";
import { BattleWorld } from "./battle/world";
import { HUD_SCENE, type HudBridge } from "./BattleHudScene";
import type { BattleStartData } from "./LauncherScene";

declare global {
  interface Window {
    /** DEV only: the running battle, for the smoke test and the console. */
    __duck?: { state: BattleState; loop: BattleLoop };
  }
}

const FOLLOW_LERP = 0.1;

export class BattleScene extends Phaser.Scene {
  private launch!: BattleStartData;
  private stage!: StageDef;
  private profile!: Profile;
  private loop!: BattleLoop;
  private world!: BattleWorld;
  private mapper!: InputMapper;
  private unbindKeys?: () => void;
  private readonly views = new Map<number, UnitView>();
  private snapshot: Map<number, UnitSnapshot> = new Map();
  private readonly camTarget = { x: 0, y: GAME_H / 2 };
  private reduced = false;
  /** World px the minimap asks the camera to look at; null = follow the hero. */
  private peekX: number | null = null;
  private menuOpen = false;
  private frameEvents: readonly BattleEvent[] = [];

  constructor() {
    super("Battle");
  }

  init(data: BattleStartData): void {
    this.launch = data;
    this.views.clear();
    this.snapshot = new Map();
    this.peekX = null;
    this.menuOpen = false;
    this.frameEvents = [];
  }

  preload(): void {
    const stage = content.stages.find((s) => s.index === this.launch.stageIndex);
    if (!stage) throw new Error(`unknown stage index: ${this.launch.stageIndex}`);
    this.stage = stage;
    this.profile =
      this.launch.preset === "expected"
        ? expectedProfileAt(content, stage.index)
        : loadProfile(content).profile;

    const ids = new Set<string>([this.launch.heroId, ...stage.enemyPool, stage.eliteId]);
    if (stage.bossId) ids.add(stage.bossId);
    for (const id of content.heroes[this.launch.heroId]?.uniqueUnitIds ?? []) ids.add(id);
    for (const u of Object.values(content.units)) if (u.side === "player") ids.add(u.id);
    queueUnitArt(this, [...ids]);
    queueSceneryArt(this, stage.terrain);
  }

  create(): void {
    this.reduced = prefersReducedMotion();
    const seed = Math.floor(Math.random() * 0x7fffffff);
    const cfg = buildBattleConfig(
      this.profile,
      content,
      this.stage,
      this.launch.difficulty,
      this.launch.heroId,
      seed,
    );
    const state = createBattle(cfg);
    this.loop = createLoop(state);

    this.world = new BattleWorld(this, this.stage, worldX(barrierX(state)), this.reduced);
    const cam = this.cameras.main;
    cam.setBounds(this.world.bounds.x, 0, this.world.bounds.width, GAME_H);
    this.camTarget.x = worldX(state.hero.x);
    cam.startFollow(this.camTarget, false, FOLLOW_LERP, FOLLOW_LERP);

    this.mapper = new InputMapper({ onTogglePause: () => this.togglePause() });
    this.unbindKeys = bindKeyboard(this, this.mapper);
    this.bindPauseSources();
    this.syncUnits(0);

    const bridge: HudBridge = {
      state,
      mapper: this.mapper,
      events: () => this.frameEvents,
      view: () => {
        const v = this.cameras.main.worldView;
        return { left: v.x / PX_PER_UNIT, right: (v.x + v.width) / PX_PER_UNIT };
      },
      peek: (x) => {
        this.peekX = x === null ? null : worldX(x);
      },
      menuOpen: () => this.menuOpen,
      togglePause: () => this.togglePause(),
      worldLeft: this.world.bounds.x / PX_PER_UNIT,
      worldRight: (this.world.bounds.x + this.world.bounds.width) / PX_PER_UNIT,
    };
    this.scene.launch(HUD_SCENE, bridge);

    if (import.meta.env.DEV) window.__duck = { state, loop: this.loop };
    this.events.once("shutdown", () => this.teardown());
  }

  update(time: number, delta: number): void {
    const events = this.loop.tick(delta, this.mapper.drain());
    this.frameEvents = events;
    this.handleEvents(events);
    // TEMPORARY until the card offer exists (Task 7): the loop pauses itself with `card`
    // on missionComplete; with no offer to show, resume right away.
    if (events.some((e) => e.type === "missionComplete")) this.loop.resume("card");
    this.syncUnits(time);
    this.camTarget.x = this.peekX ?? worldX(this.loop.state.hero.x);
  }

  /** Esc / P, the pause button and "Tiếp tục" all land here. */
  private togglePause(): void {
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen) this.loop.pause("menu");
    else this.loop.resume("menu");
  }

  private handleEvents(events: BattleEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case "barrierDown":
          this.world.breakBarrier();
          break;
        case "baseHit":
          this.world.hitBase(e.side);
          break;
        case "skillCast":
          skillRing(this, worldX(e.x), GROUND_Y);
          break;
        case "spawned": {
          const u = this.loop.state.units.find((c) => c.id === e.id);
          if (u) dust(this, worldX(u.x), GROUND_Y, this.reduced);
          break;
        }
        default:
          break;
      }
    }
  }

  /** Creates, moves, animates and retires unit views to match `state.units`. */
  private syncUnits(time: number): void {
    const units = this.loop.state.units;
    const changes = diffUnits(this.snapshot, units);
    const alive = new Set<number>();
    for (const u of units) {
      alive.add(u.id);
      let view = this.views.get(u.id);
      if (!view) {
        view = new UnitView(this, u, content);
        this.views.set(u.id, view);
      }
      const ch = changes.get(u.id);
      view.syncFrom(u, ch?.dx ?? 0);
      if (ch?.attacked) view.playAttack();
      if (ch?.hurt) view.playHit();
    }
    for (const [id, view] of this.views) {
      if (alive.has(id)) continue;
      this.views.delete(id);
      view.playDeath();
    }
    for (const view of this.views.values()) view.animate(time);
    this.snapshot = snapshotUnits(units);
  }

  /** Tab hidden / screen locked and the rotate cover both freeze the battle (Review Focus 1). */
  private bindPauseSources(): void {
    const onVisibility = (): void => {
      if (document.hidden) this.loop.pause("hidden");
      else this.loop.resume("hidden");
    };
    const onRotate = (e: Event): void => {
      const visible = (e as CustomEvent<{ visible: boolean }>).detail?.visible ?? rotateOverlayVisible();
      if (visible) this.loop.pause("rotate");
      else this.loop.resume("rotate");
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener(ROTATE_OVERLAY_EVENT, onRotate);
    onVisibility();
    if (rotateOverlayVisible()) this.loop.pause("rotate");
    this.unbind = () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener(ROTATE_OVERLAY_EVENT, onRotate);
    };
  }

  private unbind?: () => void;

  private teardown(): void {
    this.unbind?.();
    this.unbind = undefined;
    this.unbindKeys?.();
    this.unbindKeys = undefined;
    this.mapper.reset();
    this.scene.stop(HUD_SCENE);
    for (const v of this.views.values()) v.destroy();
    this.views.clear();
    if (import.meta.env.DEV && window.__duck?.loop === this.loop) delete window.__duck;
  }
}
