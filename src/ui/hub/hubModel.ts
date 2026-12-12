import { ITEM_SLOTS, SKILL_SLOTS } from "../../core/balance";
import { equip, type Fail, type GearInstance, type Profile } from "../../core/profile";
import type { ContentIndex, Difficulty, StageDef, TerrainId } from "../../core/types";
import { expectedProfileAt } from "../../sim/expectedProfile";

export type Preset = "save" | "expected";

/** What the Hub hands to BattleScene. */
export interface BattleStartData {
  stageIndex: number;
  heroId: string;
  difficulty: Difficulty;
  preset: Preset;
}

export const DIFFICULTIES: readonly Difficulty[] = ["easy", "normal", "hard"];

/**
 * The profile a Hub view and a battle use: the save, or under the dev `expected` preset
 * the in-memory profile the sim expects at that stage (it never touches the save).
 */
export function presetProfile(preset: Preset, saved: Profile, c: ContentIndex, stageIndex: number): Profile {
  return preset === "expected" ? expectedProfileAt(c, stageIndex) : saved;
}

/** Map lock state under a preset: the dev expected preset opens every stage. */
export function presetStageNodes(preset: Preset, saved: Profile, c: ContentIndex): StageNode[] {
  const nodes = stageNodes(saved, c);
  return preset === "expected" ? nodes.map((n) => ({ ...n, unlocked: true })) : nodes;
}

/** The Hub's views. `prep` has no tab button: picking a stage on the map opens it. */
export const hubTabs = ["map", "shop", "barracks", "forge", "settings", "prep"] as const;
export type HubTab = (typeof hubTabs)[number];

const chapterStage = (c: ContentIndex, chapter: number, index: number): StageDef | undefined =>
  c.stages.find((s) => s.chapter === chapter && s.index === index);

/**
 * Spec 5.7: the first stage is always open; stage n opens once stage n-1 has been won at
 * any difficulty (`profile.stages` holds the best difficulty won per stage id).
 */
export function stageUnlocked(profile: Profile, c: ContentIndex, stageIndex: number): boolean {
  const stage = c.stages.find((s) => s.index === stageIndex);
  if (!stage) return false;
  const prev = chapterStage(c, stage.chapter, stage.index - 1);
  if (!prev) return true;
  return profile.stages[prev.id] !== undefined;
}

/** The stage after `stageIndex` if the profile has it unlocked, else null. */
export function nextUnlockedStage(profile: Profile, c: ContentIndex, stageIndex: number): number | null {
  const stage = c.stages.find((s) => s.index === stageIndex);
  const next = stage ? chapterStage(c, stage.chapter, stage.index + 1) : undefined;
  return next && stageUnlocked(profile, c, next.index) ? next.index : null;
}

export interface StageNode {
  index: number;
  id: string;
  terrain: TerrainId;
  boss: boolean;
  unlocked: boolean;
  /** Highest difficulty won, null if never won. */
  best: Difficulty | null;
}

/** The chapter map's nodes in stage order. */
export function stageNodes(profile: Profile, c: ContentIndex): StageNode[] {
  return [...c.stages]
    .sort((a, b) => a.index - b.index)
    .map((s) => ({
      index: s.index,
      id: s.id,
      terrain: s.terrain,
      boss: s.boss,
      unlocked: stageUnlocked(profile, c, s.index),
      best: profile.stages[s.id] ?? null,
    }));
}

export interface PrepSlot {
  index: number;
  gear: GearInstance | null;
}

export interface OwnedGear {
  gear: GearInstance;
  /** Hero that has it equipped, or null. */
  equippedBy: string | null;
  /** Slot index on that hero, or null. */
  slot: number | null;
}

export interface PrepModel {
  /** Owned heroes in content order. */
  heroIds: string[];
  /** The hero being prepared: the requested one if owned, else the first owned. */
  heroId: string;
  /** The hero's built-in ★ skill (not a slot). */
  signatureSkillId: string | null;
  skillSlots: PrepSlot[];
  itemSlots: PrepSlot[];
  /** Owned skill / item gear in purchase order. */
  skills: OwnedGear[];
  items: OwnedGear[];
}

function slotsOf(profile: Profile, uids: readonly (string | null)[] | undefined, size: number): PrepSlot[] {
  return Array.from({ length: size }, (_, index) => {
    const uid = uids?.[index] ?? null;
    return { index, gear: uid === null ? null : (profile.gear.find((g) => g.uid === uid) ?? null) };
  });
}

function owned(profile: Profile, kind: "skill" | "item"): OwnedGear[] {
  return profile.gear
    .filter((g) => g.kind === kind)
    .map((gear) => {
      for (const [heroId, l] of Object.entries(profile.loadouts)) {
        const i = (kind === "skill" ? l.skills : l.items).indexOf(gear.uid);
        if (i >= 0) return { gear, equippedBy: heroId, slot: i };
      }
      return { gear, equippedBy: null, slot: null };
    });
}

export function prepModel(profile: Profile, c: ContentIndex, heroId: string): PrepModel {
  const heroIds = Object.keys(c.heroes).filter((id) => profile.heroes[id] !== undefined);
  const id = heroIds.includes(heroId) ? heroId : (heroIds[0] ?? heroId);
  const loadout = profile.loadouts[id];
  return {
    heroIds,
    heroId: id,
    signatureSkillId: c.heroes[id]?.signatureSkillId ?? null,
    skillSlots: slotsOf(profile, loadout?.skills, SKILL_SLOTS),
    itemSlots: slotsOf(profile, loadout?.items, ITEM_SLOTS),
    skills: owned(profile, "skill"),
    items: owned(profile, "item"),
  };
}

export type PrepEquipResult =
  | { ok: true; profile: Profile }
  | { ok: false; reason: Fail["reason"]; /** i18n key for the reason. */ messageKey: string };

/**
 * `equip` from core, with the failure turned into a message key. Core reports a second
 * copy of one skill as a plain `invalid`; the prep screen names that case on its own.
 */
export function equipInPrep(
  profile: Profile,
  c: ContentIndex,
  heroId: string,
  slot: { kind: "skill" | "item"; index: number },
  uid: string | null,
): PrepEquipResult {
  const r = equip(profile, heroId, slot, uid);
  if (r.ok) return r;
  let messageKey = `ui.prep.error.${r.reason}`;
  if (r.reason === "invalid" && slot.kind === "skill" && uid !== null) {
    const defId = profile.gear.find((g) => g.uid === uid)?.defId;
    const dup = profile.loadouts[heroId]?.skills.some(
      (other, i) => i !== slot.index && other !== null && other !== uid && profile.gear.find((g) => g.uid === other)?.defId === defId,
    );
    if (defId !== undefined && c.skills[defId] && dup) messageKey = "ui.prep.error.duplicateSkill";
  }
  return { ok: false, reason: r.reason, messageKey };
}
