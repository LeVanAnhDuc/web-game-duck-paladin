import Phaser from "phaser";
import { queueSceneryArt, queueUnitArt, unitTextureKey } from "../art/loadArt";
import { content } from "../content";
import { addCombatant, barrierX, enemyStats, type BattleEvent, type BattleState, type Combatant } from "../core/battle/state";
import type { Profile } from "../core/profile";
import type { StageDef } from "../core/types";
import { t } from "../i18n";
import { GAME_H, GAME_W } from "../platform/device";
import { prefersReducedMotion } from "../platform/device";
import { loadProfile, saveProfile } from "../platform/storage";
import { expectedProfileAt } from "../sim/expectedProfile";
import { ROTATE_OVERLAY_EVENT, rotateOverlayVisible } from "../ui/rotateOverlay";
import { TOKENS } from "../art/tokens";
import { textStyleFor } from "../ui/hud/draw";
import { canPickNow } from "./battle/cardGrace";
import { dust } from "./battle/fx";
import { baseHealLabel, BattleFx } from "./battle/fx/battleFx";
import type { FxContext } from "./battle/fx/skillFx";
import {
  GROUND_Y,
  PX_PER_UNIT,
  diffUnits,
  engagedNow,
  snapshotUnits,
  strikeTarget,
  worldX,
  type UnitSnapshot,
} from "./battle/layout";
import type { BattleLoop } from "./battle/loop";
import { InputMapper } from "./battle/input";
import { createSession, type BattleSession } from "./battle/session";
import { bindKeyboard } from "./battle/inputBinding";
import { UnitView } from "./battle/unitView";
import { BattleWorld } from "./battle/world";
import { HUD_SCENE, type HudBridge } from "./BattleHudScene";
import { nextUnlockedStage, stageByOrder, type BattleStartData } from "../ui/hub/hubModel";
import { HUB_SCENE } from "./HubScene";

declare global {
  interface Window {
    /** DEV only: the running battle, for the smoke test and the console. */
    __duck?: {
      state: BattleState;
      loop: BattleLoop;
      session: BattleSession;
      debug: {
        win: () => void;
        crowd: (perSide?: number) => void;
        /** Fills the skill energy and clears every skill cooldown; `equip` puts a skill in slot 1 (key J). */
        skillReady: (equip?: string) => void;
        /** Spawns `n` of a unit kind just in front of its side (DEV effects check). */
        spawn: (unitId: string, n?: number, x?: number, level?: number) => void;
        /** The battle effects (pool sizes, for the perf check). */
        fx: BattleFx;
      };
    };
  }
}

const FOLLOW_LERP = 0.1;
/** Keys that take a card from the open offer (desktop). */
const CARD_KEYS: Record<string, number> = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 };

export class BattleScene extends Phaser.Scene {
  private launch!: BattleStartData;
  private stage!: StageDef;
  private profile!: Profile;
  private loop!: BattleLoop;
  private session!: BattleSession;
  /** Set once the frame that ended the battle has been drawn: units stop syncing. */
  private frozen = false;
  private world!: BattleWorld;
  private mapper!: InputMapper;
  private unbindKeys?: () => void;
  private readonly views = new Map<number, UnitView>();
  private fx!: BattleFx;
  /** Last frame's units: core drops the dead, so this is where this frame's fallen are found. */
  private prevUnits: readonly Combatant[] = [];
  private readonly fallen: Combatant[] = [];
  private readonly fxCtx: FxContext = {
    units: [],
    view: (id) => this.views.get(id),
  };
  private snapshot: Map<number, UnitSnapshot> = new Map();
  private readonly camTarget = { x: 0, y: GAME_H / 2 };
  private reduced = false;
  /** World px the minimap asks the camera to look at; null = follow the hero. */
  private peekX: number | null = null;
  private menuOpen = false;
  private frameEvents: readonly BattleEvent[] = [];
  /** The offer last seen open and when it opened (performance.now ms), for the pick grace period. */
  private seenOffer: readonly string[] | null = null;
  private offerOpenedAt = 0;

  constructor() {
    super("Battle");
  }

  init(data: BattleStartData): void {
    this.launch = data;
    this.views.clear();
    this.snapshot = new Map();
    this.prevUnits = [];
    this.fallen.length = 0;
    this.peekX = null;
    this.menuOpen = false;
    this.frameEvents = [];
    this.frozen = false;
    this.seenOffer = null;
    this.offerOpenedAt = 0;
  }

  preload(): void {
    const stage = stageByOrder(content, this.launch.stageOrder);
    if (!stage) throw new Error(`unknown stage order: ${this.launch.stageOrder}`);
    this.stage = stage;
    this.profile =
      this.launch.preset === "expected"
        ? expectedProfileAt(content, this.launch.stageOrder)
        : loadProfile(content).profile;

    const ids = new Set<string>([this.launch.heroId, ...stage.enemyPool, stage.eliteId]);
    if (stage.bossId) ids.add(stage.bossId);
    for (const id of content.heroes[this.launch.heroId]?.uniqueUnitIds ?? []) ids.add(id);
    for (const u of Object.values(content.units)) if (u.side === "player") ids.add(u.id);
    queueUnitArt(this, [...ids]);
    queueSceneryArt(this, stage.terrain);
    this.showLoading();
  }

  /** A centred label and progress bar while new art loads (the loader stays idle when everything is cached). */
  private showLoading(): void {
    if (this.load.list.size === 0) return; // everything cached: no loader run, no label
    const { color, css, stroke, radius } = TOKENS;
    const cx = GAME_W / 2;
    const cy = GAME_H / 2;
    const barW = 360;
    const barH = 18;
    const label = this.add.text(cx, cy - 28, t("ui.loading"), textStyleFor(this, "display", 28, css.ink)).setOrigin(0.5);
    const bar = this.add.graphics();
    const draw = (v: number): void => {
      bar.clear();
      bar.fillStyle(color.paper, 1);
      bar.fillRoundedRect(cx - barW / 2, cy, barW, barH, radius.cell);
      if (v > 0) {
        bar.fillStyle(color.son, 1);
        bar.fillRoundedRect(cx - barW / 2, cy, barW * Math.min(1, v), barH, radius.cell);
      }
      bar.lineStyle(stroke.small, color.ink, 1);
      bar.strokeRoundedRect(cx - barW / 2, cy, barW, barH, radius.cell);
    };
    draw(0);
    this.load.on("progress", draw);
    const done = (): void => {
      this.load.off("progress", draw);
      label.destroy();
      bar.destroy();
    };
    this.load.once("complete", done);
    this.events.once("create", done);
  }

  create(): void {
    this.reduced = prefersReducedMotion();
    const seed = Math.floor(Math.random() * 0x7fffffff);
    // the dev 'expected' preset plays on an in-memory profile and never writes the save
    const persist = this.launch.preset === "save";
    this.session = createSession({
      content,
      stage: this.stage,
      difficulty: this.launch.difficulty,
      heroId: this.launch.heroId,
      profile: this.profile,
      seed,
      save: persist ? (p) => saveProfile(p) : () => {},
    });
    const state = this.session.state;
    this.loop = this.session.loop;
    // held until BattleHudScene.create resumes it: no tick before the HUD exists
    this.loop.pause("hud");

    this.world = new BattleWorld(this, this.stage, worldX(barrierX(state)), this.reduced);
    this.fx = new BattleFx(this, content, this.reduced, (id) => this.views.get(id));
    const cam = this.cameras.main;
    cam.setBounds(this.world.bounds.x, 0, this.world.bounds.width, GAME_H);
    this.camTarget.x = worldX(state.hero.x);
    cam.startFollow(this.camTarget, false, FOLLOW_LERP, FOLLOW_LERP);

    this.mapper = new InputMapper({
      onTogglePause: () => this.togglePause(),
      // the card pick and the result panel own the input; 1 / 2 / 3 take a card
      blocked: () => this.session.offer !== null || this.session.outcome !== null,
      onBlockedKey: (code) => {
        const i = CARD_KEYS[code];
        const id = i === undefined ? undefined : this.session.offer?.[i];
        if (id !== undefined && this.canPick()) this.session.pick(id);
      },
    });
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
      session: this.session,
      canPick: () => this.canPick(),
      replay: () => this.restartWith(this.launch),
      // straight into the next stage with the same hero and difficulty (loadout is kept)
      next: () => {
        const next = this.nextStageOrder();
        if (next !== null) this.restartWith({ ...this.launch, stageOrder: next });
      },
      home: () => this.scene.start(HUB_SCENE, { tab: "map", chapter: this.nextChapter() }),
      hasNext: () => this.nextStageOrder() !== null,
      testProfile: !persist,
      subtitle: `${t(this.stage.id)} · ${t(`ui.difficulty.${this.launch.difficulty}`)}`,
    };
    this.scene.launch(HUD_SCENE, bridge);

    if (import.meta.env.DEV) {
      const live = this.loop.state;
      // smoke-test helper: drop the barrier and the enemy base so the next tick ends the battle as a win
      const win = (): void => {
        live.barrierUp = false;
        live.bases.enemy.hp = 0;
      };
      // perf check: `perSide` of every unit kind per side, spread along the lane
      const crowd = (perSide = 30): void => {
        const defs = Object.values(content.units);
        for (const side of ["player", "enemy"] as const) {
          // only kinds whose art this stage loaded
          const own = defs.filter((d) => d.side === side && this.textures.exists(unitTextureKey(d.id)));
          for (let i = 0; i < perSide; i++) {
            const def = own[i % own.length]!;
            const stats = side === "enemy" ? enemyStats(def, live.enemyLevel, live.enemyPower) : def.stats;
            const x = side === "player" ? 150 + i * 20 : live.bases.enemy.x - 150 - i * 20;
            addCombatant(live, side, def, stats, x, side === "enemy" ? live.enemyLevel : 1, side === "enemy" ? { level: live.enemySkillLevel, smooth: true } : undefined);
          }
        }
      };
      const skillReady = (equip?: string): void => {
        const def = equip === undefined ? undefined : content.skills[equip];
        if (def) live.cfg.skills.slots[0] = { def, plus: 0 };
        live.energy.skill.value = live.energy.skill.max;
        for (const id of Object.keys(live.cooldowns.skills)) live.cooldowns.skills[id] = 0;
      };
      const spawn = (unitId: string, n = 1, x?: number, level = 1): void => {
        const def = content.units[unitId];
        if (!def) return;
        if (!this.textures.exists(unitTextureKey(unitId))) {
          // a kind this stage did not load: fetch its art first
          queueUnitArt(this, [unitId]);
          this.load.once("complete", () => spawn(unitId, n, x, level));
          this.load.start();
          return;
        }
        const stats = def.side === "enemy" ? enemyStats(def, live.enemyLevel, live.enemyPower) : def.stats;
        for (let i = 0; i < n; i++) {
          const at = x ?? (def.side === "player" ? live.hero.x - 60 : live.hero.x + 420);
          addCombatant(live, def.side, def, stats, at + i * (def.side === "player" ? -24 : 24), def.side === "enemy" ? live.enemyLevel : level, def.side === "enemy" ? { level: live.enemySkillLevel, smooth: true } : undefined);
        }
      };
      window.__duck = { state, loop: this.loop, session: this.session, debug: { win, crowd, skillReady, spawn, fx: this.fx } };
    }
    this.events.once("shutdown", () => this.teardown());
  }

  update(time: number, delta: number): void {
    // the session holds the loop on a card offer and stops ticking once the battle ended
    const events = this.session.tick(delta, this.mapper.drain());
    this.frameEvents = events;
    if (this.session.offer !== this.seenOffer) {
      this.seenOffer = this.session.offer;
      this.offerOpenedAt = performance.now();
    }
    this.handleEvents(events, time);
    // after the end the battle freezes: the last frame is synced once, then units stand still
    if (!this.frozen) this.syncUnits(time);
    this.fxCtx.units = this.loop.state.units;
    this.fx.update(time, this.fxCtx);
    this.world.update(time, this.cameras.main.scrollX);
    if (this.session.outcome) this.frozen = true;
    this.camTarget.x = this.peekX ?? worldX(this.loop.state.hero.x);
  }

  /** False during the short grace period after an offer opens (a summon key spam must not pick blind). */
  private canPick(): boolean {
    return canPickNow(this.offerOpenedAt, performance.now());
  }

  /** The next chapter stage once this battle's result has unlocked it, else null. */
  private nextStageOrder(): number | null {
    return nextUnlockedStage(this.session.profile, content, this.launch.stageOrder);
  }

  /** The chapter the map should show after this battle: the next stage's, once it is open. */
  private nextChapter(): number {
    const next = this.nextStageOrder();
    return (next !== null ? stageByOrder(content, next)?.chapter : undefined) ?? this.stage.chapter;
  }

  private restartWith(data: BattleStartData): void {
    this.scene.restart(data);
  }

  /** Esc / P, the pause button and "Tiếp tục" all land here. */
  private togglePause(): void {
    // no pause menu over a card offer or the result panel; closing an open one still works
    if (!this.menuOpen && (this.session.offer !== null || this.session.outcome !== null)) return;
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen) this.loop.pause("menu");
    else this.loop.resume("menu");
  }

  private handleEvents(events: BattleEvent[], time: number): void {
    for (const e of events) {
      switch (e.type) {
        case "barrierDown":
          this.world.breakBarrier();
          break;
        case "baseHit":
          this.world.hitBase(e.side);
          break;
        case "baseHealed": {
          if (e.amount <= 0) break;
          const x = worldX(this.loop.state.bases.player.x);
          const label = this.add
            .text(x, GROUND_Y - 200, baseHealLabel(e.amount), textStyleFor(this, "display", 32, TOKENS.css.lucHi))
            .setOrigin(0.5)
            .setDepth(GROUND_Y + 50);
          this.tweens.add({
            targets: label,
            y: label.y - (this.reduced ? 0 : 50),
            alpha: 0,
            duration: 900,
            onComplete: () => label.destroy(),
          });
          break;
        }
        case "skillCast": {
          const def = content.skills[e.skillId];
          this.fxCtx.units = this.loop.state.units;
          if (def) this.fx.skillCast(def, e.x, time, this.fxCtx);
          break;
        }
        case "unitSkill":
          this.fx.unitSkill(e, this.loop.state, time);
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
    const state = this.loop.state;
    const units = state.units;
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
      view.syncFrom(u, ch?.dx ?? 0, engagedNow(u, state));
    }
    // who struck what: core removed the units that died this tick, so look for them too
    this.fallen.length = 0;
    for (const u of this.prevUnits) if (!alive.has(u.id)) this.fallen.push(u);
    this.fx.beginFrame();
    for (const u of units) {
      if (!changes.get(u.id)?.attacked) continue;
      this.views.get(u.id)?.playAttack(time);
      const target = strikeTarget(u, state, this.fallen);
      const victimHurt = target !== null && target !== "base" && (changes.get(target.id)?.hurt ?? false);
      this.fx.strike(u, target, victimHurt, state, time);
    }
    for (const u of units) {
      if (!changes.get(u.id)?.hurt) continue;
      // a shot in flight shows its hit when it lands
      if (this.fx.isDeferred(u.id)) continue;
      this.views.get(u.id)?.playHit(time);
      this.fx.hurt(u, time);
    }
    for (const [id, view] of this.views) {
      if (alive.has(id)) continue;
      this.views.delete(id);
      view.playDeath();
    }
    for (const view of this.views.values()) view.animate(time);
    this.snapshot = snapshotUnits(units);
    this.prevUnits = units;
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
    this.fx.destroy();
    if (import.meta.env.DEV && window.__duck?.loop === this.loop) delete window.__duck;
  }
}
