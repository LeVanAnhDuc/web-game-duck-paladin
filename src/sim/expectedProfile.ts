import { LEVEL } from "../core/balance";
import { cardOwnership, meetsCardRequires } from "../core/cards";
import { newProfile, type Profile } from "../core/profile";
import type { ContentIndex } from "../core/types";

/**
 * The hero the simulation plays. Son Tinh costs more than the whole chapter pays at
 * normal (see expectedProfileAt's gold estimate), so a normal player still has Giong.
 */
export const SIM_HERO_ID = "giong";

/** Levels a normal player has on hero and units when reaching stage `stageIndex` (1-based). */
const LEVEL_PER_STAGE = 1.5;
/** Card levels picked per stage cleared before this one. */
const CARD_LEVELS_PER_STAGE = 2;

/** Gold earned by clearing every earlier stage once at normal. */
export function goldBefore(c: ContentIndex, stageIndex: number): number {
  return c.stages
    .filter((s) => s.index < stageIndex)
    .reduce((sum, s) => sum + s.goldReward, 0);
}

/**
 * The "normal player" profile on arrival at a stage: hero and every owned unit at
 * 1 + floor(1.5 * (stage - 1)); every common unit whose unlock price fits the gold
 * earned so far; 2 * (stage - 1) card levels spread round-robin (content order) over
 * the cards whose `requires` the profile meets (`meetsCardRequires`, the rule card offers
 * use). No gear, so common-skill cards are never picked.
 */
export function expectedProfileAt(c: ContentIndex, stageIndex: number): Profile {
  const p = newProfile(c);
  const cleared = Math.max(0, stageIndex - 1);
  const level = Math.min(LEVEL.max, LEVEL.min + Math.floor(LEVEL_PER_STAGE * cleared));
  const gold = goldBefore(c, stageIndex);

  for (const u of Object.values(c.units)) {
    if (u.side !== "player" || u.heroId !== undefined || u.unlockPrice === undefined) continue;
    if (u.unlockPrice <= gold) p.units[u.id] = { level: LEVEL.min };
  }
  for (const h of Object.values(p.heroes)) h.level = level;
  for (const u of Object.values(p.units)) u.level = level;

  const owned = cardOwnership(p, c);
  const eligible = Object.values(c.cards).filter((card) => meetsCardRequires(card, owned));
  let left = CARD_LEVELS_PER_STAGE * cleared;
  while (left > 0) {
    let placed = false;
    for (const card of eligible) {
      if (left === 0) break;
      const lv = p.cards[card.id] ?? 0;
      if (lv >= card.maxLevel) continue;
      p.cards[card.id] = lv + 1;
      left--;
      placed = true;
    }
    if (!placed) break;
  }
  return p;
}
