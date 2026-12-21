import { describe, expect, it } from "vitest";
import { createBattle, enemyStats, addCombatant, type BattleState, type Command } from "../core/battle/state";
import { makeConfig, testContent } from "../core/testFixtures";
import type { HeroDef, SkillDef, UnitDef } from "../core/types";
import { BOT, botCommands } from "./bot";

const militia = testContent.units.militia as UnitDef;
const bandit = testContent.units.bandit as UnitDef;
const giong = testContent.heroes.giong as HeroDef;

const danbinh: UnitDef = { ...militia, id: "danbinh", cost: 10 };
const star30: UnitDef = { ...militia, id: "star30", cost: 30, heroId: "giong" };
const star45: UnitDef = { ...militia, id: "star45", cost: 45, heroId: "giong" };
const star45b: UnitDef = { ...militia, id: "star45b", cost: 45, heroId: "giong" };

/** A battle with no units on the field (hero removed) and the given unit energy. */
function battle(uniqueUnitIds: string[], roster: UnitDef[], energy: number): BattleState {
  const s = createBattle(
    makeConfig({
      hero: { def: { ...giong, uniqueUnitIds }, level: 1 },
      roster: roster.map((def) => ({ def, level: 1 })),
    }),
  );
  s.units = [];
  s.hero.combatantId = null;
  s.energy.unit.value = energy;
  s.energy.skill.value = 0;
  return s;
}

const summons = (s: BattleState, saveForStar = true): number[] =>
  botCommands(s, { saveForStar }).flatMap((c) => (c.type === "summon" ? [c.rosterIndex] : []));

describe("bot summoning", () => {
  const roster = [danbinh, star30, star45];
  const stars = ["star30", "star45"];

  it("saves for the dearest ★ unit", () => {
    expect(summons(battle(stars, roster, 20))).toEqual([]);
  });

  it("summons the ★ unit once affordable", () => {
    expect(summons(battle(stars, roster, 45))).toEqual([2]);
  });

  it("spends as before with a foe near the gate", () => {
    const s = battle(stars, roster, 20);
    addCombatant(s, "enemy", bandit, enemyStats(bandit, 1), s.bases.player.x + BOT.dangerRange - 1);
    expect(summons(s)).toEqual([0]);
  });

  it("saves while the only foe stands beyond the danger range", () => {
    const s = battle(stars, roster, 20);
    addCombatant(s, "enemy", bandit, enemyStats(bandit, 1), s.bases.player.x + BOT.dangerRange + 1);
    expect(summons(s)).toEqual([]);
  });

  it("spends as before while the ★ unit cools down", () => {
    const s = battle(stars, roster, 35);
    s.cooldowns.units[2] = 1000;
    expect(summons(s)).toEqual([1]);
  });

  it("breaks a cost tie by uniqueUnitIds order", () => {
    // roster order puts star45 first; uniqueUnitIds puts star45b first
    const s = battle(["star45b", "star45"], [danbinh, star45, star45b], 45);
    expect(summons(s)).toEqual([2]);
    const blocked = battle(["star45b", "star45"], [danbinh, star45, star45b], 45);
    blocked.cooldowns.units[2] = 1000;
    // the chosen ★ unit cools down, so the bot spends as before (dearest affordable)
    expect(summons(blocked)).toEqual([1]);
  });

  it("without saveForStar the old rule applies even when a ★ unit is affordable later", () => {
    expect(summons(battle(stars, roster, 20), false)).toEqual([0]);
    expect(summons(battle(stars, roster, 35), false)).toEqual([1]);
  });

  it("spends as before when the hero has no ★ unit in the roster", () => {
    expect(summons(battle(stars, [danbinh, militia], 20))).toEqual([1]);
  });
});

describe("bot casting", () => {
  const lamSon = (offset?: number): SkillDef => ({
    id: "lamSon",
    cost: 10,
    cooldownMs: 5000,
    effect: { kind: "summon", unitId: "militia", count: 3, lifeMs: 10000, spacing: 30, ...(offset === undefined ? {} : { offset }) },
    plusPct: 0.1,
    price: 0,
    signature: false,
  });

  /** Hero at 100, three monsters clustered at 400 (out of the default radius around the hero). */
  function casting(def: SkillDef): Command[] {
    const base = makeConfig();
    const s = createBattle(makeConfig({ skills: { signature: base.skills.signature, slots: [{ def, plus: 0 }, null, null] } }));
    s.units = [];
    s.hero.combatantId = null;
    s.hero.x = 100;
    s.energy.unit.value = 0;
    s.energy.skill.value = def.cost; // the signature (cost 40) stays unaffordable
    for (const x of [380, 400, 420]) addCombatant(s, "enemy", bandit, enemyStats(bandit, 1), x);
    return botCommands(s).filter((c) => c.type === "cast");
  }

  it("counts targets around heroX + offset for an offset summon", () => {
    expect(casting(lamSon(300))).toEqual([{ type: "cast", slot: 0 }]);
    expect(casting(lamSon())).toEqual([]);
  });
});
