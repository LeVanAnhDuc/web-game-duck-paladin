import Phaser from "phaser";
import { TOKENS } from "../art/tokens";
import { content } from "../content";
import type { Profile } from "../core/profile";
import type { TerrainId } from "../core/types";
import { t } from "../i18n";
import { GAME_H, GAME_W, isTouch, minTouchLogical } from "../platform/device";
import { loadProfile, localSaveStorage, type LoadedProfile } from "../platform/storage";
import { drawButton, drawHint, drawPanel, drawRowLabel } from "../ui/launcher";
import {
  initialModel,
  launcherOptions,
  profileFor,
  selectDifficulty,
  selectHero,
  selectStage,
  setPreset,
  stepStage,
  type LauncherModel,
} from "../ui/launcherModel";

const { color, css } = TOKENS;

const TERRAIN_COLOR: Record<TerrainId, number> = {
  village: color.go,
  plain: color.nghe,
  bamboo: color.luc,
  mountain: color.cham,
  river: color.chamHi,
};

export interface BattleStartData {
  stageIndex: number;
  heroId: string;
  difficulty: LauncherModel["difficulty"];
  preset: LauncherModel["preset"];
}

export class LauncherScene extends Phaser.Scene {
  private saved!: Profile;
  private loaded!: LoadedProfile;
  private storageAvailable = true;
  private model!: LauncherModel;
  private layer?: Phaser.GameObjects.Container;

  constructor() {
    super("Launcher");
  }

  create(): void {
    const probe = localSaveStorage();
    this.storageAvailable = probe.available;
    this.loaded = loadProfile(content, probe);
    this.saved = this.loaded.profile;
    this.model = initialModel(this.saved, content);

    drawPanel(this, 60, 30, GAME_W - 120, GAME_H - 60);
    this.add
      .text(GAME_W / 2, 84, t("game.title"), {
        fontFamily: TOKENS.fontCss.display,
        fontStyle: "800",
        fontSize: "64px",
        color: css.son,
      })
      .setOrigin(0.5);

    this.render();
    const onResize = (): void => {
      if (this.scene.isActive()) this.render();
    };
    this.scale.on("resize", onResize);
    this.events.once("shutdown", () => this.scale.off("resize", onResize));

    const kb = this.input.keyboard;
    kb?.on("keydown-LEFT", () => this.update_(stepStage(this.model, this.saved, content, -1)));
    kb?.on("keydown-RIGHT", () => this.update_(stepStage(this.model, this.saved, content, 1)));
    kb?.on("keydown-ENTER", () => this.start());
  }

  private update_(next: LauncherModel): void {
    if (next === this.model) return;
    this.model = next;
    // defer so a click handler never destroys the object that is dispatching it
    this.time.delayedCall(0, () => this.render());
  }

  private start(): void {
    const data: BattleStartData = {
      stageIndex: this.model.stageIndex,
      heroId: this.model.heroId,
      difficulty: this.model.difficulty,
      preset: this.model.preset,
    };
    this.scene.start("Battle", data);
  }

  private render(): void {
    this.layer?.destroy();
    const layer = this.add.container(0, 0);
    this.layer = layer;
    const m = this.model;
    const mt = minTouchLogical(this);
    const opts = launcherOptions(profileFor(m, this.saved, content), content);
    const left = 110;
    const LABEL = 20;
    const GAP = 6;
    let y = 146;

    const notice = this.notice();
    if (notice) layer.add(drawHint(this, GAME_W / 2, 132, notice));

    // Each row: a label line, then buttons of at least `mt` game pixels in both directions.
    const row = (label: string, h: number, draw: (cy: number, hh: number) => void): void => {
      const hh = Math.max(h, mt);
      drawRowLabel(this, layer, left, y + LABEL / 2, label);
      draw(y + LABEL + hh / 2, hh);
      y += LABEL + hh + GAP;
    };

    row(t("ui.launcher.stage"), 64, (cy, hh) => {
      const stageW = Math.min(Math.max(104, mt), 114);
      const stageGap = 6;
      const start = GAME_W / 2 - (opts.stageIndices.length * (stageW + stageGap) - stageGap) / 2 + stageW / 2;
      opts.stageIndices.forEach((idx, i) => {
        const def = content.stages.find((s) => s.index === idx);
        drawButton(this, layer, {
          x: start + i * (stageW + stageGap),
          y: cy,
          w: stageW,
          h: hh,
          minTouch: mt,
          label: `${def?.chapter ?? 1}-${idx}`,
          sub: def ? t(def.terrain) : undefined,
          swatch: def ? TERRAIN_COLOR[def.terrain] : undefined,
          selected: idx === m.stageIndex,
          fontSize: 24,
          onClick: () => this.update_(selectStage(this.model, this.saved, content, idx)),
        });
      });
    });

    const owned = new Set(opts.heroIds);
    row(t("ui.launcher.hero"), 60, (cy, hh) => {
      Object.keys(content.heroes).forEach((id, i) => {
        drawButton(this, layer, {
          x: left + 130 + i * 280,
          y: cy,
          w: 260,
          h: hh,
          minTouch: mt,
          label: t(id),
          selected: id === m.heroId,
          enabled: owned.has(id),
          onClick: () => this.update_(selectHero(this.model, this.saved, content, id)),
        });
      });
    });

    row(t("ui.launcher.difficulty"), 56, (cy, hh) => {
      opts.difficulties.forEach((d, i) => {
        drawButton(this, layer, {
          x: left + 100 + i * 220,
          y: cy,
          w: 200,
          h: hh,
          minTouch: mt,
          label: t(`ui.difficulty.${d}`),
          selected: d === m.difficulty,
          onClick: () => this.update_(selectDifficulty(this.model, d)),
        });
      });
    });

    const toggleH = Math.max(52, mt);
    drawButton(this, layer, {
      x: GAME_W / 2,
      y: y + toggleH / 2,
      w: 620,
      h: toggleH,
      minTouch: mt,
      label: t("ui.launcher.testProfile"),
      selected: m.preset === "expected",
      fontSize: 20,
      onClick: () =>
        this.update_(setPreset(this.model, this.saved, content, this.model.preset === "expected" ? "save" : "expected")),
    });
    y += toggleH + GAP;

    const startH = Math.max(84, mt);
    drawButton(this, layer, {
      x: GAME_W / 2,
      y: y + startH / 2,
      w: 360,
      h: startH,
      minTouch: mt,
      label: t("ui.launcher.start"),
      selected: true,
      fontSize: 40,
      onClick: () => this.start(),
    });

    if (!isTouch()) layer.add(drawHint(this, GAME_W / 2, 674, t("ui.launcher.hint")));
  }
  private notice(): string | null {
    if (!this.storageAvailable) return t("ui.launcher.storageBlocked");
    if (this.loaded.status === "corrupt" || this.loaded.status === "tooNew") return t("ui.launcher.saveUnreadable");
    return null;
  }
}

