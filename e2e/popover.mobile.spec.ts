import { expect, test, type Page } from "@playwright/test";
import { openGame, press, SAVE_KEY, texts, tierSave, waitText } from "./helpers";

/** Holds a finger on (x, y) for `ms`, through CDP (Playwright's touchscreen only taps). */
async function longPress(page: Page, x: number, y: number, ms: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await page.waitForTimeout(ms);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("a long press in the forge shows the popover and does not pick the piece", async ({ page }) => {
  await page.addInitScript(([key, save]) => localStorage.setItem(key as string, JSON.stringify(save)), [SAVE_KEY, tierSave()]);
  await openGame(page);
  await press(page, "Vào game", true);
  await press(page, "Lò rèn", true);
  await expect.poll(() => page.evaluate(() => (window.__duckUi?.zones() ?? []).some((z) => z.texts.includes("Mưa tên")))).toBe(true);
  const z = (await page.evaluate(() => (window.__duckUi?.zones() ?? []).filter((q) => q.texts.includes("Mưa tên"))))[0]!;
  await longPress(page, z.x, z.y, 700);
  await waitText(page, "Mưa tên +7");
  // the release after a long press is swallowed: nothing went on the anvil
  await page.waitForTimeout(200);
  expect(await texts(page)).toContain("Chạm một món trong kho để rèn");
  // a tap elsewhere dismisses it
  const box = (await page.locator("canvas").boundingBox())!;
  await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.985);
  await expect.poll(async () => (await texts(page)).includes("Mưa tên +7")).toBe(false);
});
