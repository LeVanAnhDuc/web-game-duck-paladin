import { expect, test, type Page } from "@playwright/test";
import { hasZone, openGame, press, SAVE_KEY, texts, tierSave } from "./helpers";

/** A finger drag through CDP (Playwright's touchscreen only taps). */
async function drag(page: Page, x: number, y: number, dy: number, steps = 10): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * i) / steps }] });
    await page.waitForTimeout(30);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** Every chapter 1 player unit, so the phone's barracks grid overflows. */
const manyUnits = (): Record<string, unknown> => ({
  ...tierSave(),
  units: Object.fromEntries(
    ["danbinh", "giaobinh", "cungthu", "khienmay", "thaylang", "trongdong", "ngua_sat", "doi_tre", "voi_chin_nga", "son_binh"].map((id, i) => [id, { level: 1 + i * 2 }]),
  ),
});

test("a drag scrolls the barracks grid on a phone; the drag picks nothing, a tap then does (FR-43)", async ({ page }) => {
  await page.addInitScript(([key, save]) => localStorage.setItem(key as string, JSON.stringify(save)), [SAVE_KEY, manyUnits()]);
  await openGame(page);
  await press(page, "Vào game", true);
  await press(page, "Doanh trại", true);
  await expect.poll(() => hasZone(page, "Dân binh")).toBe(true);
  // the detail panel shows the first entry
  expect(await texts(page)).toContain("Thánh Gióng");
  const yOf = async (label: string): Promise<number | null> =>
    (await page.evaluate((l) => (window.__duckUi?.zones() ?? []).find((q) => q.texts.includes(l))?.y ?? null, label));
  const lastBefore = await yOf("Sơn binh");

  const z = (await page.evaluate(() => (window.__duckUi?.zones() ?? []).find((q) => q.texts.includes("Dân binh"))))!;
  await drag(page, z.x, z.y, -260);
  // the last row moved up into view
  await expect
    .poll(async () => {
      const y = await yOf("Sơn binh");
      return y !== null && (lastBefore === null || y < lastBefore - 20);
    }, { timeout: 4000 })
    .toBe(true);
  // the drag started on Dân binh but selected nothing: Thánh Gióng is still in the detail panel
  await page.waitForTimeout(300);
  expect((await texts(page)).filter((s) => s === "Dân binh").length).toBeLessThanOrEqual(1);
  expect(await texts(page)).toContain("Thánh Gióng");

  await press(page, "Sơn binh", true);
  await expect.poll(async () => (await texts(page)).filter((s) => s === "Sơn binh").length).toBe(2);
});
