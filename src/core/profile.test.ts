import { describe, expect, it } from "vitest";
import { LEVEL } from "./balance";
import { createRng } from "./rng";
import {
  applyStageResult,
  buyGear,
  buyHero,
  chooseCard,
  equip,
  isEquipped,
  levelHero,
  levelUnit,
  newProfile,
  rosterFor,
  stageReward,
  unlockUnit,
  type Profile,
} from "./profile";
import { bossStage, testContent as c } from "./testFixtures";
import { levelPrice } from "./stats";

const rich = (gold = 100000): Profile => ({ ...newProfile(c), gold });

function ok(r: { ok: boolean } & Record<string, unknown>): Profile {
  if (!r.ok) throw new Error(`expected ok, got ${String(r.reason)}`);
  return r.profile as Profile;
}

describe("newProfile", () => {
  it("grants gift heroes, their star units and starter units", () => {
    const p = newProfile(c);
    expect(p.gold).toBe(0);
    expect(p.heroes).toEqual({ giong: { level: 1 } });
    expect(p.units.ironHorse).toEqual({ level: 1 });
    expect(p.units.militia).toEqual({ level: 1 });
    expect(p.units.spearman).toBeUndefined();
    expect(p.loadouts.giong).toEqual({ items: [null, null], skills: [null, null, null] });
  });
});

describe("heroes", () => {
  it("fails with insufficientGold and leaves the profile untouched", () => {
    const p = { ...newProfile(c), gold: 10 };
    const copy = structuredClone(p);
    const r = buyHero(p, c, "sonTinh");
    expect(r).toEqual({ ok: false, reason: "insufficientGold" });
    expect(p).toEqual(copy);
  });

  it("rejects buying twice and unknown heroes", () => {
    const p = ok(buyHero(rich(), c, "sonTinh"));
    expect(buyHero(p, c, "sonTinh")).toEqual({ ok: false, reason: "alreadyOwned" });
    expect(buyHero(p, c, "nobody")).toEqual({ ok: false, reason: "invalid" });
  });

  it("buying a hero also grants its star unit at level 1 and an empty loadout", () => {
    const start = rich();
    const copy = structuredClone(start);
    const p = ok(buyHero(start, c, "sonTinh"));
    expect(start).toEqual(copy);
    expect(p.gold).toBe(100000 - 500);
    expect(p.heroes.sonTinh).toEqual({ level: 1 });
    expect(p.units.waterArcher).toEqual({ level: 1 });
    expect(p.loadouts.sonTinh).toEqual({ items: [null, null], skills: [null, null, null] });
  });

  it("levels a unit or a hero from 20 to 21 and refuses past 30 (FR-56)", () => {
    expect(LEVEL.max).toBe(30);
    const mid: Profile = { ...rich(), units: { militia: { level: 20 } }, heroes: { giong: { level: 20 } } };
    expect(ok(levelUnit(mid, c, "militia")).units.militia?.level).toBe(21);
    expect(ok(levelHero(mid, c, "giong")).heroes.giong?.level).toBe(21);
    const top: Profile = { ...rich(), units: { militia: { level: 30 } }, heroes: { giong: { level: 30 } } };
    expect(levelUnit(top, c, "militia")).toEqual({ ok: false, reason: "maxLevel" });
    expect(levelHero(top, c, "giong")).toEqual({ ok: false, reason: "maxLevel" });
  });

  it("levels a hero for levelPrice and stops at the max level", () => {
    const p = ok(levelHero(rich(1000), c, "giong"));
    expect(p.heroes.giong?.level).toBe(2);
    expect(p.gold).toBe(1000 - levelPrice(100, 1));
    const capped = { ...rich(), heroes: { giong: { level: LEVEL.max } } };
    expect(levelHero(capped, c, "giong")).toEqual({ ok: false, reason: "maxLevel" });
    expect(levelHero(rich(), c, "sonTinh")).toEqual({ ok: false, reason: "notOwned" });
    expect(levelHero(newProfile(c), c, "giong")).toEqual({ ok: false, reason: "insufficientGold" });
  });
});

describe("units", () => {
  it("unlocks a common unit, once, for its unlockPrice", () => {
    const p = ok(unlockUnit(rich(1000), c, "spearman"));
    expect(p.units.spearman).toEqual({ level: 1 });
    expect(p.gold).toBe(700);
    expect(unlockUnit(p, c, "spearman")).toEqual({ ok: false, reason: "alreadyOwned" });
    expect(unlockUnit(newProfile(c), c, "spearman")).toEqual({ ok: false, reason: "insufficientGold" });
  });

  it("refuses star units, enemies and unknown ids", () => {
    expect(unlockUnit(rich(), c, "waterArcher")).toEqual({ ok: false, reason: "invalid" });
    expect(unlockUnit(rich(), c, "bandit")).toEqual({ ok: false, reason: "invalid" });
    expect(unlockUnit(rich(), c, "ghost")).toEqual({ ok: false, reason: "invalid" });
  });

  it("levels units, including star units, and caps at the max level", () => {
    const p = ok(levelUnit(rich(1000), c, "ironHorse"));
    expect(p.units.ironHorse?.level).toBe(2);
    expect(p.gold).toBe(1000 - levelPrice(80, 1));
    const capped: Profile = { ...rich(), units: { militia: { level: LEVEL.max } } };
    expect(levelUnit(capped, c, "militia")).toEqual({ ok: false, reason: "maxLevel" });
    expect(levelUnit(rich(), c, "spearman")).toEqual({ ok: false, reason: "notOwned" });
  });
});

describe("gear", () => {
  it("prices by plus and issues uids from nextUid", () => {
    const p1 = ok(buyGear(rich(1000), c, "item", "bronzeHelm", 2));
    expect(p1.gold).toBe(1000 - 300);
    expect(p1.gear).toEqual([{ uid: "g1", kind: "item", defId: "bronzeHelm", plus: 2 }]);
    const p2 = ok(buyGear(p1, c, "skill", "fireRain"));
    expect(p2.gear[1]).toEqual({ uid: "g2", kind: "skill", defId: "fireRain", plus: 0 });
    expect(p2.nextUid).toBe(p1.nextUid + 1);
  });

  it("rejects poverty and unknown defs", () => {
    expect(buyGear(newProfile(c), c, "item", "bronzeHelm")).toEqual({ ok: false, reason: "insufficientGold" });
    expect(buyGear(rich(), c, "item", "nope")).toEqual({ ok: false, reason: "invalid" });
    expect(buyGear(rich(), c, "skill", "ironWhip")).toEqual({ ok: false, reason: "invalid" });
  });

  it("moves an item to another hero, removing it from the first", () => {
    let p = ok(buyHero(rich(), c, "sonTinh"));
    p = ok(buyGear(p, c, "item", "bronzeHelm"));
    const uid = p.gear[0]!.uid;
    p = ok(equip(p, "giong", { kind: "item", index: 0 }, uid));
    expect(isEquipped(p, uid)).toBe(true);
    p = ok(equip(p, "sonTinh", { kind: "item", index: 1 }, uid));
    expect(p.loadouts.giong?.items).toEqual([null, null]);
    expect(p.loadouts.sonTinh?.items).toEqual([null, uid]);
    p = ok(equip(p, "sonTinh", { kind: "item", index: 1 }, null));
    expect(isEquipped(p, uid)).toBe(false);
  });

  it("validates equip arguments", () => {
    const p = ok(buyGear(rich(), c, "item", "bronzeHelm"));
    const uid = p.gear[0]!.uid;
    expect(equip(p, "giong", { kind: "skill", index: 0 }, uid)).toEqual({ ok: false, reason: "invalid" });
    expect(equip(p, "giong", { kind: "item", index: 2 }, uid)).toEqual({ ok: false, reason: "invalid" });
    expect(equip(p, "giong", { kind: "item", index: 0 }, "g99")).toEqual({ ok: false, reason: "invalid" });
    expect(equip(p, "sonTinh", { kind: "item", index: 0 }, uid)).toEqual({ ok: false, reason: "notOwned" });
  });

  it("rejects a second copy of the same skill in another slot of the hero (cooldowns are per skill)", () => {
    let p = ok(buyGear(rich(), c, "skill", "fireRain"));
    p = ok(buyGear(p, c, "skill", "fireRain", 3));
    const [a, b] = p.gear.map((g) => g.uid) as [string, string];
    p = ok(equip(p, "giong", { kind: "skill", index: 0 }, a));
    expect(equip(p, "giong", { kind: "skill", index: 1 }, b)).toEqual({ ok: false, reason: "invalid" });
    // swapping the copy into the slot that holds the same skill is fine
    const swapped = ok(equip(p, "giong", { kind: "skill", index: 0 }, b));
    expect(swapped.loadouts.giong?.skills).toEqual([b, null, null]);
    // moving the same instance to another slot is fine
    const moved = ok(equip(p, "giong", { kind: "skill", index: 2 }, a));
    expect(moved.loadouts.giong?.skills).toEqual([null, null, a]);
  });
});

describe("stage rewards", () => {
  const stage = c.stages[0]!;

  it("pays 25% on a loss at normal and scales by difficulty and goldGain", () => {
    expect(stageReward(c, stage, "normal", false, 0)).toBe(25);
    expect(stageReward(c, stage, "normal", true, 0)).toBe(100);
    expect(stageReward(c, stage, "hard", true, 0)).toBe(150);
    expect(stageReward(c, stage, "easy", true, 0.1)).toBe(88);
  });

  it("keeps the best difficulty beaten", () => {
    const rng = createRng(1);
    let p = applyStageResult(newProfile(c), c, stage, "hard", true, rng, 0).profile;
    p = applyStageResult(p, c, stage, "easy", true, rng, 0).profile;
    expect(p.stages[stage.id]).toBe("hard");
    expect(p.gold).toBe(150 + 80);
  });

  it("does not record a loss and never mutates the input", () => {
    const p = newProfile(c);
    const copy = structuredClone(p);
    const r = applyStageResult(p, c, stage, "normal", false, createRng(1), 0);
    expect(p).toEqual(copy);
    expect(r.profile.stages[stage.id]).toBeUndefined();
    expect(r.gold).toBe(25);
    expect(r.drop).toBeNull();
  });

  it("always drops from a won boss stage, within the plus range", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const r = applyStageResult(newProfile(c), c, bossStage, "normal", true, createRng(seed), 0);
      expect(r.drop).not.toBeNull();
      const entry = bossStage.drops!.find((d) => d.defId === r.drop!.defId)!;
      expect(r.drop!.kind).toBe(entry.kind);
      expect(r.drop!.plus).toBeGreaterThanOrEqual(entry.plus[0]);
      expect(r.drop!.plus).toBeLessThanOrEqual(entry.plus[1]);
      expect(r.profile.gear).toEqual([r.drop]);
      expect(r.profile.nextUid).toBe(newProfile(c).nextUid + 1);
    }
  });

  it("gives no drop on a lost boss fight", () => {
    const r = applyStageResult(newProfile(c), c, bossStage, "normal", false, createRng(1), 0);
    expect(r.drop).toBeNull();
    expect(r.profile.gear).toEqual([]);
  });
});

describe("cards", () => {
  it("levels a card up to its max", () => {
    let p = newProfile(c);
    for (let i = 0; i < 5; i++) p = ok(chooseCard(p, c, "drill"));
    expect(p.cards.drill).toBe(5);
    expect(chooseCard(p, c, "drill")).toEqual({ ok: false, reason: "maxLevel" });
    expect(chooseCard(p, c, "nope")).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("rosterFor", () => {
  it("lists unlocked common units plus the hero's star units, cheapest first", () => {
    let p = newProfile(c);
    expect(rosterFor(p, c, "giong").map((e) => e.def.id)).toEqual(["militia", "ironHorse"]);
    p = ok(unlockUnit({ ...p, gold: 1000 }, c, "spearman"));
    p = ok(buyHero({ ...p, gold: 1000 }, c, "sonTinh"));
    expect(rosterFor(p, c, "giong").map((e) => e.def.id)).toEqual(["militia", "spearman", "ironHorse"]);
    expect(rosterFor(p, c, "sonTinh").map((e) => e.def.id)).toEqual(["militia", "spearman", "waterArcher"]);
    expect(rosterFor(p, c, "giong")[0]).toEqual({ def: c.units.militia, level: 1 });
  });

  it("breaks equal costs by unit id, whatever order the profile stores units in", () => {
    const militia = c.units.militia!;
    const content = { ...c, units: { ...c.units, aaRecruit: { ...militia, id: "aaRecruit" } } };
    const p = newProfile(content);
    const forward = { ...p, units: { militia: { level: 1 }, aaRecruit: { level: 1 } } };
    const backward = { ...p, units: { aaRecruit: { level: 1 }, militia: { level: 1 } } };
    for (const q of [forward, backward]) {
      expect(rosterFor(q, content, "giong").map((e) => e.def.id)).toEqual(["aaRecruit", "militia"]);
    }
  });
});
