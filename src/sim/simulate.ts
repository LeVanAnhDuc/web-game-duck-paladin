import { createBattle, type BattleConfig } from "../core/battle/state";
import { step } from "../core/battle/step";
import { botCommands } from "./bot";

export type SimResult = "won" | "lost" | "timeout";

/** Plays one battle tick by tick with the bot until it ends or `maxMs` of game time passes. */
export function simulateStage(cfg: BattleConfig, maxMs = 600000): SimResult {
  const s = createBattle(cfg);
  while (s.nowMs < maxMs) {
    step(s, botCommands(s));
    if (s.phase === "won" || s.phase === "lost") return s.phase;
  }
  return "timeout";
}
