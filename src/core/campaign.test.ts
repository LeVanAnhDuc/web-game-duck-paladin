import { describe, expect, it } from "vitest";
import { content } from "../content";
import {
  campaignStages,
  chapterUnlocked,
  giftLevel,
  grantChapterGifts,
  heroAvailable,
  stageAt,
  stageOrder,
  stageUnlocked,
} from "./campaign";
import { applyStageResult, buyHero, newProfile, type Profile } from "./profile";
import { createRng } from "./rng";
import { parseSave, serialize } from "./save";
import { testContent } from "./testFixtures";

/** A fresh profile with every chapter 1 stage won (normal) and plenty of gold. */
function chapter1Cleared(heroLevel = 1): Profile {
  const p = newProfile(content);
  for (const s of content.stages.filter((st) => st.chapter === 1)) p.stages[s.id] = "normal";
  (p.heroes.giong as { level: number }).level = heroLevel;
  p.gold = 100_000;
  return p;
}

describe("campaign order", () => {
  it("runs chapters 1 to 7 in order, positions 1..70", () => {
    const all = campaignStages(content);
    expect(all.map((s) => s.id).slice(0, 11)).toEqual([...Array.from({ length: 10 }, (_, i) => `c1s${i + 1}`), "c2s1"]);
    expect(stageAt(content, 11)?.id).toBe("c2s1");
    expect(stageAt(content, 20)?.id).toBe("c2s10");
    expect(stageAt(content, 0)).toBeUndefined();
    expect(stageAt(content, 21)?.id).toBe("c3s1");
    expect(stageAt(content, 30)?.id).toBe("c3s10");
    expect(stageAt(content, 31)?.id).toBe("c4s1");
    expect(stageAt(content, 40)?.id).toBe("c4s10");
    expect(stageAt(content, 41)?.id).toBe("c5s1");
    expect(stageAt(content, 50)?.id).toBe("c5s10");
    expect(stageAt(content, 51)?.id).toBe("c6s1");
    expect(stageAt(content, 60)?.id).toBe("c6s10");
    expect(stageAt(content, 61)?.id).toBe("c7s1");
    expect(stageAt(content, 70)?.id).toBe("c7s10");
    expect(stageAt(content, 71)).toBeUndefined();
    expect(stageOrder(content, "c2s3")).toBe(13);
    expect(stageOrder(content, "nope")).toBe(0);
  });

  it("treats content without chapters as one chapter (test fixtures)", () => {
    expect(chapterUnlocked(newProfile(testContent), testContent, 1)).toBe(true);
    expect(heroAvailable(newProfile(testContent), testContent, "sonTinh")).toBe(true);
  });
});

describe("cross-chapter unlock", () => {
  it("keeps 2-1 locked until 1-10 is won, at any difficulty", () => {
    const p = newProfile(content);
    for (const s of content.stages.filter((st) => st.chapter === 1 && st.index < 10)) p.stages[s.id] = "easy";
    expect(stageUnlocked(p, content, 10)).toBe(true);
    expect(stageUnlocked(p, content, 11)).toBe(false);
    expect(chapterUnlocked(p, content, 2)).toBe(false);
    p.stages.c1s10 = "easy";
    expect(stageUnlocked(p, content, 11)).toBe(true);
    expect(stageUnlocked(p, content, 12)).toBe(false);
    expect(chapterUnlocked(p, content, 2)).toBe(true);
  });
});

describe("chapter gift", () => {
  it("does not hand out Hai Ba Trung on a fresh profile", () => {
    const p = newProfile(content);
    expect(grantChapterGifts(p, content)).toEqual([]);
    expect(p.heroes.haibatrung).toBeUndefined();
  });

  it("grants her, her star units and an empty loadout the moment 1-10 falls", () => {
    const p = newProfile(content);
    for (const s of content.stages.filter((st) => st.chapter === 1 && st.index < 10)) p.stages[s.id] = "normal";
    (p.heroes.giong as { level: number }).level = 12;
    const boss = content.stages.find((s) => s.id === "c1s10")!;
    const r = applyStageResult(p, content, boss, "normal", true, createRng(1), 0);
    expect(r.gifts).toEqual(["haibatrung"]);
    expect(r.profile.heroes.haibatrung).toEqual({ level: 12 });
    expect(r.profile.units.nu_binh).toEqual({ level: 12 });
    expect(r.profile.units.voi_me_linh).toEqual({ level: 12 });
    expect(r.profile.loadouts.haibatrung).toEqual({ items: [null, null], skills: [null, null, null] });
    // a loss, or a replayed win, gifts nothing more
    expect(applyStageResult(r.profile, content, boss, "hard", true, createRng(2), 0).gifts).toEqual([]);
    expect(applyStageResult(p, content, boss, "normal", false, createRng(3), 0).gifts).toEqual([]);
  });

  it("joins at the chapter's giftLevel, capped at the strongest hero owned (ADR-0009)", () => {
    const floor = content.chapters!.find((ch) => ch.id === 2)!.giftLevel!;
    expect(floor).toBeGreaterThan(1);
    const p = chapter1Cleared(7);
    p.heroes.sontinh = { level: floor - 2 };
    expect(giftLevel(p, content, "haibatrung")).toBe(floor - 2);
    p.heroes.sontinh = { level: 20 };
    expect(giftLevel(p, content, "haibatrung")).toBe(floor);
    expect(giftLevel(p, content, "batrieu")).toBe(floor);
    // chapter 1 heroes always start at level 1
    expect(giftLevel(p, content, "sontinh")).toBe(1);
    expect(giftLevel(newProfile(content), content, "haibatrung")).toBe(1);
  });

  it("reaches an old save that cleared chapter 1 before chapter 2 existed", () => {
    const old = chapter1Cleared(9);
    const raw = serialize(old);
    const { profile, status } = parseSave(raw, content);
    expect(status).toBe("migrated");
    expect(profile.heroes.haibatrung).toEqual({ level: 9 });
    expect(profile.version).toBe(old.version);
    // and is stable: reading the repaired save again changes nothing
    expect(parseSave(serialize(profile), content).status).toBe("ok");
  });
});

describe("Ba Trieu in the shop", () => {
  it("is not for sale before chapter 2 opens", () => {
    const p = newProfile(content);
    p.gold = 100_000;
    expect(heroAvailable(p, content, "batrieu")).toBe(false);
    const r = buyHero(p, content, "batrieu");
    expect(r.ok).toBe(false);
    // nor can the gift be bought early for free
    expect(buyHero(p, content, "haibatrung").ok).toBe(false);
  });

  it("is bought with gold once chapter 2 is open, with her star units", () => {
    const p = chapter1Cleared();
    const price = content.heroes.batrieu!.price;
    const r = buyHero(p, content, "batrieu");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.profile.gold).toBe(p.gold - price);
    expect(r.profile.heroes.batrieu).toEqual({ level: 1 });
    expect(r.profile.units.nghia_binh_cuu_chan).toBeDefined();
    expect(r.profile.units.cung_no_nui).toBeDefined();
  });

  it("joins at the same floor level as the gift, with her star units", () => {
    const floor = content.chapters!.find((ch) => ch.id === 2)!.giftLevel!;
    const r = buyHero(chapter1Cleared(20), content, "batrieu");
    expect(r.ok && r.profile.heroes.batrieu).toEqual({ level: floor });
    expect(r.ok && r.profile.units.cung_no_nui).toEqual({ level: floor });
  });
});
