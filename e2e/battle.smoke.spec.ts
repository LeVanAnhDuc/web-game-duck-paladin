import { expect, test } from "@playwright/test";
import {
  forceWin,
  hasZone,
  openGame,
  SAVE_KEY,
  playerUnits,
  press,
  pressFirst,
  savedProfile,
  startFirstBattle,
  unlockedStages,
  waitText,
  waitZone,
} from "./helpers";

test.describe("smoke: title to unlock", () => {
  test("full flow on a fresh save", async ({ page }) => {
    await openGame(page);
    await press(page, "Vào game");

    // fresh save: only stage 1 is open
    await waitZone(page, "1-1");
    expect(await unlockedStages(page)).toEqual(["1-1"]);

    await press(page, "1-1");
    await press(page, "Vào trận");
    await expect.poll(() => page.evaluate(() => window.__duck?.state !== undefined)).toBe(true);

    // key 1 summons the first unit
    const before = await playerUnits(page);
    // energy starts near zero, so keep pressing until the first unit is affordable
    await expect
      .poll(
        async () => {
          await page.keyboard.press("1");
          return playerUnits(page);
        },
        { timeout: 20_000, intervals: [500] },
      )
      .toBeGreaterThan(before);

    // Esc pauses; the resume button closes it, and Esc toggles it again
    await page.keyboard.press("Escape");
    await waitZone(page, "Tiếp tục");
    await press(page, "Tiếp tục");
    await expect.poll(() => hasZone(page, "Tiếp tục")).toBe(false);
    await page.keyboard.press("Escape");
    await waitZone(page, "Tiếp tục");
    await page.keyboard.press("Escape");
    await expect.poll(() => hasZone(page, "Tiếp tục")).toBe(false);

    // a win: result panel, then back to the hub with stage 2 open
    await forceWin(page);
    await press(page, "Về");
    await waitZone(page, "1-2");
    expect(await unlockedStages(page)).toEqual(["1-1", "1-2"]);
    expect(Object.keys((await savedProfile(page)).stages).length).toBe(1);

    // survives a reload
    await page.reload();
    await openGame(page);
    await press(page, "Vào game");
    await waitZone(page, "1-2");
    expect(await unlockedStages(page)).toEqual(["1-1", "1-2"]);
  });

  test("shop and barracks spend the gold of a win", async ({ page }) => {
    await startFirstBattle(page);
    await forceWin(page);
    await waitText(page, "Thắng!");
    await press(page, "Về");
    await waitZone(page, "1-2");

    const before = await savedProfile(page);
    expect(before.gold).toBeGreaterThan(0);
    // make sure both purchases are affordable whatever the stage pays
    await page.evaluate((key) => {
      const p = JSON.parse(localStorage.getItem(key) ?? "{}");
      p.gold = 5000;
      localStorage.setItem(key, JSON.stringify(p));
    }, SAVE_KEY);
    await page.reload();
    await openGame(page);
    await press(page, "Vào game");

    // shop: buy a unit
    await press(page, "Cửa hàng");
    await press(page, "Lính");
    const unitsBefore = Object.keys((await savedProfile(page)).units).length;
    await pressFirst(page, "Mua");
    await expect.poll(async () => Object.keys((await savedProfile(page)).units).length).toBe(unitsBefore + 1);
    const afterBuy = await savedProfile(page);
    expect(afterBuy.gold).toBeLessThan(5000);

    // barracks: level Dân binh
    await press(page, "Doanh trại");
    await press(page, "Dân binh");
    const level = (await savedProfile(page)).units["danbinh"]?.level ?? 1;
    await press(page, "Nâng cấp");
    await expect.poll(async () => (await savedProfile(page)).units["danbinh"]?.level).toBe(level + 1);
    expect((await savedProfile(page)).gold).toBeLessThan(afterBuy.gold);
  });
});
