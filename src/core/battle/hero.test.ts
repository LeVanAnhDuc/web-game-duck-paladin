import { describe, expect, it } from "vitest";
import { RESPAWN_MS, TERRAIN_BUFF_PCT, TICK_MS } from "../balance";
import { makeConfig, testContent } from "../testFixtures";
import type { HeroDef, UnitDef } from "../types";
import { advance, step } from "./step";
import { addCombatant, barrierX, createBattle, type BattleEvent, type BattleState } from "./state";

const bandit = testContent.units.bandit as UnitDef;
const sonTinh = testContent.heroes.sonTinh as HeroDef;
/** createBattle with the enemy AI off, so only the units a test adds exist. */
function mk(cfg: ReturnType<typeof makeConfig>): BattleState {
  const s = createBattle(cfg);
  s.ai.enabled = false;
  return s;
}
const ticks = (ms: number): number => Math.ceil(ms / TICK_MS);

function run(s: BattleState, n: number, cmds: Parameters<typeof step>[1] = []): BattleEvent[] {
  const all: BattleEvent[] = [];
  for (let i = 0; i < n; i++) {
    step(s, i === 0 ? cmds : []);
    all.push(...s.events);
  }
  return all;
}

const heroUnit = (s: BattleState) => s.units.find((u) => u.isHero);

/** Kills the hero with an overwhelming enemy hit-point sink: simply zero its hp. */
function killHero(s: BattleState): BattleEvent[] {
  const h = heroUnit(s);
  if (h) h.hp = 0;
  return run(s, 1);
}

describe("hero", () => {
  it("is created at x = 0 as an isHero combatant with resolved stats", () => {
    const s = mk(makeConfig());
    const h = heroUnit(s);
    expect(h).toBeDefined();
    expect(h?.x).toBe(0);
    expect(s.hero.combatantId).toBe(h?.id);
    expect(h?.stats.hp).toBeCloseTo(500 * (1 + TERRAIN_BUFF_PCT)); // giong on village
  });

  it("moving right for 1 s advances x by speed", () => {
    const s = mk(makeConfig());
    const speed = heroUnit(s)!.stats.speed;
    run(s, ticks(1000), [{ type: "move", dir: 1 }]);
    expect(s.hero.x).toBeCloseTo(speed, 5);
    expect(heroUnit(s)!.x).toBeCloseTo(speed, 5);
  });

  it("does not walk without a move command", () => {
    const s = mk(makeConfig());
    run(s, ticks(1000));
    expect(s.hero.x).toBe(0);
  });

  it("stops at 0 going left and at the barrier going right", () => {
    const s = mk(makeConfig());
    run(s, ticks(500), [{ type: "move", dir: -1 }]);
    expect(s.hero.x).toBe(0);
    run(s, ticks(30_000), [{ type: "move", dir: 1 }]);
    expect(s.hero.x).toBe(barrierX(s));
  });

  it("may pass the barrier position once the barrier is down, up to length", () => {
    const s = mk(makeConfig());
    s.barrierUp = false;
    run(s, ticks(30_000), [{ type: "move", dir: 1 }]);
    expect(s.hero.x).toBe(s.bases.enemy.x);
  });

  it("only the last move command of a step counts", () => {
    const s = mk(makeConfig());
    run(s, 1, [
      { type: "move", dir: 1 },
      { type: "move", dir: -1 },
      { type: "move", dir: 0 },
    ]);
    expect(s.hero.moveDir).toBe(0);
    run(s, 1, [
      { type: "move", dir: -1 },
      { type: "move", dir: 1 },
    ]);
    expect(s.hero.moveDir).toBe(1);
  });

  it("coalesces held-direction moves queued by a zero-step advance", () => {
    const s = mk(makeConfig());
    advance(s, 1, [{ type: "move", dir: -1 }]);
    advance(s, 1, [{ type: "move", dir: 1 }]);
    advance(s, TICK_MS, []);
    expect(s.hero.moveDir).toBe(1);
  });

  it("auto-attacks a foe in range without walking", () => {
    const s = mk(makeConfig());
    const foe = addCombatant(s, "enemy", bandit, { ...bandit.stats, hp: 1000 }, 20);
    run(s, 1);
    expect(foe.hp).toBeCloseTo(1000 - heroUnit(s)!.stats.atk);
    expect(s.hero.x).toBe(0);
  });

  it("dies with heroDied, respawns at x = 0 with full hp after RESPAWN_MS", () => {
    const s = mk(makeConfig());
    run(s, ticks(500), [{ type: "move", dir: 1 }]);
    expect(s.hero.x).toBeGreaterThan(0);
    run(s, 1, [{ type: "move", dir: 0 }]);
    const events = killHero(s);
    expect(events.filter((e) => e.type === "heroDied")).toHaveLength(1);
    expect(events.some((e) => e.type === "died")).toBe(false);
    expect(s.hero.combatantId).toBeNull();
    expect(heroUnit(s)).toBeUndefined();

    const before = run(s, ticks(RESPAWN_MS) - 2);
    expect(before.some((e) => e.type === "heroRespawned")).toBe(false);
    const after = run(s, 3);
    expect(after.filter((e) => e.type === "heroRespawned")).toHaveLength(1);
    const h = heroUnit(s)!;
    expect(h.x).toBe(0);
    expect(h.hp).toBe(h.maxHp);
    expect(s.hero.combatantId).toBe(h.id);
  });

  it("shortens respawn with a respawnMs modifier and floors at 0", () => {
    const fast = mk(
      makeConfig({ mods: [{ target: "hero", stat: "respawnMs", pct: -0.5 }] }),
    );
    killHero(fast);
    const ev = run(fast, ticks(RESPAWN_MS / 2) + 1);
    expect(ev.some((e) => e.type === "heroRespawned")).toBe(true);

    const instant = mk(
      makeConfig({ mods: [{ target: "hero", stat: "respawnMs", pct: -2 }] }),
    );
    killHero(instant);
    expect(run(instant, 1).some((e) => e.type === "heroRespawned")).toBe(true);
  });

  it("hero death does not end the battle", () => {
    const s = mk(makeConfig());
    killHero(s);
    run(s, 10);
    expect(s.phase).toBe("fighting");
  });

  it("terrain buff raises atk by 15% only on the matching terrain", () => {
    const on = heroUnit(mk(makeConfig()))!;
    const off = heroUnit(
      mk(makeConfig({ hero: { def: sonTinh, level: 1 } })),
    )!;
    expect(on.stats.atk).toBeCloseTo(30 * (1 + TERRAIN_BUFF_PCT));
    expect(off.stats.atk).toBeCloseTo(25);
  });

  it("applies level and hero-matched modifiers to hero stats", () => {
    const s = mk(
      makeConfig({
        hero: { def: testContent.heroes.giong as HeroDef, level: 1 },
        mods: [{ target: "hero", stat: "hp", pct: 0.1 }],
      }),
    );
    expect(heroUnit(s)!.stats.hp).toBeCloseTo(500 * (1 + TERRAIN_BUFF_PCT + 0.1));
  });
});
