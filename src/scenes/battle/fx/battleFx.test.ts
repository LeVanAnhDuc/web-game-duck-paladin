import { describe, expect, it } from "vitest";
import { content } from "../../../content";
import { baseHealLabel, isHeavy } from "./battleFx";

const stats = (size: number) => ({ hp: 1, atk: 1, atkIntervalMs: 1000, range: 30, speed: 40, size });

describe("isHeavy", () => {
  it("is true for the boss, the elephant, the war beast and anything size 1.6 or more", () => {
    expect(isHeavy({ unitId: "an_tuong", stats: stats(2.4) }, content)).toBe(true);
    expect(isHeavy({ unitId: "voi_chin_nga", stats: stats(1.8) }, content)).toBe(true);
    expect(isHeavy({ unitId: "an_thuchien", stats: stats(1) }, content)).toBe(true);
    expect(isHeavy({ unitId: "an_tinhnhue", stats: stats(1.6) }, content)).toBe(true);
  });

  it("is false for ordinary soldiers", () => {
    expect(isHeavy({ unitId: "danbinh", stats: stats(1) }, content)).toBe(false);
    expect(isHeavy({ unitId: "an_giao", stats: stats(1.2) }, content)).toBe(false);
  });
});

describe("baseHealLabel", () => {
  it("floats the whole hp that was restored, signed", () => {
    expect(baseHealLabel(200)).toBe("+200");
    expect(baseHealLabel(49.6)).toBe("+50");
  });
});
