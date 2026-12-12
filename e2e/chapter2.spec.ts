import { expect, test } from "@playwright/test";
import { openGame, press, SAVE_KEY, waitText, waitZone } from "./helpers";

/** A v2 save with every chapter 1 stage won, written before chapter 2 existed (no Hai Ba Trung). */
const chapter1Cleared = {
  version: 2,
  gold: 5000,
  heroes: { giong: { level: 9 } },
  units: { danbinh: { level: 5 }, ngua_sat: { level: 5 }, doi_tre: { level: 5 } },
  loadouts: { giong: { items: [null, null], skills: [null, null, null] } },
  cards: {},
  stages: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`c1s${i + 1}`, "normal"])),
  settings: { volume: 1, reducedMotion: "on" },
  gear: [],
  nextUid: 1,
};

test.describe("chapter 2", () => {
  test("a save that cleared chapter 1 opens chapter 2, gets Hai Ba Trung and starts 2-1", async ({ page }) => {
    await page.addInitScript(
      ([key, value]) => {
        if (!sessionStorage.getItem("seeded")) {
          localStorage.setItem(key as string, value as string);
          sessionStorage.setItem("seeded", "1");
        }
      },
      [SAVE_KEY, JSON.stringify(chapter1Cleared)],
    );
    await openGame(page);
    await press(page, "Vào game");

    // the map lands on the newly opened chapter, its first stage open and the next one locked
    await waitText(page, "Chương 2 · Hai Bà Trưng");
    await waitZone(page, "2-1");
    const stageZones = (await page.evaluate(() => window.__duckUi?.zones() ?? []))
      .flatMap((z) => z.texts.filter((s) => /^\d-\d+$/.test(s)));
    expect(stageZones).toEqual(["2-1"]);

    // the chapter 1 tab still reaches the old stages
    await press(page, "Chương 1");
    await waitZone(page, "1-10");
    await press(page, "Chương 2");
    await waitZone(page, "2-1");

    // prep: Hai Ba Trung can be picked, and the battle starts on stage 2-1
    await press(page, "2-1");
    // prep opens on the enemy roster (FR-46); heroes are on the loadout step
    await waitText(page, "Lính kích Hán");
    await press(page, "Trang bị");
    await waitText(page, "Hai Bà Trưng");
    await press(page, "Hai Bà Trưng");
    await press(page, "Vào trận");
    await expect.poll(() => page.evaluate(() => window.__duck?.state !== undefined)).toBe(true);
    const battle = await page.evaluate(() => ({
      stage: window.__duck?.state.cfg.stage.id,
      hero: window.__duck?.state.cfg.hero.def.id,
      level: window.__duck?.state.cfg.hero.level,
    }));
    // the gift joined (save repair on load) at the level of the strongest hero owned
    expect(battle).toEqual({ stage: "c2s1", hero: "haibatrung", level: 9 });
  });
});
