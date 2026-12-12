import { describe, expect, it } from "vitest";
import { ROUND_PAUSE_MS, TICK_MS } from "../balance";
import { makeConfig, testContent } from "../testFixtures";
import type { UnitDef } from "../types";
import { recordRoundEnd } from "./missions";
import { step } from "./step";
import { addCombatant, createBattle, type BattleEvent, type BattleState, type MissionState } from "./state";

const bandit = testContent.units.bandit as UnitDef;

/** Empty field, no hero, AI off, with exactly the given missions. */
function arena(missions: MissionState[]): BattleState {
  const s = createBattle(makeConfig());
  s.units = [];
  s.hero.combatantId = null;
  s.hero.respawnMs = Infinity;
  s.ai.enabled = false;
  s.missions = missions;
  return s;
}

const m = (kind: MissionState["kind"], target: number): MissionState => ({
  kind,
  target,
  progress: 0,
  done: false,
});

const completes = (evs: BattleEvent[]) => evs.filter((e) => e.type === "missionComplete");

function killOne(s: BattleState): BattleEvent[] {
  const e = addCombatant(s, "enemy", bandit, { ...bandit.stats }, 500);
  e.hp = 0;
  step(s, []);
  return s.events;
}

describe("mission roll", () => {
  it("rolls stage.missions distinct templates, deterministic per seed", () => {
    const a = createBattle(makeConfig());
    const b = createBattle(makeConfig());
    expect(a.missions).toHaveLength(2);
    expect(a.missions).toEqual(b.missions);
    expect(new Set(a.missions.map((x) => x.kind)).size).toBe(2);
    expect(a.missions.every((x) => x.progress === 0 && !x.done)).toBe(true);
  });

  it("never rolls more missions than there are templates", () => {
    const base = makeConfig();
    const s = createBattle(
      makeConfig({ stage: { ...base.stage, missions: 9 } }),
    );
    expect(s.missions).toHaveLength(testContent.missionTemplates.length);
  });
});

describe("mission progress", () => {
  it("kill 3: exactly one missionComplete after 3 enemy deaths", () => {
    const s = arena([m("kill", 3)]);
    const all: BattleEvent[] = [];
    for (let i = 0; i < 5; i++) all.push(...killOne(s));
    expect(completes(all)).toEqual([{ type: "missionComplete", index: 0 }]);
    expect(s.missions[0]?.done).toBe(true);
    expect(s.missions[0]?.progress).toBe(3);
  });

  it("player deaths do not count as kills", () => {
    const s = arena([m("kill", 1)]);
    const p = addCombatant(s, "player", testContent.units.militia as UnitDef, { ...bandit.stats }, 5);
    p.hp = 0;
    step(s, []);
    expect(s.missions[0]?.progress).toBe(0);
  });

  it("summon counts summoned soldiers", () => {
    const s = arena([m("summon", 2)]);
    s.energy.unit.value = s.energy.unit.max;
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    expect(s.missions[0]?.progress).toBe(1);
    expect(completes(s.events)).toHaveLength(0);
    s.energy.unit.value = s.energy.unit.max;
    step(s, [{ type: "summon", rosterIndex: 1 }]);
    expect(completes(s.events)).toHaveLength(1);
    s.cooldowns.units = [0, 0, 0];
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    expect(s.missions[0]?.progress).toBe(2); // capped, no second event
    expect(completes(s.events)).toHaveLength(0);
  });

  it("a failed summon does not count", () => {
    const s = arena([m("summon", 1)]);
    s.energy.unit.value = 0;
    step(s, [{ type: "summon", rosterIndex: 0 }]);
    expect(s.missions[0]?.progress).toBe(0);
  });

  it("cast counts used skills", () => {
    const s = arena([m("cast", 1)]);
    s.energy.skill.value = s.energy.skill.max;
    step(s, [{ type: "cast", slot: 0 }]);
    expect(s.missions[0]?.done).toBe(true);
    expect(completes(s.events)).toEqual([{ type: "missionComplete", index: 0 }]);
  });
});

describe("holdBase", () => {
  it("counts a round only while base hp percent >= target", () => {
    const s = arena([m("holdBase", 80)]);
    s.roundsTotal = 3;
    s.bases.player.hp = s.bases.player.maxHp * 0.8;
    recordRoundEnd(s);
    expect(s.missions[0]?.progress).toBe(1);
    s.bases.player.hp = s.bases.player.maxHp * 0.79;
    recordRoundEnd(s);
    expect(s.missions[0]?.progress).toBe(1);
  });

  it("completes after holding through every round, once", () => {
    const s = arena([m("holdBase", 80)]);
    s.roundsTotal = 2;
    s.events = [];
    recordRoundEnd(s);
    expect(s.missions[0]?.done).toBe(false);
    recordRoundEnd(s);
    expect(s.missions[0]?.done).toBe(true);
    expect(completes(s.events)).toHaveLength(1);
    recordRoundEnd(s);
    expect(completes(s.events)).toHaveLength(1);
  });

  it("is checked when a round's quota completes and when the battle is won", () => {
    const s = createBattle(makeConfig());
    s.units = [];
    s.hero.combatantId = null;
    s.hero.respawnMs = Infinity;
    s.missions = [m("holdBase", 80)];
    for (let i = 0; i < 20 * 60 && s.phase === "fighting"; i++) step(s, []);
    expect(s.phase).toBe("roundPause");
    expect(s.missions[0]?.progress).toBe(1);
    // pause does not count again
    for (let i = 0; i < Math.ceil(ROUND_PAUSE_MS / TICK_MS) - 5; i++) step(s, []);
    expect(s.missions[0]?.progress).toBe(1);
    // win in the final round
    s.round = s.roundsTotal;
    s.phase = "fighting";
    s.bases.enemy.hp = 0;
    step(s, []);
    expect(s.phase).toBe("won");
    expect(s.missions[0]?.progress).toBe(2);
    expect(s.missions[0]?.done).toBe(true);
  });
});