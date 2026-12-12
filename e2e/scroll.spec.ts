import { expect, test } from "@playwright/test";
import { hasZone, openGame, press, SAVE_KEY, texts } from "./helpers";

/** 24 copies of one sword, then one charm at the very end of the forge inventory. */
const longInventory = (): Record<string, unknown> => ({
  version: 1,
  gold: 5000,
  heroes: { giong: { level: 1 } },
  units: {},
  loadouts: {},
  cards: {},
  stages: {},
  settings: { volume: 1 },
  gear: [
    ...Array.from({ length: 24 }, (_, i) => ({ uid: `g${i + 1}`, kind: "item", defId: "kiem_dong", plus: i % 11 })),
    { uid: "g25", kind: "item", defId: "bua_ho_menh", plus: 0 },
  ],
  nextUid: 26,
});

test("the wheel scrolls the forge inventory: the last piece comes into view and can be picked (FR-43)", async ({ page }) => {
  await page.addInitScript(([key, save]) => localStorage.setItem(key as string, JSON.stringify(save)), [SAVE_KEY, longInventory()]);
  await openGame(page);
  await press(page, "Vào game");
  await press(page, "Lò rèn");
  await expect.poll(() => hasZone(page, "Kiếm đồng")).toBe(true);
  // below the viewport: neither visible nor tappable
  expect(await hasZone(page, "Bùa hộ mệnh")).toBe(false);

  const first = (await page.evaluate(() => (window.__duckUi?.zones() ?? []).find((z) => z.texts.includes("Kiếm đồng"))))!;
  await page.mouse.move(first.x, first.y);
  await page.mouse.wheel(0, 2000);
  await expect.poll(() => hasZone(page, "Bùa hộ mệnh")).toBe(true);

  await press(page, "Bùa hộ mệnh");
  await expect.poll(async () => (await texts(page)).some((s) => s.startsWith("Chạm món khác làm nguyên liệu"))).toBe(true);
  // the offset survives the re-render the pick caused
  expect(await hasZone(page, "Bùa hộ mệnh")).toBe(true);

  // a tab change starts the list at the top again
  await press(page, "Cửa hàng");
  await press(page, "Lò rèn");
  await expect.poll(() => hasZone(page, "Kiếm đồng")).toBe(true);
  expect(await hasZone(page, "Bùa hộ mệnh")).toBe(false);
});
