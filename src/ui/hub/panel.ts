import type Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import type { Profile } from "../../core/profile";
import { t } from "../../i18n";
import { paperPlate, textStyle } from "../hud/draw";
import type { BattleStartData, HubTab, Preset } from "./hubModel";

const { css } = TOKENS;

/** The Hub's content area below the top bar, in game px. */
export interface HubArea {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Everything a Hub panel may read or do. A panel draws into `layer` and never keeps
 * state of its own across re-renders: the Hub rebuilds it on every change and resize.
 */
export interface HubContext {
  scene: Phaser.Scene;
  layer: Phaser.GameObjects.Container;
  area: HubArea;
  /** Smallest touch target in game px (minTouchLogical). */
  mt: number;
  touch: boolean;
  /** The saved profile (the dev expected preset never edits it). */
  profile: Profile;
  preset: Preset;
  /** Saves `p` (save preset only) and re-renders. */
  commit(p: Profile): void;
  /** Re-renders after a panel changed Hub state. */
  refresh(): void;
  goTab(tab: HubTab): void;
  openStage(stageIndex: number): void;
  startBattle(data: BattleStartData): void;
}

/** Draws one tab into the context's layer. Task 10 registers shop and barracks here. */
export type HubPanel = (ctx: HubContext) => void;

/** Placeholder for a tab that is not built yet. */
export const comingSoonPanel: HubPanel = (ctx) => {
  const { scene: s, layer, area } = ctx;
  const w = 560;
  const h = 200;
  const x = area.x + (area.w - w) / 2;
  const y = area.y + (area.h - h) / 2 - 30;
  const g = s.add.graphics();
  paperPlate(g, x, y, w, h);
  layer.add(g);
  layer.add(s.add.text(x + w / 2, y + 76, t("ui.hub.soon"), textStyle("display", 48, css.goLo)).setOrigin(0.5));
  layer.add(s.add.text(x + w / 2, y + 136, t("ui.hub.soonHint"), textStyle("body", 18, css.ink, "500")).setOrigin(0.5));
};
