import { describe, expect, it } from "vitest";
import { createBattle } from "../../core/battle/state";
import { makeConfig } from "../../core/testFixtures";
import { createLoop } from "./loop";

const fresh = () => createBattle(makeConfig());

describe("createLoop", () => {
  it("advances the battle on tick and returns that advance's events", () => {
    const s = fresh();
    const loop = createLoop(s);
    const events = loop.tick(100, []);
    expect(s.nowMs).toBeGreaterThan(0);
    expect(events).toBe(s.events);
    expect(events.some((e) => e.type === "roundStarted")).toBe(true);
  });

  it("does not advance while hidden (tab switch / screen lock)", () => {
    const s = fresh();
    const loop = createLoop(s);
    loop.tick(50, []);
    s.energy.unit.value = s.energy.unit.max; // a summon would land if the tick ran
    const before = s.nowMs;
    loop.pause("hidden");
    expect(loop.paused).toBe(true);
    expect(loop.tick(5000, [{ type: "summon", rosterIndex: 0 }])).toEqual([]);
    expect(s.nowMs).toBe(before);
    expect(s.units.filter((u) => u.side === "player" && !u.isHero)).toHaveLength(0);
  });

  it("holds the battle until the hud reason is resumed", () => {
    const s = fresh();
    const loop = createLoop(s);
    loop.pause("hud");
    expect(loop.tick(500, [])).toEqual([]);
    expect(s.nowMs).toBe(0);
    loop.resume("hud");
    loop.tick(100, []);
    expect(s.nowMs).toBeGreaterThan(0);
  });

  it("resumes advancing after resume, without catching up on the hidden time", () => {
    const s = fresh();
    const loop = createLoop(s);
    loop.pause("hidden");
    loop.tick(60_000, []);
    loop.resume("hidden");
    expect(loop.paused).toBe(false);
    loop.tick(100, []);
    expect(s.nowMs).toBeGreaterThan(0);
    expect(s.nowMs).toBeLessThanOrEqual(100 + 1e-6);
  });

  it("stays paused until every overlapping reason is resumed", () => {
    const s = fresh();
    const loop = createLoop(s);
    loop.pause("hidden");
    loop.pause("menu");
    loop.pause("hidden"); // a repeated reason counts once
    loop.resume("hidden");
    expect(loop.paused).toBe(true);
    loop.tick(100, []);
    expect(s.nowMs).toBe(0);
    loop.resume("menu");
    expect(loop.paused).toBe(false);
    loop.tick(100, []);
    expect(s.nowMs).toBeGreaterThan(0);
  });

  it("resuming a reason that was never paused is harmless", () => {
    const loop = createLoop(fresh());
    loop.resume("card");
    expect(loop.paused).toBe(false);
  });

  it("pauses itself for the card offer when an advance completes a mission", () => {
    const s = fresh();
    const loop = createLoop(s);
    s.missions = [{ kind: "summon", target: 1, progress: 0, done: false }];
    s.energy.unit.value = s.energy.unit.max;
    const events = loop.tick(100, [{ type: "summon", rosterIndex: 0 }]);
    expect(events.some((e) => e.type === "missionComplete")).toBe(true);
    expect(loop.paused).toBe(true);
    const at = s.nowMs;
    loop.tick(100, []);
    expect(s.nowMs).toBe(at);
    loop.resume("card");
    loop.tick(100, []);
    expect(s.nowMs).toBeGreaterThan(at);
  });
});
