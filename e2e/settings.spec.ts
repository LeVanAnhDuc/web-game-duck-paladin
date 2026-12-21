import { expect, test, type Page } from "@playwright/test";
import { forceWin, openGame, press, SAVE_KEY, texts, waitText, waitZone } from "./helpers";

/** A version-1 save (before settings.reducedMotion existed): loading it runs the v1 -> v2 migration. */
const v1Save = (stagesWon: number): Record<string, unknown> => ({
  version: 1,
  gold: 1000,
  heroes: { giong: { level: 3 } },
  units: {},
  loadouts: {},
  cards: {},
  stages: Object.fromEntries(Array.from({ length: stagesWon }, (_, i) => [`c1s${i + 1}`, "normal"])),
  settings: { volume: 1 },
  gear: [],
  nextUid: 1,
});

interface SavedSettings {
  gold: number;
  stages: Record<string, string>;
  settings: { reducedMotion?: string; volume: number };
  version: number;
}

const saved = (page: Page): Promise<SavedSettings> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), SAVE_KEY);

/** Seeds the save once, before the first load only (a reload must read what the game wrote). */
async function seed(page: Page, save: Record<string, unknown>): Promise<void> {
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

async function openSettings(page: Page): Promise<void> {
  await openGame(page);
  await press(page, "Vào game");
  await press(page, "Cài đặt");
  await waitText(page, "Giảm chuyển động");
}

test.describe("settings", () => {
  test("the reduced-motion choice is saved and survives a reload", async ({ page }) => {
    await seed(page, v1Save(0));
    await openSettings(page);
    await waitText(page, "Theo cài đặt của máy: đang đủ chuyển động");
    await press(page, "Bật");
    await waitText(page, "Đang giảm chuyển động, không theo cài đặt của máy");
    await expect.poll(async () => (await saved(page)).settings.reducedMotion).toBe("on");
    // v1 -> v2 (settings) -> v3 (cards-wave card levels)
    expect((await saved(page)).version).toBe(3);

    await page.reload();
    await openSettings(page);
    await waitText(page, "Đang giảm chuyển động, không theo cài đặt của máy");
    expect((await saved(page)).settings.reducedMotion).toBe("on");
  });

  test("Xóa dữ liệu needs a second, in-game confirm", async ({ page }) => {
    let dialogs = 0;
    page.on("dialog", (d) => {
      dialogs += 1;
      void d.dismiss();
    });
    await seed(page, v1Save(3));
    await openSettings(page);

    // first tap only asks; cancelling keeps everything
    await press(page, "Xóa dữ liệu");
    await waitText(page, "Xóa toàn bộ tiến trình? Không thể hoàn tác.");
    expect((await saved(page)).gold).toBe(1000);
    await press(page, "Giữ lại");
    await waitZone(page, "Xóa dữ liệu");
    expect((await texts(page)).includes("Xóa toàn bộ tiến trình? Không thể hoàn tác.")).toBe(false);
    expect((await saved(page)).gold).toBe(1000);

    // ask again and confirm: the save is a fresh profile
    await press(page, "Xóa dữ liệu");
    await press(page, "Xóa hẳn");
    await waitText(page, "Đã xóa dữ liệu. Bắt đầu lại từ màn 1-1.");
    const after = await saved(page);
    expect(after.gold).toBe(0);
    expect(after.stages).toEqual({});
    expect(after.settings.reducedMotion).toBe("auto");
    expect(dialogs).toBe(0);
    // the wiped save is kept under its own backup key
    const backup = await page.evaluate((key) => JSON.parse(localStorage.getItem(`${key}.backup.reset`) ?? "null"), SAVE_KEY);
    expect(backup?.gold).toBe(1000);
    expect(Object.keys(backup?.stages ?? {})).toHaveLength(3);

    // the map is back to one open stage
    await press(page, "Bản đồ");
    await waitZone(page, "1-1");
    expect(await page.evaluate(() => (window.__duckUi?.zones() ?? []).some((z) => z.texts.includes("1-2")))).toBe(false);
  });
});

test.describe("boss drop", () => {
  test("prep lists the pool and a won boss stage shows the drop as new", async ({ page }) => {
    await seed(page, v1Save(9));
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "1-10");
    // FR-60: the boss always drops, at chapter 1's boss range +1 to +2
    await waitText(page, "Có thể rơi");
    await expect
      .poll(async () => (await texts(page)).some((s) => /^Chắc chắn rơi 1 trong \d+ món \(\d+ kỹ năng, \d+ vật phẩm\), \+1 đến \+2$/.test(s)))
      .toBe(true);
    await press(page, "Vào trận");
    await expect.poll(() => page.evaluate(() => window.__duck?.state !== undefined)).toBe(true);
    await forceWin(page);
    await waitText(page, "Mới!");
    const all = await texts(page);
    expect(all.some((s) => /^Đồ rơi · (Kỹ năng|Vật phẩm)$/.test(s))).toBe(true);
    expect(all.some((s) => /\+[1-2]$/.test(s))).toBe(true);
  });
});
