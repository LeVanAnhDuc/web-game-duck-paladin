import Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import { content } from "../content";
import type { BattleEvent, BattleState } from "../core/battle/state";
import { heroChapter } from "../core/campaign";
import { isNewDrop } from "../core/drops";
import { tf } from "../i18n";
import { GAME_W, isTouch, minTouchLogical, prefersReducedMotion } from "../platform/device";
import { CardPick, queueCardArt } from "../ui/cardPick";
import { describeGear } from "../ui/gearInfo";
import { Popover } from "../ui/popover";
import { ControlPanel, queueControlPanelArt } from "../ui/hud/controlPanel";
import { textStyle } from "../ui/hud/draw";
import { hudModel } from "../ui/hud/hudModel";
import { EdgeCues, Minimap } from "../ui/hud/minimap";
import { TopBar } from "../ui/hud/topBar";
import { PauseMenu } from "../ui/pauseMenu";
import { ResultPanel, showEndBanner } from "../ui/resultPanel";
import { RiceFlight, skillFxFor } from "./battle/fx/skillFx";
import type { InputMapper } from "./battle/input";
import { GROUND_Y } from "./battle/layout";
import type { BattleSession } from "./battle/session";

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
  /** Card offers and the end of the battle. */
  session: BattleSession;
  /** False right after a card offer opens, so a spammed key or tap cannot pick blind. */
  canPick(): boolean;
  /** Restart this stage / start the next one / leave for the Hub map. */
  replay(): void;
  next(): void;
  home(): void;
  /** True once the result has unlocked a next stage (asked when the result panel opens). */
  hasNext(): boolean;
  /** Dev 'expected' preset: nothing is saved. */
  testProfile: boolean;
  /** "Màn 1-3 · Thường" for the result panel. */
  subtitle: string;
}

/**
 * The battle HUD, a scene of its own launched on top of BattleScene. Why a scene and not
 * scroll-factor-0 objects in BattleScene: its camera never scrolls, shakes or peeks with
 * the world camera, so the controls stay put and their hit areas stay in screen space;
 * and being the top scene it gets every pointer first, so a tap on a control never falls
 * through to the world. It only reads the battle state and writes to the input mapper,
 * plus the session's card pick. Overlays, bottom to top: pause menu, card pick, result.
 */
export class BattleHudScene extends Phaser.Scene {
  private bridge!: HudBridge;
  private panel?: ControlPanel;
  private topBar?: TopBar;
  private minimap?: Minimap;
  private edges?: EdgeCues;
  private pauseMenu?: PauseMenu;
  private cardPick?: CardPick;
  private cardPickFor: readonly string[] | null = null;
  private result?: ResultPanel;
  /** none → banner (its tween is running) → panel. */
  private endStage: "none" | "banner" | "panel" = "none";
  private shownFallback = 0;
  private builtFor = "";
  /** com_nam: rice grains flying from the hero to the unit energy bar. */
  private rice?: RiceFlight;

  constructor() {
    super(HUD_SCENE);
  }

  init(bridge: HudBridge): void {
    this.bridge = bridge;
    this.cardPickFor = null;
    this.endStage = "none";
    this.shownFallback = 0;
  }

  preload(): void {
    const { skills } = this.bridge.state.cfg;
    const ids = [signatureId(this.bridge.state), ...skills.slots.flatMap((s) => (s ? [s.def.id] : []))];
    queueControlPanelArt(this, ids);
    queueCardArt(this, content);
  }

  create(): void {
    this.build();
    this.rice = new RiceFlight(this, 500);
    // BattleScene held the loop with "hud" until the controls exist
    this.bridge.session.loop.resume("hud");
    const onResize = (): void => {
      if (this.scene.isActive()) this.build();
    };
    this.scale.on("resize", onResize);
    this.events.once("shutdown", () => {
      this.scale.off("resize", onResize);
      this.clear();
      this.rice?.destroy();
      this.rice = undefined;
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
    const cfg = b.state.cfg;
    this.panel = new ControlPanel(this, {
      mt,
      touch,
      mapper: b.mapper,
      model,
      // the numbers this battle really uses: slot plus, power cards and cooldown cards
      skillInfo: (k) => {
        if (k.skillId === null) return null;
        const plus = k.slot === "sig" ? 0 : (cfg.skills.slots[k.slot]?.plus ?? 0);
        return describeGear(content, { kind: "skill", defId: k.skillId, plus }, cfg.mods);
      },
    });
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
    this.syncCardPick(mt, touch);
    this.syncEnd(mt, touch);
  }

  private clear(): void {
    this.panel?.destroy();
    this.topBar?.destroy();
    this.minimap?.destroy();
    this.edges?.destroy();
    this.pauseMenu?.destroy();
    this.cardPick?.destroy();
    this.result?.destroy();
    this.panel = this.topBar = this.minimap = this.edges = this.pauseMenu = undefined;
    this.cardPick = this.result = undefined;
    this.cardPickFor = null;
  }

  update(): void {
    const b = this.bridge;
    const view = b.view();
    const m = hudModel(b.state, { events: b.events(), view });
    this.topBar?.update(m);
    this.panel?.update(m);
    this.minimap?.update(b.state, view);
    this.edges?.update(m);
    this.syncRice(view);
    const mt = minTouchLogical(this);
    const touch = isTouch();
    // a skill popover never stays over the pause menu, a card offer or the result
    if (b.menuOpen() || b.session.offer || b.session.outcome) Popover.for(this).hide();
    this.syncPause(mt, touch, false);
    this.syncCardPick(mt, touch);
    this.syncEnd(mt, touch);
    this.syncFallbackToast();
  }

  /** Shows the pause menu while the menu pause holds (rebuilt on re-layout). */
  private syncPause(mt: number, touch: boolean, rebuild: boolean): void {
    const open = this.bridge.menuOpen();
    if (rebuild) {
      this.pauseMenu?.destroy();
      this.pauseMenu = undefined;
    }
    if (open && !this.pauseMenu) {
      this.pauseMenu = new PauseMenu(this, {
        mt,
        touch,
        onResume: () => this.bridge.togglePause(),
        onReplay: () => this.bridge.replay(),
        onHome: () => this.bridge.home(),
      });
    } else if (!open && this.pauseMenu) {
      this.pauseMenu.destroy();
      this.pauseMenu = undefined;
    }
  }

  /** Shows the open card offer; a new offer (or a re-layout) rebuilds it. */
  private syncCardPick(mt: number, touch: boolean): void {
    const sess = this.bridge.session;
    const offer = sess.offer;
    if (offer === this.cardPickFor && (offer === null) === (this.cardPick === undefined)) return;
    this.cardPick?.destroy();
    this.cardPick = undefined;
    this.cardPickFor = offer;
    if (!offer) return;
    const mission = sess.offerMission === null ? undefined : sess.state.missions[sess.offerMission];
    this.cardPick = new CardPick(this, {
      mt,
      touch,
      content,
      levels: sess.profile.cards,
      ownedUnits: Object.keys(sess.profile.units),
      offer,
      mission: mission ? tf(`ui.mission.${mission.kind}`, { n: mission.target }) : null,
      // the overlay is removed by the next update, never inside its own handler
      onPick: (id) => this.bridge.canPick() && sess.pick(id),
    });
  }

  /** After `ended` (and any last card pick): the banner tween, then the result panel. */
  private syncEnd(mt: number, touch: boolean): void {
    const sess = this.bridge.session;
    const out = sess.outcome;
    if (!out || sess.offer) return;
    if (this.endStage === "none") {
      this.endStage = "banner";
      showEndBanner(this, out.result === "won", prefersReducedMotion(), () => {
        this.endStage = "panel";
      });
      return;
    }
    if (this.endStage !== "panel" || this.result) return;
    const b = this.bridge;
    this.result = new ResultPanel(this, {
      mt,
      touch,
      content,
      won: out.result === "won",
      subtitle: b.subtitle,
      gold: out.totalGold,
      drop: out.drop,
      dropNew: out.drop !== null && isNewDrop(sess.profile.gear, out.drop),
      gift: out.gifts[0] !== undefined ? { heroId: out.gifts[0], chapter: heroChapter(content, out.gifts[0]) } : null,
      reduced: prefersReducedMotion(),
      cards: sess.cardsGained.map((id, i, all) => ({
        id,
        // the level this pick reached: the final level minus later picks of the same card
        level: (sess.profile.cards[id] ?? 0) - all.slice(i + 1).filter((x) => x === id).length,
      })),
      ownedUnits: Object.keys(sess.profile.units),
      testProfile: b.testProfile,
      hasNext: b.hasNext(),
      onReplay: () => b.replay(),
      onNext: () => b.next(),
      onHome: () => b.home(),
    });
  }

  /** com_nam was cast this frame: rice flies from the hero (screen x from the camera view) to the unit bar. */
  private syncRice(view: { left: number; right: number }): void {
    const rice = this.rice;
    if (!rice) return;
    for (const e of this.bridge.events()) {
      if (e.type !== "skillCast") continue;
      const def = content.skills[e.skillId];
      const to = this.panel?.unitBarAt;
      if (!def || !to || skillFxFor(def) !== "riceToBar") continue;
      const span = Math.max(1, view.right - view.left);
      const x = ((e.x - view.left) / span) * GAME_W;
      rice.launch(x, GROUND_Y - 200, to.x, to.y, this.time.now, prefersReducedMotion());
    }
    rice.update(this.time.now);
  }

  /** A short toast when a completed mission paid gold because every card is maxed. */
  private syncFallbackToast(): void {
    const gold = this.bridge.session.fallbackGold;
    if (gold === this.shownFallback) return;
    const n = gold - this.shownFallback;
    this.shownFallback = gold;
    const toast = this.add
      .text(GAME_W / 2, 200, tf("ui.card.fallback", { n }), {
        ...textStyle("display", 28, TOKENS.css.ngheHi),
        backgroundColor: TOKENS.css.ink,
        padding: { x: 18, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(1150);
    this.time.delayedCall(2200, () => toast.destroy());
  }
}

const signatureId = (s: BattleState): string => s.cfg.skills.signature.id;
