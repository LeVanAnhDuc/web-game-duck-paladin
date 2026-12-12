import { expect, test, type Page } from "@playwright/test";
import { openGame, press, startFirstBattle, waitText } from "./helpers";

/** Every scenery object's pose (x, y, rotation, alpha, visible, tile scroll) in one scene. */
const poses = (page: Page, scene: string): Promise<number[]> =>
  page.evaluate((key) => window.__duckScenery?.[key]?.poses() ?? [], scene);

const count = (page: Page, scene: string): Promise<number> =>
  page.evaluate((key) => window.__duckScenery?.[key]?.objects() ?? 0, scene);

const reduced = (page: Page, scene: string): Promise<boolean | null> =>
  page.evaluate((key) => window.__duckScenery?.[key]?.reduced() ?? null, scene);

/** True when the scene's scenery holds the same pose over `ms` (the battle loop is paused so nothing else moves it). */
async function stillOver(page: Page, scene: string, ms: number): Promise<boolean> {
  const a = await poses(page, scene);
  await page.waitForTimeout(ms);
  const b = await poses(page, scene);
  return a.length > 0 && JSON.stringify(a) === JSON.stringify(b);
}

test.describe("animated scenery", () => {
  test("the battle scenery moves, within its object cap", async ({ page }) => {
    await startFirstBattle(page);
    await expect.poll(() => count(page, "Battle")).toBeGreaterThan(0);
    expect(await count(page, "Battle")).toBeLessThanOrEqual(64);
    expect(await reduced(page, "Battle")).toBe(false);
    await page.evaluate(() => window.__duck?.loop.pause("hidden"));
    expect(await stillOver(page, "Battle", 1200)).toBe(false);
  });

  test("the title backdrop moves", async ({ page }) => {
    await openGame(page);
    expect(await stillOver(page, "Launcher", 1200)).toBe(false);
  });

  test.describe("under prefers-reduced-motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("title and battle scenery stand still", async ({ page }) => {
      await openGame(page);
      expect(await reduced(page, "Launcher")).toBe(true);
      expect(await stillOver(page, "Launcher", 1200)).toBe(true);
      await startFirstBattle(page);
      await expect.poll(() => count(page, "Battle")).toBeGreaterThan(0);
      expect(await reduced(page, "Battle")).toBe(true);
      await page.evaluate(() => window.__duck?.loop.pause("hidden"));
      expect(await stillOver(page, "Battle", 1200)).toBe(true);
    });
  });

  test("turning reduced motion on in Settings stills the Hub sky at once", async ({ page }) => {
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Cài đặt");
    await waitText(page, "Giảm chuyển động");
    expect(await stillOver(page, "Hub", 1200)).toBe(false);
    await press(page, "Bật");
    await expect.poll(() => reduced(page, "Hub")).toBe(true);
    expect(await stillOver(page, "Hub", 1200)).toBe(true);
  });
});
