import Phaser from "phaser";
import { queueUnitArt, trimmedFrame, unitTextureKey } from "../art/loadArt";
import { TOKENS } from "../art/tokens";
import { content } from "../content";
import { t } from "../i18n";
import { GAME_H, GAME_W, isTouch, minTouchLogical, prefersReducedMotion, setMotionPreference } from "../platform/device";
import { loadProfile, localSaveStorage, type LoadedProfile } from "../platform/storage";
import { textStyleFor } from "../ui/hud/draw";
import { drawButton, drawHint, drawPanel, ribbonBehind } from "../ui/launcher";
import { queueUiArt } from "../ui/uiArt";
import type { Ambient } from "./ambient/ambient";
import { buildBackdrop } from "./ambient/backdrop";
import { HUB_REGISTRY, HUB_SCENE } from "./HubScene";

const { css } = TOKENS;

/**
 * The title screen: the game's name, the gift hero and "Vào game", which opens the Hub.
 * In a dev build only, a "Hồ sơ thử nghiệm" toggle switches the Hub and its battles to the
 * sim's expected profile (every stage open, nothing saved).
 */
export class LauncherScene extends Phaser.Scene {
  private loaded!: LoadedProfile;
  private storageAvailable = true;
  private layer?: Phaser.GameObjects.Container;
  private backdrop!: Ambient;

  constructor() {
    super("Launcher");
  }

  preload(): void {
    queueUiArt(this);
    queueUnitArt(this, content.giftHeroIds);
  }

  create(): void {
    const probe = localSaveStorage();
    this.storageAvailable = probe.available;
    this.loaded = loadProfile(content, probe);
    // the saved reduced-motion choice holds from the title screen on
    setMotionPreference(this.loaded.profile.settings.reducedMotion);
    if (!import.meta.env.DEV) this.registry.set(HUB_REGISTRY.preset, "save");
    this.layer = undefined;

    // clouds above the title and around the hero, clear of the title and tagline lines
    this.backdrop = buildBackdrop(this, prefersReducedMotion(), {
      seed: 7,
      clouds: [
        [40, 80, 3],
        [300, 440, 2],
      ],
      birds: [300, 420],
    });
    drawPanel(this, 60, 30, GAME_W - 120, GAME_H - 60);
    this.render();
    const onResize = (): void => {
      if (this.scene.isActive()) this.render();
    };
    this.scale.on("resize", onResize);
    this.events.once("shutdown", () => this.scale.off("resize", onResize));
    this.input.keyboard?.on("keydown-ENTER", () => this.enter());
  }

  update(time: number): void {
    this.backdrop.update(time, 0);
  }

  private enter(): void {
    this.scene.start(HUB_SCENE, { tab: "map" });
  }

  private render(): void {
    this.layer?.destroy();
    const layer = this.add.container(0, 0);
    this.layer = layer;
    const mt = minTouchLogical(this);

    layer.add(this.add.text(GAME_W / 2, 150, t("game.title"), textStyleFor(this, "display", 104, css.son)).setOrigin(0.5));
    const tagline = this.add.text(GAME_W / 2, 238, t("ui.title.tagline"), textStyleFor(this, "display", 34, css.goLo)).setOrigin(0.5);
    layer.add(tagline);
    ribbonBehind(this, layer, tagline);
    const hero = content.giftHeroIds[0];
    const heroKey = hero ? unitTextureKey(hero) : "";
    if (hero && this.textures.exists(heroKey)) {
      const img = this.add.image(GAME_W / 2, 376, heroKey, trimmedFrame(this, heroKey));
      img.setScale(200 / Math.max(img.width, img.height));
      layer.add(img);
    }

    const notice = this.notice();
    if (notice) layer.add(drawHint(this, GAME_W / 2, 92, notice));

    const startH = Math.max(84, mt);
    drawButton(this, layer, {
      x: GAME_W / 2,
      y: 530,
      w: 380,
      h: startH,
      minTouch: mt,
      label: t("ui.title.enter"),
      selected: true,
      fontSize: 44,
      onClick: () => this.enter(),
    });

    if (import.meta.env.DEV) {
      const on = this.registry.get(HUB_REGISTRY.preset) === "expected";
      drawButton(this, layer, {
        x: GAME_W / 2,
        y: 530 + startH / 2 + 18 + Math.max(48, mt) / 2,
        w: 560,
        h: Math.max(48, mt),
        minTouch: mt,
        label: t("ui.title.testProfile"),
        selected: on,
        fontSize: 18,
        onClick: () => {
          this.registry.set(HUB_REGISTRY.preset, on ? "save" : "expected");
          this.time.delayedCall(0, () => this.render());
        },
      });
    }
    if (!isTouch()) layer.add(drawHint(this, GAME_W / 2, GAME_H - 52, t("ui.title.hint")));
  }

  private notice(): string | null {
    if (!this.storageAvailable) return t("ui.launcher.storageBlocked");
    if (this.loaded.status === "corrupt" || this.loaded.status === "tooNew") return t("ui.launcher.saveUnreadable");
    return null;
  }
}
