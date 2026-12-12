import { describe, expect, it } from "vitest";
import { content } from "../content";
import { buildBattleConfig } from "../core/battle/config";
import type { Difficulty, StageDef } from "../core/types";
import { expectedProfileAt, SIM_HERO_ID } from "./expectedProfile";
import { simulateStage, type SimResult } from "./simulate";

/**
 * Seeds (1..SEEDS) per difficulty: the same 100 seeds as the table in
 * docs/specs/chapter-1/balance-sim.md. Since the card offers follow the battle seed (lần 4),
 * the first 50 seeds alone strayed up to 10 points from the 100-seed rate, so a band test on
 * 50 seeds disagreed with the table it is meant to guard.
 */
export const SEEDS = 100;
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
const TIMEOUT_MS = 180_000;

/**
 * Balance tests for one stage. Each stage lives in its own test file so vitest runs the
 * stages in parallel workers; a battle costs ~0.3 s of CPU, so one file for all ten
 * stages would take minutes.
 */
export function describeStageBalance(stageIndex: number): void {
  const stage = content.stages.find((s) => s.index === stageIndex) as StageDef;
  const results = (d: Difficulty, seeds: number): SimResult[] =>
    Array.from({ length: seeds }, (_, i) =>
      // the card offers follow the battle seed: the rate averages over the cards dealt
      simulateStage(buildBattleConfig(expectedProfileAt(content, stageIndex, undefined, i + 1), content, stage, d, SIM_HERO_ID, i + 1)),
    );

  const expectBand = (d: Difficulty, seeds: number): void => {
    const rs = results(d, seeds);
    expect(rs.filter((r) => r === "timeout"), `${stage.id} ${d} timeouts`).toEqual([]);
    const rate = rs.filter((r) => r === "won").length / seeds;
    const [lo, hi] = BANDS[d];
    expect(rate, `${stage.id} ${d} win rate`).toBeGreaterThanOrEqual(lo);
    expect(rate, `${stage.id} ${d} win rate`).toBeLessThanOrEqual(hi);
  };

  const pct = ([lo, hi]: [number, number]): string => `${lo * 100}-${hi * 100}%`;
  describe(`balance of ${stage.id} (${stage.terrain})`, () => {
    it(`wins ${pct(BANDS.normal)} at normal over ${SEEDS} seeds, no timeouts`, { timeout: TIMEOUT_MS }, () => {
      expectBand("normal", SEEDS);
    });

    it(`wins ${pct(BANDS.easy)} at easy over ${SEEDS} seeds, no timeouts`, { timeout: TIMEOUT_MS }, () => {
      expectBand("easy", SEEDS);
    });

    it(`wins ${pct(BANDS.hard)} at hard over ${SEEDS} seeds, no timeouts`, { timeout: TIMEOUT_MS }, () => {
      expectBand("hard", SEEDS);
    });
  });
}
