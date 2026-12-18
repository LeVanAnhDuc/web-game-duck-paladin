import { describe, expect, it } from "vitest";
import { content } from "../content";
import { buildBattleConfig } from "../core/battle/config";
import { stageAt, stageOrder } from "../core/campaign";
import type { Difficulty, StageDef } from "../core/types";
import { expectedProfileAt, simHeroFor } from "./expectedProfile";
import { simulateStage, type SimResult } from "./simulate";

/**
 * True under `pnpm test:balance` (vitest `--mode balance`, see vite.config.ts): the full band
 * gate. Plain `pnpm test` runs a smoke of the same files instead.
 */
export const BALANCE_GATE = process.env.BALANCE_GATE === "1";
/**
 * Seeds (1..SEEDS) per difficulty. The gate uses the same 100 seeds as the table in
 * docs/specs/chapter-1/balance-sim.md: since the card offers follow the battle seed (lần 4),
 * the first 50 seeds alone strayed up to 10 points from the 100-seed rate. The smoke uses 40:
 * at 20 seeds c1s4 Normal read 40% against 67% over 100, outside even a ±12 band.
 * Since lần 5 the gate runs seeds 1..200: data tuned on 1..100 alone drifted up to 12 points
 * on 101..200 (chapter 2 Hard), so the held-out half is part of the gate.
 */
export const SEEDS = BALANCE_GATE ? 200 : 40;
/** How far the smoke widens each band: it only catches gross breakage, not drift. */
export const SMOKE_SLACK = 0.12;
/**
 * Win-rate band per difficulty for the expected profile, every stage. Normal: a normal
 * player usually clears a stage, but not every time (spec section 2). Easy is not an
 * automatic win and Hard is winnable (product owner review of the balance table).
 */
export const BANDS: Record<Difficulty, [number, number]> = {
  easy: [0.85, 0.97],
  normal: [0.6, 0.8],
  hard: [0.25, 0.5],
};
const TIMEOUT_MS = 600_000;

const bandFor = (d: Difficulty): [number, number] => {
  const [lo, hi] = BANDS[d];
  return BALANCE_GATE ? [lo, hi] : [Math.max(0, lo - SMOKE_SLACK), Math.min(1, hi + SMOKE_SLACK)];
};

/**
 * Balance tests for one stage, by campaign position (src/core/campaign) or stage id. Each
 * stage lives in its own test file so vitest runs the stages in parallel workers; a battle
 * costs ~0.3 s of CPU, so one file for all ten stages of a chapter would take minutes.
 */
export function describeStageBalance(ref: number | string): void {
  const order = typeof ref === "number" ? ref : stageOrder(content, ref);
  const stage = stageAt(content, order) as StageDef;
  const heroId = simHeroFor(content, order);
  const results = (d: Difficulty, seeds: number): SimResult[] =>
    Array.from({ length: seeds }, (_, i) =>
      // the card offers follow the battle seed: the rate averages over the cards dealt
      simulateStage(buildBattleConfig(expectedProfileAt(content, order, undefined, i + 1), content, stage, d, heroId, i + 1)),
    );

  const expectBand = (d: Difficulty, seeds: number): void => {
    const rs = results(d, seeds);
    expect(rs.filter((r) => r === "timeout"), `${stage.id} ${d} timeouts`).toEqual([]);
    const rate = rs.filter((r) => r === "won").length / seeds;
    const [lo, hi] = bandFor(d);
    expect(rate, `${stage.id} ${d} win rate`).toBeGreaterThanOrEqual(lo);
    expect(rate, `${stage.id} ${d} win rate`).toBeLessThanOrEqual(hi);
  };

  const pct = ([lo, hi]: [number, number]): string => `${Math.round(lo * 100)}-${Math.round(hi * 100)}%`;
  describe(`balance of ${stage.id} (${stage.terrain})`, () => {
    it(`wins ${pct(bandFor("normal"))} at normal over ${SEEDS} seeds, no timeouts`, { timeout: TIMEOUT_MS }, () => {
      expectBand("normal", SEEDS);
    });

    it(`wins ${pct(bandFor("easy"))} at easy over ${SEEDS} seeds, no timeouts`, { timeout: TIMEOUT_MS }, () => {
      expectBand("easy", SEEDS);
    });

    it(`wins ${pct(bandFor("hard"))} at hard over ${SEEDS} seeds, no timeouts`, { timeout: TIMEOUT_MS }, () => {
      expectBand("hard", SEEDS);
    });
  });
}

/** Seeds of the hero floor tests (gate only). */
export const FLOOR_SEEDS = 40;

/**
 * A playability floor for a hero the main bands do not field: the bot plays `heroId` from
 * its chapter on (the expected profile levels that hero, its ★ units and its cards
 * instead), and must win at least `minNormal` at Normal. Runs under `pnpm test:balance`
 * only. Hai Ba Trung's floor (chapter-2 design §3): a gift the player cannot win with is
 * no gift.
 */
export function describeHeroFloor(stageId: string, heroId: string, minNormal: number): void {
  const order = stageOrder(content, stageId);
  const stage = stageAt(content, order) as StageDef;
  const byChapter = { [stage.chapter]: heroId };
  describe.runIf(BALANCE_GATE)(`${heroId} on ${stage.id}`, () => {
    it(`wins at least ${Math.round(minNormal * 100)}% at normal over ${FLOOR_SEEDS} seeds`, { timeout: TIMEOUT_MS }, () => {
      let won = 0;
      for (let seed = 1; seed <= FLOOR_SEEDS; seed++) {
        const p = expectedProfileAt(content, order, undefined, seed, byChapter);
        // the floor hero plays its ★ units: the bot saves for them (BotOptions.saveForStar)
        const cfg = buildBattleConfig(p, content, stage, "normal", heroId, seed);
        if (simulateStage(cfg, undefined, { saveForStar: true }) === "won") won++;
      }
      expect(won / FLOOR_SEEDS, `${heroId} ${stage.id} normal win rate`).toBeGreaterThanOrEqual(minNormal);
    });
  });
}