import { expectedProfileAt } from "../sim/expectedProfile";
import type { Profile } from "../core/profile";
import type { ContentIndex, Difficulty } from "../core/types";

export type Preset = "save" | "expected";

export interface LauncherModel {
  stageIndex: number;
  heroId: string;
  difficulty: Difficulty;
  preset: Preset;
}

export const DIFFICULTIES: readonly Difficulty[] = ["easy", "normal", "hard"];

export interface LauncherOptions {
  stageIndices: number[];
  /** Owned heroes only, in content order. */
  heroIds: string[];
  difficulties: readonly Difficulty[];
}

export function launcherOptions(profile: Profile, c: ContentIndex): LauncherOptions {
  return {
    stageIndices: c.stages.map((s) => s.index).sort((a, b) => a - b),
    heroIds: Object.keys(c.heroes).filter((id) => profile.heroes[id] !== undefined),
    difficulties: DIFFICULTIES,
  };
}

/** The profile a battle actually uses for this model. */
export function profileFor(model: LauncherModel, saved: Profile, c: ContentIndex): Profile {
  return model.preset === "expected" ? expectedProfileAt(c, model.stageIndex) : saved;
}

export function initialModel(saved: Profile, c: ContentIndex): LauncherModel {
  const heroIds = launcherOptions(saved, c).heroIds;
  return {
    stageIndex: 1,
    heroId: heroIds[0] ?? c.giftHeroIds[0] ?? "",
    difficulty: "normal",
    preset: "save",
  };
}

/** Keeps the chosen hero valid for the model's profile; falls back to the first owned hero. */
function reconcile(model: LauncherModel, saved: Profile, c: ContentIndex): LauncherModel {
  const heroIds = launcherOptions(profileFor(model, saved, c), c).heroIds;
  if (heroIds.includes(model.heroId)) return model;
  return { ...model, heroId: heroIds[0] ?? model.heroId };
}

export function selectStage(model: LauncherModel, saved: Profile, c: ContentIndex, index: number): LauncherModel {
  const valid = launcherOptions(saved, c).stageIndices;
  if (!valid.includes(index)) return model;
  return reconcile({ ...model, stageIndex: index }, saved, c);
}

export function stepStage(model: LauncherModel, saved: Profile, c: ContentIndex, delta: number): LauncherModel {
  const valid = launcherOptions(saved, c).stageIndices;
  const min = valid[0] ?? 1;
  const max = valid[valid.length - 1] ?? 1;
  return selectStage(model, saved, c, Math.min(max, Math.max(min, model.stageIndex + delta)));
}

/** A hero that the active profile does not own cannot be selected. */
export function selectHero(model: LauncherModel, saved: Profile, c: ContentIndex, heroId: string): LauncherModel {
  const owned = launcherOptions(profileFor(model, saved, c), c).heroIds;
  return owned.includes(heroId) ? { ...model, heroId } : model;
}

export function selectDifficulty(model: LauncherModel, difficulty: Difficulty): LauncherModel {
  return DIFFICULTIES.includes(difficulty) ? { ...model, difficulty } : model;
}

export function setPreset(model: LauncherModel, saved: Profile, c: ContentIndex, preset: Preset): LauncherModel {
  return reconcile({ ...model, preset }, saved, c);
}
