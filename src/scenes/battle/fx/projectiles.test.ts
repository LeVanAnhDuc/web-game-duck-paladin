import { describe, expect, it } from "vitest";
import { FLIGHT_MAX_MS, FLIGHT_MIN_MS, arcApex, arcPoint, flightMs, projectileKind } from "./projectiles";

describe("flightMs", () => {
  it("is a fixed share of the attack interval, clamped", () => {
    expect(flightMs(1000)).toBe(200);
    expect(flightMs(100)).toBe(FLIGHT_MIN_MS);
    expect(flightMs(5000)).toBe(FLIGHT_MAX_MS);
  });

  it("is always shorter than the interval it belongs to", () => {
    for (const ms of [600, 800, 1000, 1200, 2000]) expect(flightMs(ms)).toBeLessThan(ms);
  });
});

describe("arcApex", () => {
  it("grows with distance and is capped", () => {
    expect(arcApex(160)).toBeGreaterThan(arcApex(40));
    expect(arcApex(5000)).toBe(arcApex(10000));
    expect(arcApex(-160)).toBe(arcApex(160));
  });
});

describe("arcPoint", () => {
  const out = { x: 0, y: 0, angle: 0 };

  it("starts at the source and ends at the target", () => {
    arcPoint(10, 200, 170, 220, 40, 0, out);
    expect(out.x).toBeCloseTo(10);
    expect(out.y).toBeCloseTo(200);
    arcPoint(10, 200, 170, 220, 40, 1, out);
    expect(out.x).toBeCloseTo(170);
    expect(out.y).toBeCloseTo(220);
  });

  it("rises by the apex above the straight line at the middle", () => {
    arcPoint(0, 100, 100, 100, 30, 0.5, out);
    expect(out.x).toBeCloseTo(50);
    expect(out.y).toBeCloseTo(70); // y grows downwards on screen
    expect(out.angle).toBeCloseTo(0); // level at the top of the arc
  });

  it("points up on the way out and down on the way in, both directions", () => {
    arcPoint(0, 100, 100, 100, 30, 0.1, out);
    expect(out.angle).toBeLessThan(0);
    arcPoint(0, 100, 100, 100, 30, 0.9, out);
    expect(out.angle).toBeGreaterThan(0);
    arcPoint(100, 100, 0, 100, 30, 0.9, out);
    // flying left and falling: pointing down-left
    expect(Math.cos(out.angle)).toBeLessThan(0);
    expect(Math.sin(out.angle)).toBeGreaterThan(0);
  });

  it("clamps t outside 0..1 and writes into the given object", () => {
    const same = arcPoint(0, 0, 10, 0, 5, 2, out);
    expect(same).toBe(out);
    expect(out.x).toBeCloseTo(10);
  });
});

describe("projectileKind", () => {
  it("archers of either side fire arrows, the sorcerer a smoke orb, the rest none", () => {
    expect(projectileKind("cungthu", "archer")).toBe("arrow");
    expect(projectileKind("an_cung", "archer")).toBe("arrow");
    expect(projectileKind("cung_later_chapter", "archer")).toBe("arrow");
    expect(projectileKind("an_phuthuy", "support")).toBe("orb");
    expect(projectileKind("giong", "infantry")).toBeNull();
    expect(projectileKind("ngua_sat", "cavalry")).toBeNull();
  });
});
