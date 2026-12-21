import { describe, expect, it, vi } from "vitest";
import { CARD_FALLBACK_GOLD } from "../../core/balance";
import { buildBattleConfig } from "../../core/battle/config";
import { heroStats } from "../../core/battle/hero";
import { createBattle } from "../../core/battle/state";
import { newProfile, stageReward, type Profile } from "../../core/profile";
import { testContent } from "../../core/testFixtures";
import type { ContentIndex, StageDef } from "../../core/types";
import { createLoop } from "./loop";
import { createSession, type BattleSession } from "./session";

const stage = testContent.stages[0] as StageDef;

function makeSession(over: { content?: ContentIndex; profile?: Profile } = {}) {
  const content = over.content ?? testContent;
  const save = vi.fn<(p: Profile) => void>();
  const session = createSession({
    content,
    stage,
    difficulty: "normal",
    heroId: "giong",
    profile: over.profile ?? newProfile(content),
    seed: 7,
    save,
  });
  return { session, save };
}

/** Rigs a one-summon mission and summons, so this tick completes it. */
function completeMission(session: BattleSession): void {
  const s = session.state;
  s.missions = [{ kind: "summon", target: 1, progress: 0, done: false }];
  s.energy.unit.value = s.energy.unit.max;
  const events = session.tick(100, [{ type: "summon", rosterIndex: 0 }]);
  expect(events.some((e) => e.type === "missionComplete")).toBe(true);
}

describe("BattleSession — card offer", () => {
  it("pauses on missionComplete and offers at most 3 distinct, valid cards", () => {
    const { session } = makeSession();
    completeMission(session);
    // a twin battle driven the same way without a session: same battle rng afterwards
    const twin = createBattle(buildBattleConfig(newProfile(testContent), testContent, stage, "normal", "giong", 7));
    twin.missions = [{ kind: "summon", target: 1, progress: 0, done: false }];
    twin.energy.unit.value = twin.energy.unit.max;
    createLoop(twin).tick(100, [{ type: "summon", rosterIndex: 0 }]);
    const rngBefore = twin.rng.state();
    expect(session.loop.paused).toBe(true);
    expect(session.offer).not.toBeNull();
    const offer = session.offer ?? [];
    expect(offer.length).toBeGreaterThan(0);
    expect(offer.length).toBeLessThanOrEqual(3);
    expect(new Set(offer).size).toBe(offer.length);
    for (const id of offer) expect(testContent.cards[id]).toBeDefined();
    // sonTinh is not owned, so his card is never offered
    expect(offer).not.toContain("mountainWard");
    // the offer uses the UI rng, never the battle's own
    expect(session.state.rng.state()).toBe(rngBefore);
    const at = session.state.nowMs;
    session.tick(500, []);
    expect(session.state.nowMs).toBe(at);
  });

  it("pick raises the card one level, matches a battle built at the new level, saves and resumes", () => {
    const content: ContentIndex = {
      ...testContent,
      cards: {
        heroDrill: {
          id: "heroDrill",
          maxLevel: 2,
          perLevel: { target: "hero", stat: "atk", pct: 0.1 },
          maxBonus: { target: "hero", stat: "hp", pct: 0.2 },
        },
      },
    };
    for (const from of [0, 1]) {
      const profile = newProfile(content);
      if (from > 0) profile.cards.heroDrill = from;
      const { session, save } = makeSession({ content, profile });
      completeMission(session);
      expect(session.offer).toEqual(["heroDrill"]);
      expect(session.pick("heroDrill")).toBe(true);

      expect(session.profile.cards.heroDrill).toBe(from + 1);
      expect(save).toHaveBeenCalledTimes(1);
      expect((save.mock.calls[0]?.[0] as Profile).cards.heroDrill).toBe(from + 1);
      expect(session.offer).toBeNull();
      expect(session.loop.paused).toBe(false);
      expect(session.cardsGained).toEqual(["heroDrill"]);

      const fresh = createBattle(buildBattleConfig(session.profile, content, stage, "normal", "giong", 7));
      const want = heroStats(fresh);
      const got = heroStats(session.state);
      for (const k of Object.keys(want) as (keyof typeof want)[]) expect(got[k]).toBeCloseTo(want[k], 9);
      const hero = session.state.units.find((u) => u.isHero);
      expect(hero?.maxHp).toBeCloseTo(want.hp, 9);

      const at = session.state.nowMs;
      session.tick(100, []);
      expect(session.state.nowMs).toBeGreaterThan(at);
    }
  });

  it("refuses a card that is not in the open offer", () => {
    const { session, save } = makeSession();
    expect(session.pick("drill")).toBe(false);
    completeMission(session);
    expect(session.pick("mountainWard")).toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(session.loop.paused).toBe(true);
  });

  it("pays CARD_FALLBACK_GOLD × stage index and resumes when nothing can be offered", () => {
    const profile = newProfile(testContent);
    profile.cards = { drill: 5, granary: 5, ironStable: 5 };
    const { session, save } = makeSession({ profile });
    completeMission(session);
    expect(session.offer).toBeNull();
    expect(session.loop.paused).toBe(false);
    expect(session.profile.gold).toBe(CARD_FALLBACK_GOLD * stage.index);
    expect(session.fallbackGold).toBe(CARD_FALLBACK_GOLD * stage.index);
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe("BattleSession — end of battle", () => {
  it("applies the stage result exactly once even when two `ended` events share a batch", () => {
    const { session, save } = makeSession();
    session.onEvents([
      { type: "ended", result: "won" },
      { type: "ended", result: "won" },
    ]);
    session.onEvents([{ type: "ended", result: "won" }]);
    const gold = stageReward(testContent, stage, "normal", true, 0);
    expect(session.profile.gold).toBe(gold);
    expect(session.outcome).toMatchObject({ result: "won", stageGold: gold, totalGold: gold });
    // a normal stage may now drop (ADR-0016): whatever dropped was granted exactly once
    expect(session.profile.gear).toHaveLength(session.outcome?.drop ? 1 : 0);
    expect(session.profile.stages[stage.id]).toBe("normal");
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("ends through the real loop, counts mid-battle gold cards, then stops advancing", () => {
    const { session, save } = makeSession();
    session.state.cfg.mods.push({ target: "economy", stat: "goldGain", pct: 0.5 });
    session.state.bases.enemy.hp = 0;
    const events = session.tick(100, []);
    expect(events.filter((e) => e.type === "ended")).toHaveLength(1);
    expect(session.outcome?.result).toBe("won");
    expect(session.outcome?.stageGold).toBe(stageReward(testContent, stage, "normal", true, 0.5));
    expect(save).toHaveBeenCalledTimes(1);
    const at = session.state.nowMs;
    expect(session.tick(1000, [{ type: "summon", rosterIndex: 0 }])).toEqual([]);
    expect(session.state.nowMs).toBe(at);
  });

  it("a loss pays loss gold and leaves the stage record alone", () => {
    const { session } = makeSession();
    session.onEvents([{ type: "ended", result: "lost" }]);
    expect(session.outcome?.stageGold).toBe(stageReward(testContent, stage, "normal", false, 0));
    expect(session.profile.stages[stage.id]).toBeUndefined();
  });

  it("a card offered in the battle's last tick can still be picked after it ended", () => {
    const { session, save } = makeSession();
    session.onEvents([
      { type: "missionComplete", index: 0 },
      { type: "ended", result: "lost" },
    ]);
    expect(session.outcome?.result).toBe("lost");
    const offer = session.offer ?? [];
    expect(offer.length).toBeGreaterThan(0);
    const id = offer[0] as string;
    expect(session.pick(id)).toBe(true);
    expect(session.profile.cards[id]).toBe(1);
    expect(session.profile.gold).toBe(stageReward(testContent, stage, "normal", false, 0));
    expect(save).toHaveBeenCalledTimes(2);
  });

  it("totalGold counts card fallback gold, also when it is paid after the end", () => {
    const profile = newProfile(testContent);
    profile.cards = { drill: 5, granary: 5, ironStable: 5 };
    const { session } = makeSession({ profile });
    session.onEvents([
      { type: "ended", result: "won" },
      { type: "missionComplete", index: 0 },
    ]);
    const stageGold = stageReward(testContent, stage, "normal", true, 0);
    expect(session.outcome?.stageGold).toBe(stageGold);
    expect(session.outcome?.totalGold).toBe(stageGold + CARD_FALLBACK_GOLD * stage.index);
    expect(session.profile.gold).toBe(session.outcome?.totalGold);
  });
});
