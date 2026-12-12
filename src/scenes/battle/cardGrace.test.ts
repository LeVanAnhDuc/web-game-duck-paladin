import { describe, expect, it } from "vitest";
import { CARD_GRACE_MS, canPickNow } from "./cardGrace";

describe("canPickNow", () => {
  it("refuses picks inside the grace period", () => {
    expect(canPickNow(1000, 1000, 450)).toBe(false);
    expect(canPickNow(1000, 1449, 450)).toBe(false);
  });

  it("allows picks once the grace period has passed", () => {
    expect(canPickNow(1000, 1450, 450)).toBe(true);
    expect(canPickNow(1000, 5000, 450)).toBe(true);
  });

  it("defaults to the shared grace constant", () => {
    expect(CARD_GRACE_MS).toBeGreaterThanOrEqual(400);
    expect(canPickNow(0, CARD_GRACE_MS - 1)).toBe(false);
    expect(canPickNow(0, CARD_GRACE_MS)).toBe(true);
  });
});
