import { expect, test } from "@playwright/test";
import { openGame, press, SAVE_KEY, savedProfile, texts, waitText, waitZone } from "./helpers";

interface SavedGear {
  uid: string;
  defId: string;
  plus: number;
}

const forgeSave = (): Record<string, unknown> => ({
  version: 1,
  gold: 1000,
  heroes: { giong: { level: 1 } },
  units: {},
  loadouts: {},
  cards: {},
  stages: {},
  settings: { volume: 1 },
  gear: [
    { uid: "g1", kind: "item", defId: "kiem_dong", plus: 0 },
    { uid: "g2", kind: "item", defId: "giap_sat", plus: 0 },
  ],
  nextUid: 3,
});

/** The forge button is the zone holding only "Rèn"; a target cell wears the same word as a tag. */
async function pressForge(page: import("@playwright/test").Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => (window.__duckUi?.zones() ?? []).some((z) => z.texts.length === 1 && z.texts[0] === "Rèn" && z.w > 200)))
    .toBe(true);
  const z = await page.evaluate(() => (window.__duckUi?.zones() ?? []).find((q) => q.texts.length === 1 && q.texts[0] === "Rèn" && q.w > 200));
  await page.mouse.click(z!.x, z!.y);
}

test.describe("forge and terrain buff", () => {
  test("a forced successful forge raises the level and spends gold", async ({ page }) => {
    await page.addInitScript(
      ([key, save]) => {
        localStorage.setItem(key as string, JSON.stringify(save));
        (window as unknown as { __duckForgeRoll: number }).__duckForgeRoll = 0;
      },
      [SAVE_KEY, forgeSave()],
    );
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Lò rèn");
    await waitText(page, "Kho đồ");

    await press(page, "Kiếm đồng"); // target
    await press(page, "Giáp sắt"); // material
    await waitText(page, "Nguyên liệu 1/5");
    await pressForge(page);

    await expect
      .poll(async () => ((await savedProfile(page)) as unknown as { gear: SavedGear[] }).gear.map((g) => `${g.defId}+${g.plus}`))
      .toEqual(["kiem_dong+1"]);
    const after = await savedProfile(page);
    expect(after.gold).toBeLessThan(1000);
    expect(after.gold).toBeGreaterThan(900);
    // the result line shows once the hammer has landed
    await expect.poll(async () => (await texts(page)).some((s) => s.startsWith("Thành công!")), { timeout: 1800, message: "result line before the effect ends (FORGE_FX.end = 1900)" }).toBe(true);
  });

  test("a forced failure keeps the level, uses the material and never says +0", async ({ page }) => {
    await page.addInitScript(
      ([key, save]) => {
        localStorage.setItem(key as string, JSON.stringify(save));
        (window as unknown as { __duckForgeRoll: number }).__duckForgeRoll = 0.999;
      },
      [SAVE_KEY, forgeSave()],
    );
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "Lò rèn");
    await press(page, "Kiếm đồng");
    await press(page, "Giáp sắt");
    await pressForge(page);

    await expect
      .poll(async () => ((await savedProfile(page)) as unknown as { gear: SavedGear[] }).gear.map((g) => `${g.defId}+${g.plus}`))
      .toEqual(["kiem_dong+0"]);
    await expect.poll(async () => (await texts(page)).includes("Thất bại — giữ nguyên cấp"), { timeout: 1800, message: "result line before the effect ends (FORGE_FX.end = 1900)" }).toBe(true);
    expect((await texts(page)).some((s) => s.startsWith("Thất bại") && s.includes("+0"))).toBe(false);
  });

  test("the prep panel states the terrain buff", async ({ page }) => {
    await openGame(page);
    await press(page, "Vào game");
    await press(page, "1-1");
    await waitZone(page, "Vào trận");
    await expect
      .poll(async () => (await texts(page)).some((s) => /\d+% máu/.test(s) || s.startsWith("Không có buff địa hình ở màn này")))
      .toBe(true);
  });
});