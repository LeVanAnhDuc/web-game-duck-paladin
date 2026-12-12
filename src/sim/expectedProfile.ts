import { LEVEL } from "../core/balance";
import { cardOwnership, meetsCardRequires } from "../core/cards";
import { newProfile, stageReward, type Profile } from "../core/profile";
import { levelPrice } from "../core/stats";
import type { ContentIndex } from "../core/types";

/**
 * The hero the simulation plays. Son Tinh costs more than a normal player has spare by
 * the boss stage (see goldBudgetAt), so a normal player still has Giong.
 */
export const SIM_HERO_ID = "giong";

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
 * Gold a normal player has earned on arrival at `stageIndex` (1-based): every earlier
 * stage's Normal win reward, REPLAY_FACTOR times. Loss gold and goldGain cards are left
 * out, so the budget errs low.
 */
export function goldBudgetAt(c: ContentIndex, stageIndex: number): number {
  return c.stages
    .filter((s) => s.index < stageIndex)
    .reduce((sum, s) => sum + REPLAY_FACTOR * stageReward(c, s, "normal", true, 0), 0);
}

/** One purchase the spend policy made, in order. */
export interface Purchase {
  kind: "unlockUnit" | "levelHero" | "levelUnit";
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
 *  2. level the hero, if affordable;
 *  3. level the owned unit whose next level is cheapest (ties: content order), if affordable;
 * and the shop visit ends after a round that bought nothing. Every price is the one the
 * shop charges (`unlockPrice`, `levelPrice`), deducted for real, so spending never exceeds
 * the budget, and a later stage's profile only adds to an earlier one's.
 */
export function expectedSpendAt(c: ContentIndex, stageIndex: number): ExpectedProfile {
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
  const hero = c.heroes[SIM_HERO_ID];
  const heroOwned = p.heroes[SIM_HERO_ID];
  if (!hero || !heroOwned) throw new Error(`expected profile needs hero ${SIM_HERO_ID}`);

  const round = (): boolean => {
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
      const base = c.units[id]?.levelPriceBase;
      if (base === undefined || owned.level >= LEVEL.max) continue;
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

  for (const s of c.stages) {
    if (s.index >= stageIndex) continue;
    const earned = REPLAY_FACTOR * stageReward(c, s, "normal", true, 0);
    budget += earned;
    gold += earned;
    while (round()) {
      // keep shopping until a whole round finds nothing affordable
    }
  }

  placeCards(p, c, CARD_LEVELS_PER_STAGE * Math.max(0, stageIndex - 1));
  return { profile: p, budget, spent: budget - gold, purchases };
}

/**
 * Spreads `levels` card levels round-robin (content order) over the cards whose `requires`
 * the profile meets (`meetsCardRequires`, the rule card offers use). No gear, so
 * common-skill cards are never picked.
 */
function placeCards(p: Profile, c: ContentIndex, levels: number): void {
  const owned = cardOwnership(p, c);
  const eligible = Object.values(c.cards).filter((card) => meetsCardRequires(card, owned));
  let left = levels;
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
}

/**
 * The "normal player" profile on arrival at a stage: goldBudgetAt spent by the
 * expectedSpendAt policy, plus 2 * (stage - 1) card levels.
 */
export function expectedProfileAt(c: ContentIndex, stageIndex: number): Profile {
  return expectedSpendAt(c, stageIndex).profile;
}
