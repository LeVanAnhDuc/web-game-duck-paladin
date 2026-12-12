import { LEVEL } from "../core/balance";
import { campaignStages, chapterList, grantChapterGifts, stageAt } from "../core/campaign";
import { cardLevelPct, cardOwnership, rollCardOffer } from "../core/cards";
import { newProfile, stageReward, type Profile } from "../core/profile";
import { createRng } from "../core/rng";
import { levelPrice } from "../core/stats";
import type { ContentIndex, Modifier } from "../core/types";

/**
 * The hero the simulation plays in chapter 1. Son Tinh costs more than a normal player has
 * spare by the boss stage (see goldBudgetAt), so a normal player still has Giong.
 */
export const SIM_HERO_ID = "giong";

/**
 * Chapters whose sim hero is not SIM_HERO_ID: none so far. Ruling of the chapter 2 design
 * note (docs/specs/chapter-2/design.md): a normal player keeps the hero they levelled for
 * a whole chapter; the next chapter's gift joins at that level (core giftLevel) as a
 * choice, not a replacement. Hai Ba Trung's rally skill wins far less often than Giong's
 * area hit under this bot, so balancing chapter 2 around her would hand a Giong player a
 * walkover.
 */
export const SIM_HERO_BY_CHAPTER: Readonly<Record<number, string>> = {};

/**
 * The hero the simulation plays at campaign position `order`, levelled by the spend policy.
 * `byChapter` overrides it per chapter (the Hai Ba Trung floor test plays her from 2-1 on).
 */
export function simHeroFor(c: ContentIndex, order: number, byChapter: Readonly<Record<number, string>> = SIM_HERO_BY_CHAPTER): string {
  const chapter = stageAt(c, order)?.chapter ?? 1;
  const id = byChapter[chapter];
  return id !== undefined && chapterList(c).some((ch) => ch.heroIds.includes(id)) ? id : SIM_HERO_ID;
}

/**
 * How many times a normal player clears each stage before moving on: once to pass it,
 * about once more to replay it (a lost run, a mission, or a farm run). The whole gold
 * budget of the expected profile is Normal win rewards times this factor — anything a
 * stage needs beyond it is grinding, which spec section 2 says a normal player should not
 * have to do much of.
 */
export const REPLAY_FACTOR = 2;
/** Card levels picked per stage cleared before this one. */
const CARD_LEVELS_PER_STAGE = 2;

/**
 * Gold a normal player has earned on arrival at campaign position `order` (1-based, see
 * src/core/campaign): every earlier stage's Normal win reward, REPLAY_FACTOR times. Loss
 * gold and goldGain cards are left out, so the budget errs low.
 */
export function goldBudgetAt(c: ContentIndex, order: number): number {
  return campaignStages(c)
    .slice(0, Math.max(0, order - 1))
    .reduce((sum, s) => sum + REPLAY_FACTOR * stageReward(c, s, "normal", true, 0), 0);
}

/** One purchase the spend policy made, in order. */
export interface Purchase {
  /** `gift`: a chapter's gift hero joining (price 0), when the stage before its chapter falls. */
  kind: "unlockUnit" | "levelHero" | "levelUnit" | "gift";
  id: string;
  price: number;
}

export interface ExpectedProfile {
  profile: Profile;
  budget: number;
  spent: number;
  purchases: Purchase[];
}

/**
 * The spend policy behind expectedProfileAt. The player goes to the shop after each
 * cleared stage, with that stage's gold (Normal win reward × REPLAY_FACTOR) plus whatever
 * was left over, and buys in rounds. Each round, in this fixed priority:
 *  1. unlock the cheapest still-locked common unit, if affordable;
 *  2. level the hero the next stage is played with (simHeroFor), if affordable;
 *  3. level the owned unit whose next level is cheapest (ties: content order), if affordable;
 * and the shop visit ends after a round that bought nothing. Every price is the one the
 * shop charges (`unlockPrice`, `levelPrice`), deducted for real, so spending never exceeds
 * the budget, and a later stage's profile only adds to an earlier one's.
 */
export function expectedSpendAt(
  c: ContentIndex,
  order: number,
  pick: CardPicker = botCardPick,
  cardSeed = CARD_SEED,
  byChapter: Readonly<Record<number, string>> = SIM_HERO_BY_CHAPTER,
): ExpectedProfile {
  const p = newProfile(c);
  let gold = 0;
  let budget = 0;
  const purchases: Purchase[] = [];
  const buy = (kind: Purchase["kind"], id: string, price: number): void => {
    gold -= price;
    purchases.push({ kind, id, price });
  };

  const locked = Object.values(c.units)
    .filter((u) => u.side === "player" && u.heroId === undefined && u.unlockPrice !== undefined)
    .sort((a, b) => (a.unlockPrice as number) - (b.unlockPrice as number));
  const round = (heroId: string): boolean => {
    const hero = c.heroes[heroId];
    const heroOwned = p.heroes[heroId];
    if (!hero || !heroOwned) throw new Error(`expected profile needs hero ${heroId}`);
    let bought = false;
    const next = locked.find((u) => !(u.id in p.units));
    if (next && (next.unlockPrice as number) <= gold) {
      p.units[next.id] = { level: LEVEL.min };
      buy("unlockUnit", next.id, next.unlockPrice as number);
      bought = true;
    }
    if (heroOwned.level < LEVEL.max) {
      const price = levelPrice(hero.levelPriceBase, heroOwned.level);
      if (price <= gold) {
        heroOwned.level += 1;
        buy("levelHero", hero.id, price);
        bought = true;
      }
    }
    let cheapest: { id: string; price: number } | null = null;
    for (const [id, owned] of Object.entries(p.units)) {
      const def = c.units[id];
      const base = def?.levelPriceBase;
      if (base === undefined || owned.level >= LEVEL.max) continue;
      // the ★ units of a hero the bot does not field never reach the field: no gold for them
      if (def?.heroId !== undefined && def.heroId !== heroId) continue;
      const price = levelPrice(base, owned.level);
      if (cheapest === null || price < cheapest.price) cheapest = { id, price };
    }
    if (cheapest && cheapest.price <= gold) {
      (p.units[cheapest.id] as { level: number }).level += 1;
      buy("levelUnit", cheapest.id, cheapest.price);
      bought = true;
    }
    return bought;
  };

  // one offer stream for the whole run: the profile of stage n is a prefix of stage n + 1's
  const cardRng = createRng(cardSeed);
  const all = campaignStages(c);
  for (let i = 0; i + 1 < order && i < all.length; i++) {
    const s = all[i]!;
    // the cards come from the missions of this stage's battles, before the shop visit
    for (let k = 0; k < CARD_LEVELS_PER_STAGE; k++) {
      const offer = rollCardOffer(cardRng, c, cardOwnership(p, c));
      const id = pick(c, p.cards, offer, simHeroFor(c, i + 1, byChapter));
      if (id !== null) p.cards[id] = (p.cards[id] ?? 0) + 1;
    }
    const earned = REPLAY_FACTOR * stageReward(c, s, "normal", true, 0);
    budget += earned;
    gold += earned;
    // the win opens the next stage, and a chapter boss the next chapter with its gift hero
    p.stages[s.id] = "normal";
    for (const id of grantChapterGifts(p, c)) purchases.push({ kind: "gift", id, price: 0 });
    const heroId = simHeroFor(c, i + 2, byChapter);
    while (round(heroId)) {
      // keep shopping until a whole round finds nothing affordable
    }
  }

  return { profile: p, budget, spent: budget - gold, purchases };
}

/** How the simulated player takes one card from an offer; null when the offer is empty. */
export type CardPicker = (
  c: ContentIndex,
  levels: Readonly<Record<string, number>>,
  offer: readonly string[],
  /** The hero the player fields: cards for another hero's skill or ★ units are worth little. */
  heroId?: string,
) => string | null;

/**
 * A player who ignores what the cards do: a uniformly random card of each offer (its own
 * seeded stream). Only for the balance check that the bands do not need a clever picker.
 */
export function randomCardPicker(seed = 7): CardPicker {
  const rng = createRng(seed);
  return (_c, _levels, offer) => (offer.length === 0 ? null : (offer[rng.int(0, offer.length - 1)] as string));
}

/**
 * Default seed of the card offers the expected profile is dealt. The balance suite and
 * `pnpm sim` pass the battle seed instead, so a win rate averages over the cards a normal
 * player might have been offered, not one lucky or unlucky stream.
 */
export const CARD_SEED = 1;

/**
 * How much the simulated player wants one point of percent of each stat on a card. The bot
 * spams cheap units, so unit energy and summon cooldown come first, then the stats of its
 * units; gold is worth little because the expected budget ignores goldGain anyway.
 */
export const CARD_VALUE: Partial<Record<Modifier["stat"], number>> = {
  unitEnergyRegen: 1,
  unitCooldown: 0.6,
  atk: 0.5,
  hp: 0.5,
  power: 0.3,
  skillEnergyRegen: 0.4,
  skillCooldown: 0.3,
  baseHp: 0.3,
  respawnMs: 0.2,
  speed: 0.1,
  goldGain: 0.1,
};
/** Hero cards count for less: one hero against a stream of units. */
const HERO_FACTOR = 0.6;
/** What landing on a card's max level adds to its pick value (its bonus switches on). */
const MAX_BONUS_VALUE = 0.02;

/** Value of a card that only helps a hero the player does not field: below any useful card. */
const UNFIELDED_VALUE = -1;

/** True when the card helps a hero other than `heroId` (its signature skill or ★ units). */
function forOtherHero(c: ContentIndex, cardId: string, heroId: string | undefined): boolean {
  const def = c.cards[cardId];
  if (!def || heroId === undefined) return false;
  if (def.requires?.heroId !== undefined && def.requires.heroId !== heroId) return true;
  const t = def.perLevel.target;
  if (typeof t === "object" && "unitId" in t) {
    const owner = c.units[t.unitId]?.heroId;
    return owner !== undefined && owner !== heroId;
  }
  return false;
}

/** The value of raising `cardId` one level from `from`: weighted size of the step. */
function cardPickValue(c: ContentIndex, cardId: string, from: number, heroId?: string): number {
  const def = c.cards[cardId];
  if (!def || from >= def.maxLevel) return -Infinity;
  if (forOtherHero(c, cardId, heroId)) return UNFIELDED_VALUE;
  const step = cardLevelPct(def, from + 1) - cardLevelPct(def, from);
  const weight = (CARD_VALUE[def.perLevel.stat] ?? 0) * (def.perLevel.target === "hero" ? HERO_FACTOR : 1);
  return weight * Math.abs(step) + (from + 1 >= def.maxLevel ? MAX_BONUS_VALUE : 0);
}

/**
 * The card a simple player takes from an offer: the highest `cardPickValue` (ties: offer
 * order); a card for a hero it does not field only when nothing else is offered. null for an empty offer (the game pays gold instead, which the budget ignores).
 */
export function botCardPick(
  c: ContentIndex,
  levels: Readonly<Record<string, number>>,
  offer: readonly string[],
  heroId?: string,
): string | null {
  let best: string | null = null;
  let bestValue = -Infinity;
  for (const id of offer) {
    const v = cardPickValue(c, id, levels[id] ?? 0, heroId);
    if (v > bestValue) {
      best = id;
      bestValue = v;
    }
  }
  return best;
}

/**
 * The "normal player" profile on arrival at campaign position `order` (every earlier stage
 * won at Normal): goldBudgetAt spent by the
 * expectedSpendAt policy, plus 2 * (stage - 1) card levels, each the `botCardPick` of a
 * seeded `rollCardOffer` dealt with the ownership of that moment.
 */
export function expectedProfileAt(
  c: ContentIndex,
  order: number,
  pick?: CardPicker,
  cardSeed?: number,
  byChapter?: Readonly<Record<number, string>>,
): Profile {
  return expectedSpendAt(c, order, pick, cardSeed, byChapter).profile;
}
