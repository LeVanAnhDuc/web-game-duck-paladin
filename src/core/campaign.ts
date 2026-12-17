import { ITEM_SLOTS, LEVEL, SKILL_SLOTS } from "./balance";
import type { Profile } from "./profile";
import type { ChapterDef, ContentIndex, StageDef } from "./types";

/**
 * The campaign as one sequence: stages ordered by chapter, then by their index inside the
 * chapter. A stage's 1-based position in it is its "order" — the id the hub and the battle
 * pass around, since `StageDef.index` restarts at 1 in every chapter.
 */
export function campaignStages(c: ContentIndex): StageDef[] {
  return [...c.stages].sort((a, b) => a.chapter - b.chapter || a.index - b.index);
}

/** The stage at campaign position `order` (1-based), if any. */
export function stageAt(c: ContentIndex, order: number): StageDef | undefined {
  return Number.isInteger(order) && order >= 1 ? campaignStages(c)[order - 1] : undefined;
}

/** Campaign position (1-based) of a stage id, or 0 when the id is unknown. */
export function stageOrder(c: ContentIndex, stageId: string): number {
  return campaignStages(c).findIndex((s) => s.id === stageId) + 1;
}

/** The chapters, chapter 1 implied when content declares none. Sorted by id. */
export function chapterList(c: ContentIndex): ChapterDef[] {
  if (c.chapters && c.chapters.length > 0) return [...c.chapters].sort((a, b) => a.id - b.id);
  // implied chapter 1 (tests, tiny content): every non-signature skill and every item can drop
  const dropIds = [...Object.values(c.skills).filter((k) => !k.signature).map((k) => k.id), ...Object.keys(c.items)];
  return [{ id: 1, heroIds: Object.keys(c.heroes), giftHeroIds: [...c.giftHeroIds], dropIds }];
}

/**
 * Spec 5.7 across chapters (chapters-2-5 design §1): the first stage of the campaign is
 * always open; any other opens once the stage before it in campaign order has been won at
 * any difficulty — so chapter 2's first stage waits for chapter 1's boss.
 */
export function stageUnlocked(p: Profile, c: ContentIndex, order: number): boolean {
  const stage = stageAt(c, order);
  if (!stage) return false;
  const prev = stageAt(c, order - 1);
  return prev === undefined || p.stages[prev.id] !== undefined;
}

/** A chapter is open once its first stage is. Chapter 1 always is. */
export function chapterUnlocked(p: Profile, c: ContentIndex, chapter: number): boolean {
  const all = campaignStages(c);
  const first = all.findIndex((s) => s.chapter === chapter);
  if (first < 0) return false;
  return stageUnlocked(p, c, first + 1);
}

/** The chapter that introduces a hero; 1 for a hero no chapter lists. */
export function heroChapter(c: ContentIndex, heroId: string): number {
  return chapterList(c).find((ch) => ch.heroIds.includes(heroId))?.id ?? 1;
}

/** A hero can be bought (or is gifted) only once the chapter that introduces it is open. */
export function heroAvailable(p: Profile, c: ContentIndex, heroId: string): boolean {
  return chapterUnlocked(p, c, heroChapter(c, heroId));
}

/**
 * The level a later chapter's hero joins at, gifted or bought (ADR-0009): the chapter's
 * `giftLevel` (about the level a normal player's hero has when the chapter opens), but
 * never above the strongest hero the player already has. A hero that joined at level 1
 * beside a level-16 army would be a hero nobody plays. Its ★ units join at the same level.
 * Chapter 1 heroes, and chapters without a `giftLevel`, join at level 1.
 */
export function giftLevel(p: Profile, c: ContentIndex, heroId: string): number {
  const chapter = chapterList(c).find((ch) => ch.heroIds.includes(heroId));
  const floor = chapter?.giftLevel ?? LEVEL.min;
  const strongest = Math.max(LEVEL.min, ...Object.values(p.heroes).map((h) => h.level));
  return Math.max(LEVEL.min, Math.min(LEVEL.max, floor, strongest));
}

/**
 * Grants, in place, every gift hero of every open chapter the profile does not own yet,
 * with an empty loadout, at `giftLevel`, and its ★ units at that level too. Returns the
 * ids it granted, in chapter order. Idempotent: a second call grants nothing.
 */
export function grantChapterGifts(p: Profile, c: ContentIndex): string[] {
  const granted: string[] = [];
  for (const ch of chapterList(c)) {
    if (!chapterUnlocked(p, c, ch.id)) continue;
    for (const heroId of ch.giftHeroIds) {
      const hero = c.heroes[heroId];
      if (!hero || p.heroes[heroId]) continue;
      const level = giftLevel(p, c, heroId);
      p.heroes[heroId] = { level };
      p.loadouts[heroId] = {
        items: Array.from({ length: ITEM_SLOTS }, () => null),
        skills: Array.from({ length: SKILL_SLOTS }, () => null),
      };
      for (const unitId of hero.uniqueUnitIds) {
        if (!p.units[unitId]) p.units[unitId] = { level };
      }
      granted.push(heroId);
    }
  }
  return granted;
}
