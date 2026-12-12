import { describe, expect, it } from "vitest";
import { buildBattleConfig, goldGainPct } from "./config";
import { cardModifiers } from "../cards";
import { newProfile, type Profile } from "../profile";
import { testContent as c } from "../testFixtures";
import type { StageDef } from "../types";

const stage = c.stages[0] as StageDef;

/** A profile with giong at level 4, one owned skill (+2) and one item (+3) equipped. */
function geared(): Profile {
  const p = newProfile(c);
  (p.heroes.giong as { level: number }).level = 4;
  p.units.spearman = { level: 3 };
  p.gear.push(
    { uid: "g1", kind: "skill", defId: "fireRain", plus: 2 },
    { uid: "g2", kind: "item", defId: "bronzeHelm", plus: 3 },
  );
  p.nextUid = 3;
  p.loadouts.giong = { items: [null, "g2"], skills: [null, "g1", null] };
  p.cards = { drill: 2 };
  return p;
}

describe("buildBattleConfig", () => {
  it("copies stage, difficulty, seed and the hero at its profile level", () => {
    const cfg = buildBattleConfig(geared(), c, stage, "hard", "giong", 7);
    expect(cfg.content).toBe(c);
    expect(cfg.stage).toBe(stage);
    expect(cfg.difficulty).toBe("hard");
    expect(cfg.seed).toBe(7);
    expect(cfg.hero.def).toBe(c.heroes.giong);
    expect(cfg.hero.level).toBe(4);
  });

  it("builds the roster from rosterFor (owned commons + this hero's stars, cheapest first)", () => {
    const cfg = buildBattleConfig(geared(), c, stage, "normal", "giong", 1);
    expect(cfg.roster.map((r) => [r.def.id, r.level])).toEqual([
      ["militia", 1],
      ["spearman", 3],
      ["ironHorse", 1],
    ]);
  });

  it("resolves the signature skill and the loadout skill slots (empty -> null)", () => {
    const cfg = buildBattleConfig(geared(), c, stage, "normal", "giong", 1);
    expect(cfg.skills.signature).toBe(c.skills.ironWhip);
    expect(cfg.skills.slots).toEqual([null, { def: c.skills.fireRain, plus: 2 }, null]);
  });

  it("adds card modifiers and specials plus equipped item mods scaled by plus", () => {
    const p = geared();
    const cfg = buildBattleConfig(p, c, stage, "normal", "giong", 1);
    const cards = cardModifiers(c, p.cards);
    const helm = c.items.bronzeHelm!;
    const scaled = { ...helm.mods[0]!, pct: helm.mods[0]!.pct * (1 + 3 * helm.plusPct) };
    expect(cfg.mods).toHaveLength(cards.mods.length + 1);
    expect(cfg.mods).toEqual(expect.arrayContaining([...cards.mods]));
    const helmMod = cfg.mods.find((m) => m.target === "hero" && m.stat === "hp");
    expect(helmMod?.pct).toBeCloseTo(scaled.pct, 10);
    expect(cfg.specials).toEqual(cards.specials);
  });

  it("passes card specials through when a card is maxed", () => {
    const p = geared();
    p.cards = { granary: 5 };
    const cfg = buildBattleConfig(p, c, stage, "normal", "giong", 1);
    expect(cfg.specials).toEqual([{ kind: "killEnergy", amount: 2 }]);
  });

  it("works for a fresh profile: no gear, no cards", () => {
    const cfg = buildBattleConfig(newProfile(c), c, stage, "easy", "giong", 1);
    expect(cfg.hero.level).toBe(1);
    expect(cfg.skills.slots).toEqual([null, null, null]);
    expect(cfg.mods).toEqual([]);
    expect(cfg.specials).toEqual([]);
  });

  it("throws for a hero the profile does not own", () => {
    expect(() => buildBattleConfig(newProfile(c), c, stage, "normal", "sonTinh", 1)).toThrow();
  });
});

describe("goldGainPct", () => {
  it("sums goldGain pct on the economy target only", () => {
    expect(
      goldGainPct([
        { target: "economy", stat: "goldGain", pct: 0.05 },
        { target: "economy", stat: "goldGain", pct: 0.1 },
        { target: "hero", stat: "goldGain", pct: 0.5 },
        { target: "economy", stat: "unitEnergyRegen", pct: 0.3 },
      ]),
    ).toBeCloseTo(0.15, 10);
    expect(goldGainPct([])).toBe(0);
  });
});
