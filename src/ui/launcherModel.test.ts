import { describe, expect, it } from "vitest";
import { content } from "../content";
import { newProfile } from "../core/profile";
import {
  initialModel,
  launcherOptions,
  profileFor,
  selectDifficulty,
  selectHero,
  selectStage,
  setPreset,
  stepStage,
} from "./launcherModel";

describe("launcherModel", () => {
  const saved = newProfile(content);

  it("offers only owned heroes and 10 stages", () => {
    const o = launcherOptions(saved, content);
    expect(o.stageIndices).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(o.heroIds).toContain("giong");
    expect(o.heroIds).not.toContain("sontinh");
  });

  it("rejects selecting a hero that is not owned", () => {
    const m = initialModel(saved, content);
    expect(selectHero(m, saved, content, "sontinh")).toBe(m);
    expect(selectHero(m, saved, content, "nope")).toBe(m);
  });

  it("selects stages in range and clamps stepping", () => {
    let m = initialModel(saved, content);
    expect(selectStage(m, saved, content, 11)).toBe(m);
    m = stepStage(m, saved, content, -1);
    expect(m.stageIndex).toBe(1);
    m = selectStage(m, saved, content, 10);
    expect(stepStage(m, saved, content, 1).stageIndex).toBe(10);
  });

  it("changes difficulty", () => {
    const m = initialModel(saved, content);
    expect(selectDifficulty(m, "hard").difficulty).toBe("hard");
  });

  it("expected preset yields a stronger profile on stage 6", () => {
    let m = initialModel(saved, content);
    m = selectStage(m, saved, content, 6);
    m = setPreset(m, saved, content, "expected");
    expect(m.preset).toBe("expected");
    const p = profileFor(m, saved, content);
    expect(p.heroes[m.heroId]?.level).toBeGreaterThan(1);
    expect(profileFor({ ...m, preset: "save" }, saved, content)).toBe(saved);
  });
});
