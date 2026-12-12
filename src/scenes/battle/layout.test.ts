import { describe, expect, it } from "vitest";
import { content } from "../../content";
import type { Combatant } from "../../core/battle/state";
import {
  GROUND_Y,
  diffUnits,
  engagedNow,
  farTiles,
  fitScale,
  laneOffset,
  snapshotUnits,
  strikeTarget,
  unitFit,
} from "./layout";

function unit(over: Partial<Combatant>): Combatant {
  return {
    id: 1,
    side: "player",
    unitId: "danbinh",
    x: 0,
    hp: 100,
    maxHp: 100,
    stats: { hp: 100, atk: 10, atkIntervalMs: 1000, range: 30, speed: 50, size: 1 },
    unitClass: "infantry",
    atkTimerMs: 0,
    chargeReady: false,
    shield: 0,
    shieldMs: 0,
    hasteMs: 0,
    hastePct: 0,
    stationary: false,
    ...over,
  };
}

describe("ground line", () => {
  it("sits 8 px above the 173 px control panel", () => {
    expect(GROUND_Y).toBe(720 - 173 - 8);
  });
});

describe("unitFit", () => {
  const fit = (id: string, over: Partial<Combatant> = {}) => {
    const def = content.units[id];
    const stats = { ...(def?.stats ?? content.heroes[id]!.stats), ...over.stats };
    return unitFit(unit({ unitId: id, side: def?.side ?? "player", unitClass: def?.unitClass ?? "infantry", ...over, stats }), content);
  };

  it("fits foot soldiers by height around 120 px", () => {
    const f = fit("danbinh");
    expect(f.by).toBe("height");
    expect(f.px).toBeGreaterThanOrEqual(110);
    expect(f.px).toBeLessThanOrEqual(130);
  });

  it("makes heroes taller than soldiers and bosses taller than heroes", () => {
    const hero = fit("giong", { isHero: true });
    const boss = fit("an_tuong");
    expect(hero.by).toBe("height");
    expect(hero.px).toBeCloseTo(150, -1);
    expect(boss.px).toBeGreaterThan(hero.px);
    expect(boss.px).toBeCloseTo(190, -1);
  });

  it("fits mounts and beasts by width", () => {
    expect(fit("ngua_sat").by).toBe("width");
    expect(fit("an_chienxa").by).toBe("width");
    expect(fit("voi_chin_nga").px).toBeGreaterThan(fit("ngua_sat").px);
    expect(fit("ngua_sat").px).toBeCloseTo(170, -1);
  });

  it("grows enemies with the stage size multiplier", () => {
    const base = fit("an_giao");
    const grown = fit("an_giao", { stats: { ...content.units.an_giao!.stats, size: 1.2 } });
    expect(grown.px).toBeCloseTo(base.px * 1.2, 5);
  });

  it("does not grow player units with their size stat beyond the class look", () => {
    expect(fit("danbinh", { stats: { ...content.units.danbinh!.stats, size: 3 } }).px).toBe(fit("danbinh").px);
  });
});

describe("fitScale", () => {
  it("scales the trimmed frame to the requested height or width", () => {
    expect(fitScale({ by: "height", px: 120 }, 200, 240)).toBeCloseTo(0.5);
    expect(fitScale({ by: "width", px: 170 }, 340, 100)).toBeCloseTo(0.5);
  });

  it("never returns zero or infinity for an empty frame", () => {
    expect(fitScale({ by: "height", px: 120 }, 0, 0)).toBe(1);
  });
});

describe("diffUnits", () => {
  it("reports an attack when the attack timer was reset upwards", () => {
    const prev = snapshotUnits([unit({ id: 3, atkTimerMs: 16 })]);
    const d = diffUnits(prev, [unit({ id: 3, atkTimerMs: 984 })]);
    expect(d.get(3)).toMatchObject({ attacked: true, hurt: false, isNew: false });
  });

  it("does not report an attack while the timer only counts down", () => {
    const prev = snapshotUnits([unit({ id: 3, atkTimerMs: 500 })]);
    expect(diffUnits(prev, [unit({ id: 3, atkTimerMs: 484 })]).get(3)?.attacked).toBe(false);
  });

  it("reports a hit when hp drops and reports the walk distance", () => {
    const prev = snapshotUnits([unit({ id: 4, hp: 100, x: 10 })]);
    expect(diffUnits(prev, [unit({ id: 4, hp: 90, x: 13 })]).get(4)).toMatchObject({ hurt: true, dx: 3 });
  });

  it("marks units it has not seen before as new", () => {
    expect(diffUnits(new Map(), [unit({ id: 9 })]).get(9)).toMatchObject({ isNew: true, attacked: false, hurt: false, dx: 0 });
  });
});

describe("laneOffset", () => {
  it("is a small stable offset per id", () => {
    for (let id = 1; id < 50; id++) {
      expect(Math.abs(laneOffset(id))).toBeLessThanOrEqual(8);
      expect(laneOffset(id)).toBe(laneOffset(id));
    }
    expect(new Set([1, 2, 3, 4].map(laneOffset)).size).toBeGreaterThan(1);
  });
});

describe("farTiles", () => {
  it("covers the whole visible span of a parallax layer, alternating flips", () => {
    const tiles = farTiles({ tileW: 1000, viewW: 1280, worldW: 3000, factor: 0.3 });
    const left = tiles[0]!.x;
    const right = tiles[tiles.length - 1]!.x + 1000;
    expect(left).toBeLessThanOrEqual(0);
    // the camera scrolls at most worldW - viewW; the layer then shows 0.3 of that offset
    expect(right).toBeGreaterThanOrEqual(1280 + 0.3 * (3000 - 1280));
    tiles.forEach((t, i) => expect(t.flip).toBe(i % 2 === 1));
  });

  it("covers the world when the layer scrolls with it", () => {
    const tiles = farTiles({ tileW: 1000, viewW: 1280, worldW: 3000, factor: 1 });
    expect(tiles[tiles.length - 1]!.x + 1000).toBeGreaterThanOrEqual(3000);
  });

  it("can tile without flipping (seamless art)", () => {
    const tiles = farTiles({ tileW: 1000, viewW: 1280, worldW: 3000, factor: 0.3, mirror: false });
    expect(tiles.every((t) => !t.flip)).toBe(true);
  });
});

describe("engagedNow", () => {
  const bases = { player: { x: 0 }, enemy: { x: 1000 } };
  it("is true with a living foe ahead within range, false for one behind or out of range", () => {
    const me = unit({ id: 1, x: 500 });
    const ahead = unit({ id: 2, side: "enemy", x: 525 });
    expect(engagedNow(me, { units: [me, ahead], bases, barrierUp: true })).toBe(true);
    const behind = unit({ id: 3, side: "enemy", x: 480 });
    const far = unit({ id: 4, side: "enemy", x: 560 });
    const dead = unit({ id: 5, side: "enemy", x: 510, hp: 0 });
    expect(engagedNow(me, { units: [me, behind, far, dead], bases, barrierUp: true })).toBe(false);
  });
  it("counts the foe base, the enemy one only once the barrier is down; healers never", () => {
    const me = unit({ x: 980 });
    expect(engagedNow(me, { units: [me], bases, barrierUp: true })).toBe(false);
    expect(engagedNow(me, { units: [me], bases, barrierUp: false })).toBe(true);
    const foe = unit({ side: "enemy", x: 20 });
    expect(engagedNow(foe, { units: [foe], bases, barrierUp: true })).toBe(true);
    const healer = unit({ x: 500, ability: { kind: "heal", amount: 5, radius: 100 } });
    const ahead = unit({ id: 2, side: "enemy", x: 510 });
    expect(engagedNow(healer, { units: [healer, ahead], bases, barrierUp: true })).toBe(false);
  });
});

describe("strikeTarget", () => {
  const bases = { player: { x: 0 }, enemy: { x: 1000 } };
  const archer = (over: Partial<Combatant> = {}): Combatant =>
    unit({ id: 1, x: 500, unitClass: "archer", stats: { hp: 60, atk: 25, atkIntervalMs: 1000, range: 160, speed: 45, size: 1 }, ...over });

  it("picks the nearest living foe ahead within range, as core does", () => {
    const me = archer();
    const near = unit({ id: 2, side: "enemy", x: 600 });
    const nearer = unit({ id: 3, side: "enemy", x: 560 });
    const behind = unit({ id: 4, side: "enemy", x: 490 });
    const friend = unit({ id: 5, x: 520 });
    expect(strikeTarget(me, { units: [me, near, nearer, behind, friend], bases, barrierUp: true }, [])).toBe(nearer);
  });

  it("also considers foes that died this frame (the shot that killed them)", () => {
    const me = archer();
    const live = unit({ id: 2, side: "enemy", x: 640 });
    const killed = unit({ id: 3, side: "enemy", x: 580, hp: -4 });
    expect(strikeTarget(me, { units: [me, live], bases, barrierUp: true }, [killed])).toBe(killed);
    // the dead of the other side or out of range are ignored
    const ownDead = unit({ id: 6, x: 560, hp: 0 });
    expect(strikeTarget(me, { units: [me, live], bases, barrierUp: true }, [ownDead])).toBe(live);
  });

  it("falls back to the foe base in range, then to nothing", () => {
    const me = archer({ x: 900 });
    expect(strikeTarget(me, { units: [me], bases, barrierUp: false }, [])).toBe("base");
    expect(strikeTarget(me, { units: [me], bases, barrierUp: true }, [])).toBeNull();
    const foe = archer({ side: "enemy", x: 100 });
    expect(strikeTarget(foe, { units: [foe], bases, barrierUp: true }, [])).toBe("base");
  });
});
