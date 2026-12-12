import { describe, expect, it } from "vitest";
import { addEnergy, createPool, tickPool, trySpend } from "./energy";

describe("energy pools", () => {
  it("regenerates regenPerSec * seconds (10/s over 500 ms gives +5)", () => {
    const p = createPool(100, 10, 0);
    tickPool(p, 500);
    expect(p.value).toBe(5);
  });

  it("never exceeds max while regenerating", () => {
    const p = createPool(100, 10, 98);
    tickPool(p, 5000);
    expect(p.value).toBe(100);
  });

  it("trySpend fails without changing value when short", () => {
    const p = createPool(100, 0, 20);
    expect(trySpend(p, 30)).toBe(false);
    expect(p.value).toBe(20);
  });

  it("trySpend succeeds and drains to exactly 0 when enough", () => {
    const p = createPool(100, 0, 30);
    expect(trySpend(p, 30)).toBe(true);
    expect(p.value).toBe(0);
  });

  it("addEnergy clamps to max", () => {
    const p = createPool(100, 0, 90);
    addEnergy(p, 50);
    expect(p.value).toBe(100);
  });

  it("createPool defaults start to 0 and clamps start to max", () => {
    expect(createPool(100, 5).value).toBe(0);
    expect(createPool(100, 5, 250).value).toBe(100);
  });
});
