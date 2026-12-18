import { createBattle, type BattleConfig } from "../core/battle/state";
import { step } from "../core/battle/step";
import { botCommands, type BotOptions } from "./bot";

export type SimResult = "won" | "lost" | "timeout";

/** Plays one battle tick by tick with the bot (`bot` options) until it ends or `maxMs` of game time passes. */
export function simulateStage(cfg: BattleConfig, maxMs = 600000, bot: BotOptions = {}): SimResult {
  const s = createBattle(cfg);
  while (s.nowMs < maxMs) {
    step(s, botCommands(s, bot));
    if (s.phase === "won" || s.phase === "lost") return s.phase;
  }
  return "timeout";
}
