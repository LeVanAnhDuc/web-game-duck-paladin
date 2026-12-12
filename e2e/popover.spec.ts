import { expect, test, type Page } from "@playwright/test";
import { openGame, press, SAVE_KEY, texts, tierSave, waitText } from "./helpers";

async function zoneWith(page: Page, label: string): Promise<{ x: number; y: number; w: number; h: number }> {
  await expect.poll(() => page.evaluate((l) => (window.__duckUi?.zones() ?? []).some((z) => z.texts.includes(l)), label)).toBe(true);
  const hits = await page.evaluate((l) => (window.__duckUi?.zones() ?? []).filter((z) => z.texts.includes(l)), label);
  return hits.sort((a, b) => a.w * a.h - b.w * b.h)[0]!;
}

test.describe("popover and barracks filter", () => {
  test("hovering a skill in the shop shows its numbers, moving away hides them", async ({ page }) => {
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Cửa hàng");
    await press(page, "Kỹ năng");
    const z = await zoneWith(page, "Mưa tên");
    await page.mouse.move(z.x, z.y);
    await waitText(page, "35 năng lượng · hồi chiêu 8 giây");
    expect(await texts(page)).toContain("+1: Gây 74 sát thương vùng");
    await page.mouse.move(5, 700);
    await expect.poll(async () => (await texts(page)).includes("35 năng lượng · hồi chiêu 8 giây")).toBe(false);
  });

  test("hovering forged gear in the forge shows the current +N; hover alone never selects it", async ({ page }) => {
    await page.addInitScript(([key, save]) => localStorage.setItem(key as string, JSON.stringify(save)), [SAVE_KEY, tierSave()]);
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Lò rèn");
    const z = await zoneWith(page, "Mưa tên");
    await page.mouse.move(z.x, z.y);
    await waitText(page, "Mưa tên +7");
    expect(await texts(page)).toContain("Chạm một món trong kho để rèn");
  });

  test("the barracks filter switches between all, heroes and units", async ({ page }) => {
    await page.addInitScript(([key, save]) => localStorage.setItem(key as string, JSON.stringify(save)), [SAVE_KEY, tierSave()]);
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Doanh trại");
    await waitText(page, "Sơn Tinh");
    await waitText(page, "Giáo binh");

    await press(page, "Lính");
    await expect.poll(async () => (await texts(page)).includes("Sơn Tinh")).toBe(false);
    expect(await texts(page)).toContain("Giáo binh");

    await press(page, "Anh hùng");
    await expect.poll(async () => (await texts(page)).includes("Giáo binh")).toBe(false);
    expect(await texts(page)).toContain("Sơn Tinh");

    // the choice is kept across tabs while the Hub is open
    await press(page, "Cửa hàng");
    await press(page, "Doanh trại");
    await waitText(page, "Sơn Tinh");
    expect(await texts(page)).not.toContain("Giáo binh");

    await press(page, "Tất cả");
    await waitText(page, "Giáo binh");
  });
});
