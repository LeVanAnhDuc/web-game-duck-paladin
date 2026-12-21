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

test.describe("chapter 7", () => {
  test("a save that cleared chapter 6 opens chapter 7, gets Phung Hung and starts 7-1 on the village", async ({ page }) => {
    await seed(page, savedThrough(6));
    await openGame(page);
    await press(page, "Vào game");

    await waitText(page, "Chương 7 · Phùng Hưng");
    await waitZone(page, "7-1");
    await press(page, "7-1");
    await press(page, "Trang bị");
    await waitText(page, "Phùng Hưng");
    await press(page, "Phùng Hưng");
    expect(await startBattle(page)).toEqual({ stage: "c7s1", hero: "phunghung", terrain: "village" });
  });

  test("the 7-1 Enemy step shows level 30 and no enemy power (ADR-0018)", async ({ page }) => {
    await seed(page, savedThrough(6));
    await openGame(page);
    await press(page, "Vào game");
    await waitText(page, "Chương 7 · Phùng Hưng");
    await press(page, "7-1");
    await waitText(page, "Quân địch · cấp 30 ở độ khó Thường");
    expect((await texts(page)).some((x) => x.includes("uy lực"))).toBe(false);
  });

  test("the 7-2 Enemy step shows 'uy luc +2%' beside level 30 (ADR-0018)", async ({ page }) => {
    // 7-1 won, so 7-2 is open
    const save = savedThrough(6);
    await seed(page, { ...save, stages: { ...save.stages, c7s1: "normal" } });
    await openGame(page);
    await press(page, "Vào game");
    await waitText(page, "Chương 7 · Phùng Hưng");
    await press(page, "7-2");
    await waitText(page, "Quân địch · cấp 30 ở độ khó Thường · uy lực +2%");
  });

  test("Khuc Thua Du is on sale once chapter 7 is open", async ({ page }) => {
    await seed(page, savedThrough(6));
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Cửa hàng");
    await press(page, "Anh hùng");
    // the tenth hero sits below the fold of the list: wheel it into view
    await page.mouse.move(640, 400);
    await page.mouse.wheel(0, 3000);
    await waitText(page, "Khúc Thừa Dụ");
    expect(await texts(page)).not.toContain("Mở ở chương 7");
  });
});
