import { expect, test, type Page } from "@playwright/test";
import { openGame, press, SAVE_KEY, texts, tierSave, waitText } from "./helpers";

async function zoneWith(page: Page, label: string): Promise<{ x: number; y: number; w: number; h: number }> {
  await expect.poll(() => page.evaluate((l) => (window.__duckUi?.zones() ?? []).some((z) => z.texts.includes(l)), label)).toBe(true);
  const hits = await page.evaluate((l) => (window.__duckUi?.zones() ?? []).filter((z) => z.texts.includes(l)), label);
  return hits.sort((a, b) => a.w * a.h - b.w * b.h)[0]!;
}

test.describe("unit roles, level skills and enemy levels", () => {
  test("prep opens on the stage's enemy roster, with levels that follow the difficulty (FR-46)", async ({ page }) => {
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "1-1");
    await waitText(page, "Quân địch · cấp 3 ở độ khó Thường");
    await waitText(page, "Giặc Ân giáo");
    await waitText(page, "Tinh nhuệ Ân");
    expect(await texts(page)).toContain("Cấp 3");
    expect(await texts(page)).toContain("Cận chiến · tầm 30");

    await press(page, "Khó");
    await waitText(page, "Quân địch · cấp 5 ở độ khó Khó");
    expect(await texts(page)).toContain("Cấp 5");

    // hovering a monster shows its card: level, role and the skill it gets at level 8
    const z = await zoneWith(page, "Giặc Ân cung");
    await page.mouse.move(z.x, z.y);
    await waitText(page, "Giặc Ân cung · cấp 5");
    expect(await texts(page)).toContain("Mở ở cấp 8");

    // the loadout is one tab away, and "Vào trận" is on both steps
    await press(page, "Trang bị");
    await waitText(page, "Kỹ năng đang có");
    await press(page, "Quân địch");
    await waitText(page, "Giặc Ân giáo");
  });

  test("a unit's popover shows its level skill and where it unlocks or grows (FR-47)", async ({ page }) => {
    await page.addInitScript(([key, save]) => localStorage.setItem(key as string, JSON.stringify(save)), [SAVE_KEY, tierSave()]);
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Doanh trại");
    await press(page, "Lính");

    // giáo binh level 12: unlocked, stronger at 15
    const spear = await zoneWith(page, "Giáo binh");
    await page.mouse.move(spear.x, spear.y);
    await waitText(page, "Giáo binh · cấp 12");
    const shown = await texts(page);
    expect(shown).toContain("Đâm xuyên: Xuyên thêm 1 địch phía sau, 60% sát thương");
    expect(shown).toContain("Mạnh hơn ở cấp 15: Xuyên thêm 2 địch phía sau, 60% sát thương");

    // dân binh level 3: still locked
    await page.mouse.move(5, 700);
    const militia = await zoneWith(page, "Dân binh");
    await page.mouse.move(militia.x, militia.y);
    await waitText(page, "Dân binh · cấp 3");
    expect(await texts(page)).toContain("Mở ở cấp 8");
  });
});
