import { expect, test, type Page } from "@playwright/test";
import { openGame, press, SAVE_KEY, texts, waitText, waitZone } from "./helpers";

/** A v3 save with `chapters` fully won (every stage on normal), as a player who stopped there would have. */
const savedThrough = (chapters: number) => ({
  version: 3,
  gold: 5000,
  heroes: { giong: { level: 30 }, haibatrung: { level: 30 } },
  units: { danbinh: { level: 12 }, ngua_sat: { level: 12 }, doi_tre: { level: 12 } },
  loadouts: { giong: { items: [null, null], skills: [null, null, null] } },
  cards: {},
  stages: Object.fromEntries(
    Array.from({ length: chapters }, (_, c) => c + 1).flatMap((c) =>
      Array.from({ length: 10 }, (_, i) => [`c${c}s${i + 1}`, "normal"]),
    ),
  ),
  settings: { volume: 1, reducedMotion: "on" },
  gear: [],
  nextUid: 1,
});

async function seed(page: Page, save: unknown): Promise<void> {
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

async function startBattle(page: Page): Promise<{ stage?: string; hero?: string; terrain?: string }> {
  await press(page, "Vào trận");
  await expect.poll(() => page.evaluate(() => window.__duck?.state !== undefined)).toBe(true);
  return page.evaluate(() => ({
    stage: window.__duck?.state.cfg.stage.id,
    hero: window.__duck?.state.cfg.hero.def.id,
    terrain: window.__duck?.state.cfg.stage.terrain,
  }));
}

test.describe("chapters 4 and 5", () => {
  test("a save that cleared chapter 3 opens chapter 4, gets Ngo Quyen and starts 4-1 on the river", async ({ page }) => {
    await seed(page, savedThrough(3));
    await openGame(page);
    await press(page, "Vào game");

    await waitText(page, "Chương 4 · Ngô Quyền");
    await waitZone(page, "4-1");
    await press(page, "4-1");
    await press(page, "Trang bị");
    await waitText(page, "Ngô Quyền");
    await press(page, "Ngô Quyền");
    expect(await startBattle(page)).toEqual({ stage: "c4s1", hero: "ngoquyen", terrain: "river" });
  });

  test("Tran Hung Dao is on sale once chapter 4 is open", async ({ page }) => {
    await seed(page, savedThrough(3));
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Cửa hàng");
    await press(page, "Anh hùng");
    await waitText(page, "Trần Hưng Đạo");
    expect(await texts(page)).not.toContain("Mở ở chương 4");
  });

  test("a save that cleared chapter 4 opens chapter 5, gets Quang Trung; the 5-1 prep folds long drops into +N", async ({ page }) => {
    await seed(page, savedThrough(4));
    await openGame(page);
    await press(page, "Vào game");

    await waitText(page, "Chương 5 · Quang Trung");
    await waitZone(page, "5-1");
    await press(page, "5-1");
    await expect.poll(async () => (await texts(page)).some((s) => /^\+\d+$/.test(s))).toBe(true);
    await press(page, "Trang bị");
    // the hero card truncates the long name to "Quang…" on a narrow card
    await waitText(page, "Quang…");
    await press(page, "Quang…");
    const battle = await startBattle(page);
    expect(battle).toMatchObject({ stage: "c5s1", hero: "quangtrung" });
  });
});
