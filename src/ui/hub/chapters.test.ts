import { describe, expect, it } from "vitest";
import { content } from "../../content";
import { newProfile, type Profile } from "../../core/profile";
import { chapterTabRects, chapterTabs, mapChapter, presetChapterTabs, stageByOrder, stageNodes } from "./hubModel";
import { shopModel } from "./shopModel";

function cleared(chapter: number): Profile {
  const p = newProfile(content);
  for (const s of content.stages.filter((st) => st.chapter <= chapter)) p.stages[s.id] = "normal";
  return p;
}

describe("chapter tabs on the map", () => {
  it("locks chapter 2 on a fresh profile and opens the map on chapter 1", () => {
    const p = newProfile(content);
    expect(chapterTabs(p, content)).toEqual([
      { id: 1, unlocked: true, cleared: false },
      { id: 2, unlocked: false, cleared: false },
      { id: 3, unlocked: false, cleared: false },
      { id: 4, unlocked: false, cleared: false },
      { id: 5, unlocked: false, cleared: false },
      { id: 6, unlocked: false, cleared: false },
    ]);
    expect(mapChapter(p, content, null)).toBe(1);
    // asking for a locked chapter falls back to the latest open one
    expect(mapChapter(p, content, 2)).toBe(1);
  });

  it("opens chapter 2 once 1-10 is won and lands the map there", () => {
    const p = cleared(1);
    expect(chapterTabs(p, content)[0]).toMatchObject({ id: 1, cleared: true });
    expect(chapterTabs(p, content)[1]).toMatchObject({ id: 2, unlocked: true, cleared: false });
    expect(mapChapter(p, content, null)).toBe(2);
    expect(mapChapter(p, content, 1)).toBe(1);
  });

  it("opens every chapter under the dev expected preset", () => {
    expect(presetChapterTabs("expected", newProfile(content), content).every((t) => t.unlocked)).toBe(true);
  });
});

describe("chapter 2 map nodes", () => {
  it("are 2-1..2-10 at campaign positions 11..20, 2-1 open only after 1-10", () => {
    const locked = stageNodes(newProfile(content), content, 2);
    expect(locked.map((n) => `${n.chapter}-${n.index}`)).toEqual(Array.from({ length: 10 }, (_, i) => `2-${i + 1}`));
    expect(locked.map((n) => n.order)).toEqual(Array.from({ length: 10 }, (_, i) => 11 + i));
    expect(locked.some((n) => n.unlocked)).toBe(false);
    const open = stageNodes(cleared(1), content, 2);
    expect(open.filter((n) => n.unlocked).map((n) => n.id)).toEqual(["c2s1"]);
    expect(stageByOrder(content, open[0]!.order)?.id).toBe("c2s1");
  });
});

describe("shop heroes across chapters", () => {
  it("shows Ba Trieu locked to chapter 2 until it opens, then for sale", () => {
    const fresh = { ...newProfile(content), gold: 100_000 };
    const before = shopModel(fresh, content).heroes.find((e) => e.id === "batrieu");
    expect(before).toMatchObject({ state: "locked", chapter: 2 });
    const after = shopModel({ ...cleared(1), gold: 100_000 }, content).heroes.find((e) => e.id === "batrieu");
    expect(after).toMatchObject({ state: "buy", price: content.heroes.batrieu!.price });
    expect(after?.chapter).toBeUndefined();
  });

  it("shows the gift as owned once its chapter has opened it", () => {
    const p = cleared(1);
    p.heroes.haibatrung = { level: 1 };
    expect(shopModel(p, content).heroes.find((e) => e.id === "haibatrung")?.state).toBe("owned");
  });
});

describe("chapter tab row (FR-69)", () => {
  it.each([48, 62, 85])("six chapter tabs and the title fit the map row without overlap at touch floor %i", (mt) => {
    // the map plate at the 1280 game width: area.x 40, area.w 1200 (62 = phone 915x412, 85 = 667x375)
    const area = { x: 40, w: 1200 };
    const tabs = chapterTabRects(6, area.x, area.w, mt);
    expect(tabs).toHaveLength(6);
    // the widest title ("Chương 6 · Lý Thường Kiệt", 32 px Baloo) over-estimated at 0.65 em per char,
    // plus the ribbon tails
    const label = "Chương 6 · Lý Thường Kiệt";
    const titleRight = area.x + 28 + label.length * 32 * 0.65 + 80;
    for (const tab of tabs) expect(tab.x - tab.w / 2).toBeGreaterThanOrEqual(titleRight);
    for (let i = 1; i < tabs.length; i++) {
      expect(tabs[i]!.x - tabs[i]!.w / 2).toBeGreaterThan(tabs[i - 1]!.x + tabs[i - 1]!.w / 2);
    }
    const last = tabs[5]!;
    expect(last.x + last.w / 2).toBeLessThanOrEqual(area.x + area.w);
  });
});
