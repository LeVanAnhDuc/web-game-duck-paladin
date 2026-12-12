import { expect, type Page } from "@playwright/test";

export const SAVE_KEY = "duck-paladin.save";

/** A save with both heroes, levelled units and forged gear across the tiers (FR-40..42). */
export const tierSave = (): Record<string, unknown> => ({
  version: 1,
  gold: 5000,
  heroes: { giong: { level: 7 }, sontinh: { level: 20 } },
  units: { danbinh: { level: 3 }, giaobinh: { level: 12 }, cungthu: { level: 17 }, ngua_sat: { level: 20 } },
  loadouts: {},
  cards: {},
  stages: {},
  settings: { volume: 1 },
  gear: [
    { uid: "g1", kind: "item", defId: "kiem_dong", plus: 0 },
    { uid: "g2", kind: "item", defId: "giap_sat", plus: 4 },
    { uid: "g3", kind: "skill", defId: "mua_ten", plus: 7 },
    { uid: "g4", kind: "skill", defId: "hoi_mau", plus: 10 },
  ],
  nextUid: 5,
});

interface Zone {
  texts: string[];
  x: number;
  y: number;
  w: number;
  h: number;
}

const zones = (page: Page): Promise<Zone[]> => page.evaluate(() => window.__duckUi?.zones() ?? []);

/** The smallest live zone whose texts include `label` exactly. */
async function find(page: Page, label: string): Promise<Zone | undefined> {
  const hits = (await zones(page)).filter((z) => z.texts.includes(label));
  return hits.sort((a, b) => a.w * a.h - b.w * b.h)[0];
}

export async function hasZone(page: Page, label: string): Promise<boolean> {
  return (await find(page, label)) !== undefined;
}

export async function waitZone(page: Page, label: string): Promise<void> {
  await expect.poll(() => hasZone(page, label), { message: `zone "${label}"` }).toBe(true);
}

/** Taps (touch) or clicks (mouse) the canvas button labelled `label`. */
export async function press(page: Page, label: string, touch = false): Promise<void> {
  await waitZone(page, label);
  const z = (await find(page, label))!;
  if (touch) await page.touchscreen.tap(z.x, z.y);
  else await page.mouse.click(z.x, z.y);
}

export const texts = (page: Page): Promise<string[]> => page.evaluate(() => window.__duckUi?.texts() ?? []);

export async function waitText(page: Page, text: string): Promise<void> {
  await expect.poll(async () => (await texts(page)).includes(text), { message: `text "${text}"` }).toBe(true);
}

export async function openGame(page: Page): Promise<void> {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await waitZone(page, "Vào game");
}

/** Title to the battle of stage 1-1 (fresh or saved profile). */
export async function startFirstBattle(page: Page, touch = false): Promise<void> {
  await openGame(page);
  await press(page, "Vào game", touch);
  await press(page, "1-1", touch);
  await press(page, "Vào trận", touch);
  await expect.poll(() => page.evaluate(() => window.__duck?.state !== undefined)).toBe(true);
}

export const unlockedStages = async (page: Page): Promise<string[]> =>
  (await zones(page)).flatMap((z) => z.texts.filter((s) => /^1-\d+$/.test(s)));

export const playerUnits = (page: Page): Promise<number> =>
  page.evaluate(() => window.__duck?.state.units.filter((u) => u.side === "player").length ?? 0);

export const savedProfile = (page: Page): Promise<{ gold: number; stages: Record<string, string>; units: Record<string, { level: number }> }> =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), SAVE_KEY);

/** Presses the first zone (top-left first) whose texts include `label`, for repeated labels such as "Mua". */
export async function pressFirst(page: Page, label: string): Promise<void> {
  await waitZone(page, label);
  const hits = (await zones(page)).filter((z) => z.texts.includes(label));
  hits.sort((a, b) => a.y - b.y || a.x - b.x);
  await page.mouse.click(hits[0]!.x, hits[0]!.y);
}

/** Takes a card whenever an offer is open (a completed mission opens one; picks are ignored for a short grace period). */
export async function takeOfferedCards(page: Page): Promise<void> {
  const open = (): Promise<boolean> => page.evaluate(() => (window.__duck?.session.offer ?? null) !== null);
  if (await open()) await page.keyboard.press("1");
}

/** Wins the running battle through the DEV helper and waits for the result panel. */
export async function forceWin(page: Page): Promise<void> {
  await page.evaluate(() => window.__duck?.debug.win());
  await expect
    .poll(
      async () => {
        await takeOfferedCards(page);
        return (await texts(page)).includes("Thắng!");
      },
      { message: "result panel", intervals: [250] },
    )
    .toBe(true);
}
