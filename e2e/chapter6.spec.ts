import { expect, test, type Page } from "@playwright/test";
import { openGame, press, SAVE_KEY, texts, waitText, waitZone } from "./helpers";

/** A v3 save with `chapters` fully won (every stage on normal), as a player who stopped there would have. */
const savedThrough = (chapters: number) => ({
  version: 3,
  gold: 5000,
  heroes: { giong: { level: 30 }, haibatrung: { level: 30 } },
  units: { danbinh: { level: 12 }, ngua_sat: { level: 12 }, doi_tre: { level: 12 } },
  loadouts: { giong: { items: [null, null], skills: [null, null, null] } },
  cards: {},
  stages: Object.fromEntries(
    Array.from({ length: chapters }, (_, c) => c + 1).flatMap((c) =>
      Array.from({ length: 10 }, (_, i) => [`c${c}s${i + 1}`, "normal"]),
    ),
  ),
  settings: { volume: 1, reducedMotion: "on" },
  gear: [],
  nextUid: 1,
});

async function seed(page: Page, save: unknown): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem("seeded")) {
        localStorage.setItem(key as string, value as string);
        sessionStorage.setItem("seeded", "1");
      }
    },
    [SAVE_KEY, JSON.stringify(save)],
  );
}

async function startBattle(page: Page): Promise<{ stage?: string; hero?: string; terrain?: string }> {
  await press(page, "Vào trận");
  await expect.poll(() => page.evaluate(() => window.__duck?.state !== undefined)).toBe(true);
  return page.evaluate(() => ({
    stage: window.__duck?.state.cfg.stage.id,
    hero: window.__duck?.state.cfg.hero.def.id,
    terrain: window.__duck?.state.cfg.stage.terrain,
  }));
}

test.describe("chapter 6", () => {
  test("a save that cleared chapter 5 opens chapter 6, gets Ly Thuong Kiet and starts 6-1 on the citadel", async ({ page }) => {
    await seed(page, savedThrough(5));
    await openGame(page);
    await press(page, "Vào game");

    await waitText(page, "Chương 6 · Lý Thường Kiệt");
    await waitZone(page, "6-1");
    await press(page, "6-1");
    await press(page, "Trang bị");
    // the hero card truncates the long name to "Lý Thường…" on a narrow card
    await waitText(page, "Lý Thường…");
    await press(page, "Lý Thường…");
    expect(await startBattle(page)).toEqual({ stage: "c6s1", hero: "lythuongkiet", terrain: "citadel" });
  });

  test("Le Hoan is on sale once chapter 6 is open", async ({ page }) => {
    await seed(page, savedThrough(5));
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Cửa hàng");
    await press(page, "Anh hùng");
    // the ninth hero sits below the fold of the list: wheel it into view
    await page.mouse.move(640, 400);
    await page.mouse.wheel(0, 2000);
    await waitText(page, "Lê Hoàn");
    expect(await texts(page)).not.toContain("Mở ở chương 6");
  });
});
