import { expect, test, type Page } from "@playwright/test";
import { openGame, press, SAVE_KEY, startFirstBattle, texts, tierSave, waitText } from "./helpers";

/** Holds a finger on (x, y) for `ms`, through CDP (Playwright's touchscreen only taps). */
async function longPress(page: Page, x: number, y: number, ms: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await page.waitForTimeout(ms);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("a short touch tap on a HUD skill button casts it (on release)", async ({ page }) => {
  await startFirstBattle(page, true);
  await page.evaluate(() => {
    const s = window.__duck!.state;
    s.energy.skill.value = s.energy.skill.max;
  });
  // the ★ skill is the rightmost control of the bottom bar
  const sig = await page.evaluate(() => {
    const zs = (window.__duckUi?.zones() ?? []).filter((z) => z.w < 200);
    const bottom = Math.max(...zs.map((z) => z.y));
    return zs.filter((z) => z.y > bottom - 40).sort((a, b) => b.x - a.x)[0]!;
  });
  const sigId = await page.evaluate(() => window.__duck!.state.cfg.skills.signature.id);
  await page.touchscreen.tap(sig.x, sig.y);
  await expect.poll(() => page.evaluate((id) => (window.__duck!.state.cooldowns.skills[id] ?? 0) > 0, sigId)).toBe(true);
});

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
