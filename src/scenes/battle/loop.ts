import { advance } from "../../core/battle/step";
import type { BattleEvent, BattleState, Command } from "../../core/battle/state";

/**
 * Why the battle is not advancing. `hidden` = tab hidden / screen locked, `rotate` = the
 * "rotate to landscape" cover is up, `menu` = pause menu, `card` = a card offer is open,
 * `hud` = the battle HUD scene has not been created yet.
 */
export type PauseReason = "menu" | "card" | "hidden" | "rotate" | "hud";

export interface BattleLoop {
  readonly state: BattleState;
  /** Advances by deltaMs unless paused. Returns this advance's events ([] when paused). */
  tick(deltaMs: number, commands: readonly Command[]): BattleEvent[];
  pause(reason: PauseReason): void;
  resume(reason: PauseReason): void;
  /** True while at least one reason holds. */
  readonly paused: boolean;
}

/**
 * Pure frame driver around `advance`. Pause reasons stack: the battle runs again only once
 * every reason has been resumed. Time that passes while paused is dropped, not caught up,
 * and so are the commands of a paused tick. When an advance completes a mission the loop
 * pauses itself with `card`, because core keeps running after `missionComplete` and the
 * card offer must freeze the battle until the player picks.
 */
export function createLoop(state: BattleState): BattleLoop {
  const reasons = new Set<PauseReason>();
  return {
    state,
    get paused() {
      return reasons.size > 0;
    },
    pause(reason) {
      reasons.add(reason);
    },
    resume(reason) {
      reasons.delete(reason);
    },
    tick(deltaMs, commands) {
      if (reasons.size > 0) return [];
      advance(state, deltaMs, commands);
      const events = state.events;
      if (events.some((e) => e.type === "missionComplete")) reasons.add("card");
      return events;
    },
  };
}
