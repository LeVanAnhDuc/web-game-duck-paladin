import { ITEM_SLOTS, SKILL_SLOTS } from "../../core/balance";
import { equip, type Fail, type GearInstance, type Profile } from "../../core/profile";
import type { ContentIndex, Difficulty, StageDef, TerrainId } from "../../core/types";
import {
  campaignStages,
  chapterList,
  chapterUnlocked,
  stageAt,
  stageUnlocked as coreStageUnlocked,
} from "../../core/campaign";
import { expectedProfileAt } from "../../sim/expectedProfile";

export type Preset = "save" | "expected";

/** What the Hub hands to BattleScene. */
export interface BattleStartData {
  /** Campaign position of the stage (src/core/campaign): 1-10 chapter 1, 11-20 chapter 2. */
  stageOrder: number;
  heroId: string;
  difficulty: Difficulty;
  preset: Preset;
}

export const DIFFICULTIES: readonly Difficulty[] = ["easy", "normal", "hard"];

/**
 * The profile a Hub view and a battle use: the save, or under the dev `expected` preset
 * the in-memory profile the sim expects at that stage (it never touches the save).
 */
export function presetProfile(preset: Preset, saved: Profile, c: ContentIndex, stageOrder: number): Profile {
  return preset === "expected" ? expectedProfileAt(c, stageOrder) : saved;
}

/** Map lock state under a preset: the dev expected preset opens every stage. */
export function presetStageNodes(preset: Preset, saved: Profile, c: ContentIndex, chapter = 1): StageNode[] {
  const nodes = stageNodes(saved, c, chapter);
  return preset === "expected" ? nodes.map((n) => ({ ...n, unlocked: true })) : nodes;
}

/** Chapter tabs under a preset: the dev expected preset opens every chapter. */
export function presetChapterTabs(preset: Preset, saved: Profile, c: ContentIndex): ChapterTab[] {
  const tabs = chapterTabs(saved, c);
  return preset === "expected" ? tabs.map((tab) => ({ ...tab, unlocked: true })) : tabs;
}

/** The Hub's views. `prep` has no tab button: picking a stage on the map opens it. */
export const hubTabs = ["map", "shop", "barracks", "forge", "settings", "prep"] as const;
export type HubTab = (typeof hubTabs)[number];

/**
 * Spec 5.7 across chapters: see core `stageUnlocked`. `order` is the stage's campaign
 * position (src/core/campaign), so the stage after 1-10 is 2-1.
 */
export function stageUnlocked(profile: Profile, c: ContentIndex, order: number): boolean {
  return coreStageUnlocked(profile, c, order);
}

/** The campaign position after `order` if the profile has it unlocked, else null. */
export function nextUnlockedStage(profile: Profile, c: ContentIndex, order: number): number | null {
  const next = order + 1;
  return stageAt(c, next) && stageUnlocked(profile, c, next) ? next : null;
}

export interface StageNode {
  /** Campaign position, what `openStage` and the battle take. */
  order: number;
  chapter: number;
  /** Position inside the chapter, the "2-" in "1-2". */
  index: number;
  id: string;
  terrain: TerrainId;
  boss: boolean;
  unlocked: boolean;
  /** Highest difficulty won, null if never won. */
  best: Difficulty | null;
}

/** One chapter's map nodes in stage order (chapter 1 by default). */
export function stageNodes(profile: Profile, c: ContentIndex, chapter = 1): StageNode[] {
  return campaignStages(c)
    .map((s, i) => ({ s, order: i + 1 }))
    .filter(({ s }) => s.chapter === chapter)
    .map(({ s, order }) => ({
      order,
      chapter: s.chapter,
      index: s.index,
      id: s.id,
      terrain: s.terrain,
      boss: s.boss,
      unlocked: stageUnlocked(profile, c, order),
      best: profile.stages[s.id] ?? null,
    }));
}

export interface ChapterTab {
  id: number;
  unlocked: boolean;
  /** Every stage of the chapter won at some difficulty. */
  cleared: boolean;
}

/** The map's chapter tabs, in order. */
export function chapterTabs(profile: Profile, c: ContentIndex): ChapterTab[] {
  return chapterList(c).map((ch) => {
    const stages = c.stages.filter((s) => s.chapter === ch.id);
    return {
      id: ch.id,
      unlocked: chapterUnlocked(profile, c, ch.id),
      cleared: stages.length > 0 && stages.every((s) => profile.stages[s.id] !== undefined),
    };
  });
}

/**
 * The chapter the map opens on: the requested one if open, else the latest open chapter,
 * so a player who just beat a chapter boss lands on the new chapter.
 */
export function mapChapter(profile: Profile, c: ContentIndex, requested: number | null): number {
  const tabs = chapterTabs(profile, c);
  const open = tabs.filter((tab) => tab.unlocked);
  if (requested !== null && open.some((tab) => tab.id === requested)) return requested;
  return open[open.length - 1]?.id ?? 1;
}

/** The stage at a campaign position (the battle's and the prep panel's lookup). */
export function stageByOrder(c: ContentIndex, order: number): StageDef | undefined {
  return stageAt(c, order);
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

/** One hero card of the prep panel and the gap between cards. */
export interface HeroCardSize {
  w: number;
  h: number;
  gap: number;
}

/** Where the prep panel's hero cards go, relative to the top-left of their column. */
export interface HeroGrid {
  cols: number;
  rows: number;
  w: number;
  h: number;
  at: (index: number) => { x: number; y: number };
}

/**
 * Lays `count` hero cards inside a column `availW` x `availH` wide. Cards keep their width and
 * wrap into rows; when the rows would not fit the height, the cards get shorter (never below
 * `HERO_CARD_MIN_H`), so a third, fourth... hero never runs into the loadout column.
 */
export function heroGrid(count: number, availW: number, availH: number, card: HeroCardSize): HeroGrid {
  const cols = Math.max(1, Math.floor((availW + card.gap) / (card.w + card.gap)));
  const rows = Math.max(1, Math.ceil(count / cols));
  const fit = Math.floor((availH - card.gap * (rows - 1)) / rows);
  const h = rows === 1 ? card.h : Math.max(HERO_CARD_MIN_H, Math.min(card.h, fit));
  return {
    cols,
    rows,
    w: card.w,
    h,
    at: (i) => ({ x: (i % cols) * (card.w + card.gap), y: Math.floor(i / cols) * (h + card.gap) }),
  };
}

export const HERO_CARD_MIN_H = 96;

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

/** Chapter tab: number-only, so six fit beside the title (FR-69). */
export const TAB_W = 56;
export const TAB_GAP = 8;
/** Gap between the plate's right edge and the last tab. */
const TAB_INSET = 24;

export interface TabRect {
  /** Centre x. */
  x: number;
  w: number;
}

/** Right-aligned tab centres and widths for `count` tabs; a tab is never narrower than the touch floor. */
export function chapterTabRects(count: number, areaX: number, areaW: number, mt: number): TabRect[] {
  const w = Math.max(TAB_W, mt);
  // widened tabs (large touch floors) tighten the gap so six still clear the chapter title
  const gap = w > TAB_W ? 4 : TAB_GAP;
  const right = areaX + areaW - TAB_INSET;
  return Array.from({ length: count }, (_, i) => ({ x: right - (count - 1 - i) * (w + gap) - w / 2, w }));
}

/** Map title: font size, the width one character is estimated at, the ribbon tails and the inset from the plate's left edge. */
export const TITLE_FONT_PX = 32;
const TITLE_CHAR_EM = 0.65;
const TITLE_TAIL = 80;
export const TITLE_INSET = 28;

/** True if `label` (starting at `titleX`, 0.65 em per character, plus the ribbon tails) ends before `tabsLeft`. */
export function chapterTitleFits(label: string, titleX: number, tabsLeft: number, fontPx = TITLE_FONT_PX): boolean {
  return titleX + label.length * fontPx * TITLE_CHAR_EM + TITLE_TAIL <= tabsLeft;
}

export interface ChapterStepper {
  prev: TabRect;
  /** The box between the buttons that names the current chapter. */
  label: TabRect;
  next: TabRect;
}

/** "‹ 7 ›" right-aligned like the tabs: three boxes, each at least the touch floor wide. */
export function chapterStepperRects(areaX: number, areaW: number, mt: number): ChapterStepper {
  const w = Math.max(TAB_W, mt);
  const gap = w > TAB_W ? 4 : TAB_GAP;
  const right = areaX + areaW - TAB_INSET;
  const at = (fromEnd: number): TabRect => ({ x: right - fromEnd * (w + gap) - w / 2, w });
  return { prev: at(2), label: at(1), next: at(0) };
}

export interface ChapterHeader {
  /** Tab per chapter, or a compact "‹ n ›" stepper when even the hero-only title would meet the tab row. */
  row: "tabs" | "stepper";
  /** The full "Chương N · …" title, or the hero-only one. */
  title: "full" | "short";
  tabs: TabRect[];
  stepper: ChapterStepper | null;
  /** Left edge of the control row: the title must end before it. */
  left: number;
}

/**
 * Three levels of fit for the map header. The row (tabs or stepper) is chosen on `titles.widestShort`
 * - the widest hero-only title of any chapter - so it does not flip as the player changes chapter;
 * the title is chosen on the shown chapter's own `full` label, else its `short` one.
 */
export function chapterHeaderLayout(
  count: number,
  areaX: number,
  areaW: number,
  mt: number,
  titles: { full: string; short: string; widestShort: string },
): ChapterHeader {
  const titleX = areaX + TITLE_INSET;
  const tabs = chapterTabRects(count, areaX, areaW, mt);
  const first = tabs[0];
  const tabsLeft = first ? first.x - first.w / 2 : areaX + areaW - TAB_INSET;
  const stepped = chapterStepperRects(areaX, areaW, mt);
  const tight = count >= 2 && !chapterTitleFits(titles.widestShort, titleX, tabsLeft);
  const row = tight ? "stepper" : "tabs";
  const left = tight ? stepped.prev.x - stepped.prev.w / 2 : tabsLeft;
  return {
    row,
    title: chapterTitleFits(titles.full, titleX, left) ? "full" : "short",
    tabs: tight ? [] : tabs,
    stepper: tight ? stepped : null,
    left,
  };
}
