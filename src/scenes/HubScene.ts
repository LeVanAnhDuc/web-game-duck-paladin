import Phaser from "phaser";
import { queueUnitArt } from "../art/loadArt";
import { TOKENS } from "../art/tokens";
import { content } from "../content";
import type { Profile } from "../core/profile";
import type { Difficulty } from "../core/types";
import { t } from "../i18n";
import { GAME_H, GAME_W, isTouch, minTouchLogical, prefersReducedMotion, setMotionPreference } from "../platform/device";
import { loadProfile, saveProfile } from "../platform/storage";
import { glyphTextureKey, queueCardArt } from "../ui/cardPick";
import { textStyleFor } from "../ui/hud/draw";
import {
  DIFFICULTIES,
  mapChapter,
  presetChapterTabs,
  presetProfile,
  presetStageNodes,
  prepModel,
  stageByOrder,
  stageUnlocked,
  type BattleStartData,
  type HubTab,
  type Preset,
} from "../ui/hub/hubModel";
import { drawBarracksPanel, newBarracksUiState, type BarracksUiState } from "../ui/hub/barracksPanel";
import { ForgeFx } from "../ui/hub/forgeFx";
import { drawForgePanel, newForgeUiState, type ForgeUiState } from "../ui/hub/forgePanel";
import type { HubContext, HubPanel } from "../ui/hub/panel";
import { drawPrepPanel, type PrepState } from "../ui/hub/prepPanel";
import { drawSettingsPanel, newSettingsUiState, type SettingsUiState } from "../ui/hub/settingsPanel";
import { drawShopPanel, newShopUiState, type ShopUiState } from "../ui/hub/shopPanel";
import { drawStageMap, queueStageMapArt } from "../ui/hub/stageMap";
import { drawButton } from "../ui/launcher";
import { installScrollCamera } from "../ui/hub/scrollList";
import { ignoreOnOverlay, installOverlayCamera, Popover } from "../ui/popover";
import { HUB_BG_TEXTURE, hubBgOn, queueUiArt } from "../ui/uiArt";
import type { Ambient } from "./ambient/ambient";
import { buildBackdrop } from "./ambient/backdrop";

const { color, css, stroke } = TOKENS;

export const HUB_SCENE = "Hub";

/** Registry keys the Hub keeps across scenes (title → hub → battle → hub). */
export const HUB_REGISTRY = {
  preset: "hub.preset",
  heroId: "hub.heroId",
  difficulty: "hub.difficulty",
} as const;

export interface HubStartData {
  tab?: HubTab;
  /** The chapter the map opens on (the one just played); default the latest open one. */
  chapter?: number;
}

/** The tabs with a button in the top bar, in order. `prep` opens from the map instead. */
const TAB_BUTTONS: readonly Exclude<HubTab, "prep">[] = ["map", "shop", "barracks", "forge", "settings"];

/**
 * The Hub: a top bar with the gold and the Bản đồ / Cửa hàng / Doanh trại / Lò rèn / Cài đặt tabs over one
 * panel. Picking an open stage on the map opens battle prep, whose "Vào trận" starts the
 * battle. Everything is rebuilt from the profile on each change and on resize.
 */
export class HubScene extends Phaser.Scene {
  private saved!: Profile;
  private tab: HubTab = "map";
  /** The chapter shown on the map; null = the latest open one (src/ui/hub/hubModel mapChapter). */
  private chapter: number | null = null;
  private prep!: PrepState;
  private shop: ShopUiState = newShopUiState();
  private barracks: BarracksUiState = newBarracksUiState();
  private forge: ForgeUiState = newForgeUiState();
  private settings: SettingsUiState = newSettingsUiState();
  /** The forge's result effect: on the scene, so it outlives the panel's re-render. */
  private forgeFx!: ForgeFx;
  /** The animated sky behind every tab (clouds, sun, cranes). */
  private backdrop!: Ambient;
  /**
   * Over the courtyard painting the clouds drift above the panels (FR-55): shown on the map,
   * in the empty band between its title and the stage path; hidden over the other tabs' lists.
   */
  private paintedClouds: Phaser.GameObjects.Image[] = [];
  /** One panel per tab button; shop, barracks and forge keep their UI state on the scene. */
  private readonly panels: Record<Exclude<HubTab, "prep">, HubPanel> = {
    map: (ctx) => {
      const tabs = presetChapterTabs(ctx.preset, ctx.profile, content);
      const open = tabs.filter((tab) => tab.unlocked).map((tab) => tab.id);
      const chapter = this.chapter !== null && open.includes(this.chapter) ? this.chapter : mapChapter(ctx.profile, content, null);
      drawStageMap(ctx, presetStageNodes(ctx.preset, ctx.profile, content, chapter), tabs, chapter, (id) => {
        this.chapter = id;
        this.refresh();
      });
    },
    shop: (ctx) => drawShopPanel(ctx, this.shop),
    barracks: (ctx) => drawBarracksPanel(ctx, this.barracks),
    forge: (ctx) => drawForgePanel(ctx, this.forge, this.forgeFx),
    settings: (ctx) => drawSettingsPanel(ctx, this.settings),
  };
  private layer?: Phaser.GameObjects.Container;
  private pending = false;
  /** A re-render waiting for every pointer to be up (see refresh). */
  private deferred = false;

  constructor() {
    super(HUB_SCENE);
  }

  init(data: HubStartData | undefined): void {
    this.tab = data?.tab ?? "map";
    this.chapter = data?.chapter ?? null;
    this.layer = undefined;
    this.paintedClouds = [];
    this.pending = false;
    this.deferred = false;
    this.shop = newShopUiState();
    this.barracks = newBarracksUiState();
    this.forge = newForgeUiState();
    this.settings = newSettingsUiState();
  }

  preload(): void {
    queueUiArt(this, { hubBg: true });
    queueStageMapArt(this);
    queueCardArt(this, content);
    // heroes for prep, every player unit for the shop and barracks portraits, every monster
    // for the prep "Quân địch" step
    queueUnitArt(this, [...Object.keys(content.heroes), ...Object.keys(content.units)]);
  }

  create(): void {
    // read the save fresh: a battle that just ended wrote to it
    this.saved = loadProfile(content).profile;
    setMotionPreference(this.saved.settings.reducedMotion);
    const heroId = (this.registry.get(HUB_REGISTRY.heroId) as string | undefined) ?? "";
    const difficulty = this.registry.get(HUB_REGISTRY.difficulty) as Difficulty | undefined;
    this.prep = {
      stageOrder: 1,
      heroId: prepModel(this.saved, content, heroId).heroId,
      difficulty: difficulty && DIFFICULTIES.includes(difficulty) ? difficulty : "normal",
      slot: { kind: "skill", index: 0 },
      error: null,
      gearScroll: 0,
      view: "loadout",
      enemyScroll: 0,
    };
    // read live, so a change on the settings tab applies to the next forge at once
    this.forgeFx = new ForgeFx(this, prefersReducedMotion);
    // clouds and cranes in the empty band of the map, under the chapter title and above the
    // stage path; the sun clear of the top bar; faint hills behind the hint line. Over the
    // painted courtyard (FR-55) the sun and hills go; clouds and cranes drift on, seen faintly
    // through the map's see-through paper.
    this.backdrop = buildBackdrop(this, prefersReducedMotion(), {
      seed: 11,
      clouds: [[205, 250, 4]],
      birds: [190, 245],
      sunY: 165,
      hillsAlpha: 0.4,
      painting: hubBgOn(this) ? HUB_BG_TEXTURE : undefined,
      onClouds: (clouds) => (this.paintedClouds = clouds),
    });
    // scroll lists see their rows through a camera of their own; the popover's overlay
    // camera is added after it so a popover always draws above a list. Both ignore what is
    // on stage now (the sky above), so install them after the backdrop and before render.
    installScrollCamera(this);
    installOverlayCamera(this);
    this.render();

    const onResize = (): void => {
      if (this.scene.isActive()) this.refresh();
    };
    this.scale.on("resize", onResize);
    this.events.once("shutdown", () => this.scale.off("resize", onResize));
    const kb = this.input.keyboard;
    kb?.on("keydown-ESC", () => {
      if (this.tab === "prep") this.goTab("map");
    });
    kb?.on("keydown-ENTER", () => {
      if (this.tab === "prep") this.startBattle(this.battleData());
    });
  }

  update(time: number): void {
    this.forgeFx.update(time);
    this.backdrop.update(time, 0);
    // a re-render held back while a pointer was down (see refresh) lands once it is up
    if (this.deferred && !this.pointerDown()) {
      this.deferred = false;
      this.pending = false;
      this.render();
    }
  }

  /** True while any finger or mouse button is down on the canvas. */
  private pointerDown(): boolean {
    return this.input.manager.pointers.some((p) => p.isDown);
  }

  private get preset(): Preset {
    return this.registry.get(HUB_REGISTRY.preset) === "expected" ? "expected" : "save";
  }

  /**
   * Re-render on the next frame, so a click handler never destroys the object dispatching
   * it. While a pointer is down the re-render waits for its release: a render rebuilds every
   * zone and scroll list, and would drop a press, a long press or a drag in progress (the
   * forge's timed refreshes and a resize can land mid-press).
   */
  private refresh(): void {
    if (this.pending) return;
    this.pending = true;
    this.time.delayedCall(0, () => {
      if (this.pointerDown()) {
        this.deferred = true;
        return;
      }
      this.pending = false;
      this.render();
    });
  }

  private goTab(tab: HubTab): void {
    this.tab = tab;
    this.prep.error = null;
    this.shop.message = null;
    this.barracks.message = null;
    this.forge.message = null;
    // a tab change starts every list at its top again (FR-43)
    this.shop.scroll = 0;
    this.barracks.scroll = 0;
    this.forge.scroll = 0;
    this.prep.gearScroll = 0;
    // leaving the tab disarms a pending "Xóa dữ liệu"
    this.settings.reset = "idle";
    this.forgeFx.clear();
    this.refresh();
  }

  private battleData(): BattleStartData {
    const profile = presetProfile(this.preset, this.saved, content, this.prep.stageOrder);
    return {
      stageOrder: this.prep.stageOrder,
      heroId: prepModel(profile, content, this.prep.heroId).heroId,
      difficulty: this.prep.difficulty,
      preset: this.preset,
    };
  }

  private startBattle(data: BattleStartData): void {
    if (this.preset === "save" && !stageUnlocked(this.saved, content, data.stageOrder)) return;
    this.registry.set(HUB_REGISTRY.heroId, data.heroId);
    this.registry.set(HUB_REGISTRY.difficulty, data.difficulty);
    this.scene.start("Battle", data);
  }

  private render(): void {
    // every change re-renders, so a reduced-motion change on the settings tab lands here
    this.backdrop.setReduced(prefersReducedMotion());
    for (const c of this.paintedClouds) c.setVisible(this.tab === "map");
    Popover.for(this).hide();
    this.layer?.destroy();
    const layer = this.add.container(0, 0);
    this.layer = layer;
    // the panel is the main camera's alone; the list and overlay cameras only show bands
    installScrollCamera(this).ignore(layer);
    ignoreOnOverlay(this, layer);
    const mt = minTouchLogical(this);
    const barH = this.drawTopBar(layer, mt);
    const top = barH + 10;
    const ctx: HubContext = {
      scene: this,
      layer,
      area: { x: 20, y: top, w: GAME_W - 40, h: GAME_H - top - 14 },
      mt,
      touch: isTouch(),
      profile: this.saved,
      preset: this.preset,
      commit: (p) => {
        if (this.preset !== "save") return;
        this.saved = p;
        saveProfile(p);
        this.refresh();
      },
      refresh: () => this.refresh(),
      goTab: (tab) => this.goTab(tab),
      openStage: (index) => {
        this.prep.stageOrder = index;
        this.chapter = stageByOrder(content, index)?.chapter ?? this.chapter;
        this.prep.error = null;
        // a stage opens on its enemy roster (FR-46), the loadout is one tab away
        this.prep.view = "enemies";
        this.prep.enemyScroll = 0;
        this.goTab("prep");
      },
      startBattle: (data) => this.startBattle(data),
    };
    if (this.tab === "prep") {
      const profile = presetProfile(this.preset, this.saved, content, this.prep.stageOrder);
      drawPrepPanel(ctx, this.prep, profile, this.preset !== "save");
    } else {
      this.panels[this.tab](ctx);
    }
  }

  /** Title, tab buttons and the gold count. Returns the bar's height. */
  private drawTopBar(layer: Phaser.GameObjects.Container, mt: number): number {
    const btnH = Math.max(56, mt);
    const barH = btnH + 20;
    const g = this.add.graphics();
    g.fillStyle(color.da, 1);
    g.fillRect(0, 0, GAME_W, barH);
    g.fillStyle(color.ink, 1);
    g.fillRect(0, barH - stroke.main, GAME_W, stroke.main);
    g.fillStyle(color.thep, 1);
    g.fillRect(0, barH, GAME_W, 4);
    layer.add(g);

    drawButton(this, layer, {
      x: 24 + 70,
      y: barH / 2,
      w: 140,
      h: btnH,
      minTouch: mt,
      label: t("ui.hub.title"),
      fontSize: 20,
      onClick: () => this.scene.start("Launcher"),
    });
    if (this.preset === "expected") {
      layer.add(
        this.add
          .text(24 + 150, barH / 2, t("ui.hub.testProfile"), { ...textStyleFor(this, "body", 14, css.paper, "700"), backgroundColor: css.son, padding: { x: 8, y: 3 } })
          .setOrigin(0, 0.5),
      );
    }

    // five tabs between the title button (and the dev profile tag) and the gold
    const tabW = 144;
    const gap = 8;
    // nudged right of centre: the left side also holds the dev profile tag
    const start = GAME_W / 2 + 36 - ((TAB_BUTTONS.length - 1) * (tabW + gap)) / 2;
    TAB_BUTTONS.forEach((tab, i) => {
      const active = this.tab === tab || (tab === "map" && this.tab === "prep");
      drawButton(this, layer, {
        x: start + i * (tabW + gap),
        y: barH / 2,
        w: tabW,
        h: btnH,
        minTouch: mt,
        label: t(`ui.hub.tab.${tab}`),
        selected: active,
        kind: "tab",
        fontSize: 24,
        onClick: () => {
          if (!active || this.tab === "prep") this.goTab(tab);
        },
      });
    });

    // gold: right-aligned so a changing count never shifts its right edge
    const goldText = this.add
      .text(GAME_W - 28, barH / 2, String(this.saved.gold), textStyleFor(this, "display", 34, css.ngheLo))
      .setOrigin(1, 0.5);
    layer.add(goldText);
    const key = glyphTextureKey("gold");
    if (this.textures.exists(key)) {
      const coin = this.add.image(goldText.x - goldText.width - 26, barH / 2, key);
      coin.setScale(40 / Math.max(coin.width, coin.height));
      layer.add(coin);
    }
    return barH;
  }
}
