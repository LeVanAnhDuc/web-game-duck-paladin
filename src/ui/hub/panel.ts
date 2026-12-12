import type Phaser from "phaser";
import type { Profile } from "../../core/profile";
import type { BattleStartData, HubTab, Preset } from "./hubModel";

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

/** Draws one tab into the context's layer (HubScene's `panels` table). */
export type HubPanel = (ctx: HubContext) => void;
