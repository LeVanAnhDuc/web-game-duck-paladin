import { describe, expect, it } from "vitest";
import { content } from "../content";
import { buildBattleConfig } from "../core/battle/config";
import type { Difficulty, StageDef } from "../core/types";
import { expectedProfileAt, SIM_HERO_ID } from "./expectedProfile";
import { simulateStage, type SimResult } from "./simulate";

/** Seeds for the normal-difficulty win-rate band (the first ORDER_SEEDS are reused below). */
export const NORMAL_SEEDS = 50;
/** Seeds per difficulty for the easy >= normal >= hard ordering. */
export const ORDER_SEEDS = 20;
/** A normal player should usually clear a stage, but not every time (spec section 2). */
export const NORMAL_BAND: [number, number] = [0.5, 0.95];
const TIMEOUT_MS = 60_000;

/**
 * Balance tests for one stage. Each stage lives in its own test file so vitest runs the
 * stages in parallel workers; a battle costs ~0.3 s of CPU, so one file for all ten
 * stages would take minutes.
 */
export function describeStageBalance(stageIndex: number): void {
  const stage = content.stages.find((s) => s.index === stageIndex) as StageDef;
  const profile = expectedProfileAt(content, stageIndex);
  const cache = new Map<string, SimResult>();
  const run = (d: Difficulty, seed: number): SimResult => {
    const key = `${d}:${seed}`;
    let r = cache.get(key);
    if (r === undefined) {
      r = simulateStage(buildBattleConfig(profile, content, stage, d, SIM_HERO_ID, seed));
      cache.set(key, r);
    }
    return r;
  };
  const results = (d: Difficulty, seeds: number): SimResult[] =>
    Array.from({ length: seeds }, (_, i) => run(d, i + 1));
  const winRate = (d: Difficulty, seeds: number): number =>
    results(d, seeds).filter((r) => r === "won").length / seeds;

  describe(`balance of ${stage.id} (${stage.terrain})`, () => {
    it(`wins ${NORMAL_BAND[0] * 100}-${NORMAL_BAND[1] * 100}% at normal over ${NORMAL_SEEDS} seeds, no timeouts`, { timeout: TIMEOUT_MS }, () => {
      const normal = results("normal", NORMAL_SEEDS);
      expect(normal.filter((r) => r === "timeout")).toEqual([]);
      const rate = winRate("normal", NORMAL_SEEDS);
      expect(rate, `${stage.id} normal win rate`).toBeGreaterThanOrEqual(NORMAL_BAND[0]);
      expect(rate, `${stage.id} normal win rate`).toBeLessThanOrEqual(NORMAL_BAND[1]);
    });

    it(`orders easy >= normal >= hard over ${ORDER_SEEDS} seeds`, { timeout: TIMEOUT_MS }, () => {
      const easy = winRate("easy", ORDER_SEEDS);
      const normal = winRate("normal", ORDER_SEEDS);
      const hard = winRate("hard", ORDER_SEEDS);
      expect(easy, `${stage.id} easy vs normal`).toBeGreaterThanOrEqual(normal);
      expect(normal, `${stage.id} normal vs hard`).toBeGreaterThanOrEqual(hard);
    });
  });
}
