import { expect, test } from "@playwright/test";
import { openGame, playerUnits, press, waitZone } from "./helpers";

test("phone landscape: title, hub, battle, tap a unit cell", async ({ page }) => {
  await openGame(page);
  await press(page, "Vào game", true);
  await waitZone(page, "1-1");
  await press(page, "1-1", true);
  await press(page, "Vào trận", true);
  await expect.poll(() => page.evaluate(() => window.__duck?.state !== undefined)).toBe(true);

  const before = await playerUnits(page);
  // the unit cells are the control panel's zones: tap the leftmost one
  await expect
    .poll(async () => (await page.evaluate(() => window.__duckUi?.zones() ?? [])).length)
    .toBeGreaterThan(3);
  const cell = await page.evaluate(() => {
    // a unit cell shows just its energy cost; the full-width panel blocker lists many numbers
    const zs = (window.__duckUi?.zones() ?? []).filter((z) => z.texts.length === 1 && /^\d+$/.test(z.texts[0] ?? "") && z.y > 300 && z.w < 80);
    zs.sort((a, b) => a.x - b.x);
    return zs[0];
  });
  expect(cell).toBeDefined();
  // energy starts near zero: keep tapping until the first unit is affordable
  await expect
    .poll(
      async () => {
        await page.touchscreen.tap(cell!.x, cell!.y);
        return playerUnits(page);
      },
      { timeout: 20_000, intervals: [500] },
    )
    .toBeGreaterThan(before);
});
