import { describe, expect, it } from "vitest";
import { content } from "../../content";
import { newProfile, type Profile } from "../../core/profile";
import { chapterHeaderLayout, chapterStepperRects, chapterTabRects, chapterTabs, chapterTitleFits, mapChapter, presetChapterTabs, stageByOrder, stageNodes } from "./hubModel";
import { shopModel } from "./shopModel";
import { t } from "../../i18n";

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
      { id: 7, unlocked: false, cleared: false },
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
describe("seven or more chapter tabs (FR-73)", () => {
  const area = { x: 40, w: 1200 };
  const titleX = area.x + 28;
  const fullTitles = [1, 2, 3, 4, 5, 6].map((n) => t(`ui.chapter.${n}`)).concat("Chương 7 · Phùng Hưng");
  const shortTitles = [1, 2, 3, 4, 5, 6, 7].map((n) => t(`ui.chapterShort.${n}`));
  const widestShort = shortTitles.reduce((a, b) => (b.length > a.length ? b : a));
  const lastEdge = (tabs: { x: number; w: number }[]) => tabs[tabs.length - 1]!.x + tabs[tabs.length - 1]!.w / 2;

  it("chapterTitleFits uses the 0.65 em estimate plus the ribbon tails", () => {
    expect(chapterTitleFits("Chương 6 · Lý Thường Kiệt", 68, 668)).toBe(true);
    expect(chapterTitleFits("Chương 6 · Lý Thường Kiệt", 68, 667)).toBe(false);
    expect(chapterTitleFits("abcd", 0, 4 * 10 * 0.65 + 80, 10)).toBe(true);
  });

  it.each([48, 62])("seven tabs keep the full title at touch floor %i", (mt) => {
    const first = chapterTabRects(7, area.x, area.w, mt)[0]!;
    for (const label of fullTitles) expect(chapterTitleFits(label, titleX, first.x - first.w / 2)).toBe(true);
  });

  it.each([85, 100])("seven tabs fall back to the hero-only title at touch floor %i", (mt) => {
    const r = chapterTabRects(7, area.x, area.w, mt)[0]!;
    const left = r.x - r.w / 2;
    expect(chapterTitleFits(t("ui.chapter.6"), titleX, left)).toBe(false);
    for (const label of shortTitles) expect(chapterTitleFits(label, titleX, left)).toBe(true);
  });

  it("seven tabs never overlap and the last stays inside the plate", () => {
    for (const mt of [48, 62, 85, 100]) {
      const tabs = chapterTabRects(7, area.x, area.w, mt);
      for (let i = 1; i < tabs.length; i++) expect(tabs[i]!.x - tabs[i]!.w / 2).toBeGreaterThan(tabs[i - 1]!.x + tabs[i - 1]!.w / 2);
      expect(lastEdge(tabs)).toBeLessThanOrEqual(area.x + area.w);
    }
  });

  const expected: Record<number, Record<number, { row: "tabs" | "stepper"; title: "full" | "short" }>> = {
    6: { 48: { row: "tabs", title: "full" }, 62: { row: "tabs", title: "full" }, 85: { row: "tabs", title: "full" }, 100: { row: "tabs", title: "short" } },
    7: { 48: { row: "tabs", title: "full" }, 62: { row: "tabs", title: "full" }, 85: { row: "tabs", title: "short" }, 100: { row: "tabs", title: "short" } },
    10: { 48: { row: "tabs", title: "short" }, 62: { row: "tabs", title: "short" }, 85: { row: "stepper", title: "full" }, 100: { row: "stepper", title: "full" } },
  };
  const cases = [6, 7, 10].flatMap((count) => [48, 62, 85, 100].map((mt) => [count, mt] as const));

  it.each(cases)("%i chapters at touch floor %i: no title overlap, inside the plate, the expected fit", (count, mt) => {
    // the widest title of the row's chapter (chapter 6 is the longest full title; chapters past 7 reuse it)
    const full = t("ui.chapter.6");
    const h = chapterHeaderLayout(count, area.x, area.w, mt, { full, short: widestShort, widestShort });
    expect({ row: h.row, title: h.title }).toEqual(expected[count]![mt]);
    const label = h.title === "full" ? full : widestShort;
    expect(chapterTitleFits(label, titleX, h.left)).toBe(true);
    const rects = h.row === "tabs" ? h.tabs : [h.stepper!.prev, h.stepper!.label, h.stepper!.next];
    expect(rects).toHaveLength(h.row === "tabs" ? count : 3);
    for (let i = 1; i < rects.length; i++) expect(rects[i]!.x - rects[i]!.w / 2).toBeGreaterThan(rects[i - 1]!.x + rects[i - 1]!.w / 2);
    expect(rects[0]!.x - rects[0]!.w / 2).toBeGreaterThanOrEqual(h.left);
    expect(lastEdge(rects)).toBeLessThanOrEqual(area.x + area.w);
    for (const r of rects) expect(r.w).toBeGreaterThanOrEqual(mt);
  });

  it("the short title is chosen per chapter: ui.chapterShort.N for the active chapter N", () => {
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const short = t(`ui.chapterShort.${n}`);
      const full = t(`ui.chapter.${n}`);
      const h = chapterHeaderLayout(7, area.x, area.w, 85, { full, short, widestShort });
      // the label the map draws is this chapter's own full or short title, never another's
      const drawn = h.title === "full" ? full : short;
      expect(drawn).toBe(h.title === "full" ? t(`ui.chapter.${n}`) : shortTitles[n - 1]);
      expect(chapterTitleFits(drawn, titleX, h.left), `chapter ${n}`).toBe(true);
      // chapter 6 has the longest full title: it does not fit beside seven tabs at the 85 px floor
      if (n === 6) expect(h.title, `chapter ${n}`).toBe("short");
    }
    expect(new Set(shortTitles).size).toBe(7);
  });

  it("every chapter in the content has both titles in vi.json (a missing key would draw raw)", () => {
    const ids = [...new Set(content.stages.map((s) => s.chapter))];
    expect(ids.length).toBeGreaterThanOrEqual(7);
    for (const n of ids) {
      expect(t(`ui.chapter.${n}`), `ui.chapter.${n}`).not.toBe(`ui.chapter.${n}`);
      expect(t(`ui.chapterShort.${n}`), `ui.chapterShort.${n}`).not.toBe(`ui.chapterShort.${n}`);
    }
  });

  it("the stepper is three touch-floor boxes right-aligned like the tabs", () => {
    const s = chapterStepperRects(area.x, area.w, 85);
    expect([s.prev.w, s.label.w, s.next.w]).toEqual([85, 85, 85]);
    expect(s.next.x + s.next.w / 2).toBe(area.x + area.w - 24);
  });
});
