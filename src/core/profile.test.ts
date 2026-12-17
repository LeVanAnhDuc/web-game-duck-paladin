import { describe, expect, it } from "vitest";
import { content } from "../content";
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
import type { StageDef } from "./types";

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

  const stub = (...values: number[]) => {
    let i = 0;
    return {
      next: () => values[i++] ?? 0,
      int: (min: number, max: number) => min + Math.floor((values[i++] ?? 0) * (max - min + 1)),
    } as unknown as ReturnType<typeof createRng>;
  };
  const c1s3 = content.stages.find((s) => s.id === "c1s3")!;
  const c2s10 = content.stages.find((s) => s.id === "c2s10")!;
  const win = (st: StageDef, rng: ReturnType<typeof createRng>, d: "easy" | "normal" | "hard" = "normal") =>
    applyStageResult(newProfile(content), content, st, d, true, rng, 0).drop;

  it("a normal stage drops when the chance roll is under the difficulty's chance", () => {
    expect(win(c1s3, stub(0.19, 0, 0))).not.toBeNull();
    expect(win(c1s3, stub(0.21, 0, 0))).toBeNull();
    expect(win(c1s3, stub(0.09, 0, 0), "easy")).not.toBeNull();
    expect(win(c1s3, stub(0.11, 0, 0), "easy")).toBeNull();
    expect(win(c1s3, stub(0.29, 0, 0), "hard")).not.toBeNull();
  });

  it("a normal stage draws chance, then entry, then plus (rng order)", () => {
    // 0.1 < 0.2 passes; entry roll 0 picks the first piece; plus roll 0.99 is the top of [0,1]
    const d = win(c1s3, stub(0.1, 0, 0.99))!;
    expect(d.defId).toBe("hoi_mau");
    expect(d.plus).toBe(1);
  });

  it("a boss win always drops, with plus in the chapter's boss range, and skips the chance roll", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const d = win(c2s10, createRng(seed))!;
      expect(d).not.toBeNull();
      expect(d.plus).toBeGreaterThanOrEqual(2);
      expect(d.plus).toBeLessThanOrEqual(3);
    }
    // first draw is the entry pick (0 -> first piece), second the plus (0 -> 2)
    const d = win(c2s10, stub(0, 0))!;
    expect(d.defId).toBe("hoi_mau");
    expect(d.plus).toBe(2);
  });

  it("a fixture boss win drops a piece and records it in gear", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const r = applyStageResult(newProfile(c), c, bossStage, "normal", true, createRng(seed), 0);
      expect(r.drop).not.toBeNull();
      expect(r.profile.gear).toEqual([r.drop]);
      expect(r.profile.nextUid).toBe(newProfile(c).nextUid + 1);
    }
  });

  it("replaying chapter 1 only rolls chapter 1 gear, at chapter 1 plus", () => {
    const old = new Set(content.chapters![0]!.dropIds);
    for (let seed = 1; seed <= 200; seed++) {
      const d = win(c1s3, createRng(seed), "hard");
      if (d) {
        expect(old.has(d.defId)).toBe(true);
        expect(d.plus).toBeLessThanOrEqual(1);
      }
    }
  });

  it("never drops on a loss, boss or not", () => {
    for (const st of [c1s3, c2s10]) {
      const r = applyStageResult(newProfile(content), content, st, "normal", false, stub(0, 0, 0), 0);
      expect(r.drop).toBeNull();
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
