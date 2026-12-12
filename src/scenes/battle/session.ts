import { CARD_FALLBACK_GOLD } from "../../core/balance";
import { stageOrder } from "../../core/campaign";
import { buildBattleConfig, goldGainPct } from "../../core/battle/config";
import { createBattle, type BattleEvent, type BattleState, type Command } from "../../core/battle/state";
import { applyCardMidBattle, cardLevelDelta, cardOwnership, rollCardOffer } from "../../core/cards";
import { applyStageResult, chooseCard, type GearInstance, type Profile } from "../../core/profile";
import { createRng } from "../../core/rng";
import type { ContentIndex, Difficulty, StageDef } from "../../core/types";
import { createLoop, type BattleLoop } from "./loop";

export interface SessionOptions {
  content: ContentIndex;
  stage: StageDef;
  difficulty: Difficulty;
  heroId: string;
  profile: Profile;
  seed: number;
  /** Persists the profile. The dev 'expected' preset passes a no-op: it never writes the real save. */
  save: (p: Profile) => void;
}

export interface BattleOutcome {
  result: "won" | "lost";
  /** Stage gold from `applyStageResult` only. */
  readonly stageGold: number;
  /** Everything this battle paid: stage gold plus card fallback gold (also any paid after the end). Show this one. */
  readonly totalGold: number;
  drop: GearInstance | null;
  /** Heroes this win gifted by opening their chapter (core grantChapterGifts). */
  gifts: string[];
}

export interface BattleSession {
  readonly loop: BattleLoop;
  readonly state: BattleState;
  /** The profile with every card, fallback gold and stage result of this battle applied. */
  readonly profile: Profile;
  /** The open card offer, or null when none is waiting for the player. */
  readonly offer: readonly string[] | null;
  /** The mission whose completion opened the current offer. */
  readonly offerMission: number | null;
  /** Card ids picked this battle, in order. */
  readonly cardsGained: readonly string[];
  /** Gold paid instead of cards when nothing could be offered. */
  readonly fallbackGold: number;
  /** Set once, when the battle ends. */
  readonly outcome: BattleOutcome | null;
  /** Ticks the loop (nothing once the battle has ended) and handles the events. */
  tick(deltaMs: number, commands: readonly Command[]): BattleEvent[];
  /** Handles one batch of battle events (`tick` calls this). */
  onEvents(events: readonly BattleEvent[]): void;
  /** Takes a card from the open offer. False when `cardId` is not offered. */
  pick(cardId: string): boolean;
}

/**
 * The pure shell around one battle: the loop plus the profile it feeds. A completed
 * mission opens a card offer and holds the loop with `card` until the player picks
 * (spec 5.10); the pick is saved at once and applied to the running battle as one
 * level step. The end of the battle pays the stage result exactly once (Review Focus 4, 5).
 * Offers and drops roll on a UI rng seeded from seed + 1, so they never move `state.rng`.
 */
export function createSession(opts: SessionOptions): BattleSession {
  const { content, stage, difficulty, heroId, save } = opts;
  const state = createBattle(buildBattleConfig(opts.profile, content, stage, difficulty, heroId, opts.seed));
  const loop = createLoop(state);
  const uiRng = createRng((opts.seed + 1) >>> 0);

  let profile = opts.profile;
  let offer: string[] | null = null;
  let offerMission: number | null = null;
  const queued: number[] = [];
  const cardsGained: string[] = [];
  let fallbackGold = 0;
  let outcome: BattleOutcome | null = null;

  /** Opens the next queued offer, paying fallback gold for empty ones; resumes when none is left. */
  const openNext = (): void => {
    while (queued.length > 0) {
      const mission = queued.shift() as number;
      const cards = rollCardOffer(uiRng, content, cardOwnership(profile, content));
      if (cards.length > 0) {
        offer = cards;
        offerMission = mission;
        loop.pause("card");
        return;
      }
      // by campaign position (invariant #11): 2-1 pays more than 1-10, not like 1-1
      const gold = CARD_FALLBACK_GOLD * Math.max(1, stageOrder(content, stage.id));
      profile = { ...structuredClone(profile), gold: profile.gold + gold };
      fallbackGold += gold;
      save(profile);
    }
    offer = null;
    offerMission = null;
    loop.resume("card");
  };

  const finish = (result: "won" | "lost"): void => {
    const r = applyStageResult(profile, content, stage, difficulty, result === "won", uiRng, goldGainPct(state.cfg.mods));
    profile = r.profile;
    const stageGold = r.gold;
    outcome = {
      result,
      stageGold,
      get totalGold() {
        return stageGold + fallbackGold;
      },
      drop: r.drop,
      gifts: r.gifts,
    };
    save(profile);
  };

  const session: BattleSession = {
    loop,
    state,
    get profile() {
      return profile;
    },
    get offer() {
      return offer;
    },
    get offerMission() {
      return offerMission;
    },
    cardsGained,
    get fallbackGold() {
      return fallbackGold;
    },
    get outcome() {
      return outcome;
    },
    tick(deltaMs, commands) {
      if (outcome) return [];
      const events = loop.tick(deltaMs, commands);
      session.onEvents(events);
      return events;
    },
    onEvents(events) {
      for (const e of events) {
        if (e.type === "missionComplete") queued.push(e.index);
        else if (e.type === "ended" && !outcome) finish(e.result);
      }
      if (queued.length > 0 && offer === null) openNext();
    },
    pick(cardId) {
      if (!offer || !offer.includes(cardId)) return false;
      const from = profile.cards[cardId] ?? 0;
      const r = chooseCard(profile, content, cardId);
      if (!r.ok) return false;
      profile = r.profile;
      if (!outcome) {
        const delta = cardLevelDelta(content, cardId, from);
        applyCardMidBattle(state, delta.mods, delta.specials);
      }
      cardsGained.push(cardId);
      save(profile);
      offer = null;
      openNext();
      return true;
    },
  };
  return session;
}
