import { describe, expect, it } from "vitest";
import { newProfile } from "./profile";
import { defaultSettings, MOTION_PREFS, resetProfile, resolveReducedMotion, setReducedMotion } from "./settings";
import { testContent as c } from "./testFixtures";

describe("settings", () => {
  it("defaults to following the device for motion, full volume kept for later audio", () => {
    expect(defaultSettings()).toEqual({ volume: 1, reducedMotion: "auto" });
    expect(newProfile(c).settings).toEqual(defaultSettings());
  });

  it("newProfile's hard-coded settings stay equal to defaultSettings() (profile.ts cannot import it)", () => {
    expect(newProfile(c).settings).toStrictEqual(defaultSettings());
  });

  it("lists the three motion choices in display order", () => {
    expect(MOTION_PREFS).toEqual(["auto", "on", "off"]);
  });

  it.each([
    ["auto", false, false],
    ["auto", true, true],
    ["on", false, true],
    ["on", true, true],
    ["off", false, false],
    ["off", true, false],
  ] as const)("resolves %s with the device reduce=%s to %s", (pref, device, want) => {
    expect(resolveReducedMotion(pref, device)).toBe(want);
  });

  it("sets the motion choice without touching the rest of the profile or the input", () => {
    const p = newProfile(c);
    p.gold = 42;
    const copy = structuredClone(p);
    const next = setReducedMotion(p, "on");
    expect(next.settings.reducedMotion).toBe("on");
    expect({ ...next, settings: p.settings }).toEqual(copy);
    expect(p).toEqual(copy);
  });

  it("reset gives a fresh profile: gifts back, progress gone", () => {
    const fresh = resetProfile(c);
    expect(fresh).toEqual(newProfile(c));
    expect(fresh.heroes).toHaveProperty("giong");
    expect(fresh.gold).toBe(0);
  });
});
