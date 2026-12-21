import { describe, expect, it } from "vitest";
import vi from "../i18n/vi.json";
import { content } from "./index";
import { POOLS } from "./chapter6/stages";
import { chapterUnlocked, heroAvailable, heroChapter } from "../core/campaign";
import { roleOf } from "../core/levelSkills";
import { BARRIER_OFFSET, LEVEL } from "../core/balance";
import { buyHero, newProfile, type Profile } from "../core/profile";
import { parseSave, serialize } from "../core/save";
import type { UnitDef } from "../core/types";

const table = vi as Record<string, string>;
const ch6Stages = content.stages.filter((s) => s.chapter === 6);
const ch6Heroes = ["lythuongkiet", "lehoan"];
const ch6Stars = ["quan_nhu_nguyet", "no_song_cau", "quan_thap_dao", "ky_hoa_lu"];
const song = ["tong_giao", "tong_no", "tong_thuyen", "tong_khien", "tong_ky", "tong_sangno"];
const ch6Enemies = [...song, "tong_tuong", "tong_chutuong"];
const ch6Signatures = ["nam_quoc_son_ha", "phuc_kich_chi_lang"];
const ch6Commons = ["tien_phat_che_nhan", "chien_luy_nhu_nguyet"];
const ch6Skills = [...ch6Signatures, ...ch6Commons];
const ch6Items = ["giap_vay", "luong_thao"];
const ch6Cards = ["card_quan_nhu_nguyet", "card_no_song_cau", "card_phuc_kich_chi_lang", "card_ky_hoa_lu"];

const unit = (id: string): UnitDef => content.units[id] as UnitDef;
const levelsOf = (chapter: number): number[] =>
  content.stages
    .filter((s) => s.chapter === chapter)
    .sort((a, b) => a.index - b.index)
    .map((s) => s.enemyLevel ?? 0);
/** The hero's dearest ★ unit, the one the bot saves for (tie: earlier in uniqueUnitIds). */
const dearestStar = (heroId: string): string => {
  const ids = content.heroes[heroId]?.uniqueUnitIds ?? [];
  return ids.reduce((best, id) => (unit(id).cost > unit(best).cost ? id : best), ids[0] as string);
};

/** Every stage of chapters 1 to 5 won (normal), all but `skip`; Giong at `heroLevel`. */
function cleared(heroLevel: number, skip?: string): Profile {
  const p = newProfile(content);
  for (const s of content.stages.filter((st) => st.chapter <= 5 && st.id !== skip)) p.stages[s.id] = "normal";
  (p.heroes.giong as { level: number }).level = heroLevel;
  p.gold = 100_000;
  return p;
}

describe("chapter 6 content (chapter-6 design §2-§3, FR-66)", () => {
  it("adds every id once, never clashing with another chapter's", () => {
    const ids = [...ch6Heroes, ...ch6Stars, ...ch6Enemies, ...ch6Skills, ...ch6Items, ...ch6Cards];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ch6Heroes) expect(content.heroes[id], id).toBeDefined();
    for (const id of [...ch6Stars, ...ch6Enemies]) expect(content.units[id], id).toBeDefined();
    for (const id of ch6Skills) expect(content.skills[id], id).toBeDefined();
    for (const id of ch6Items) expect(content.items[id], id).toBeDefined();
    for (const id of ch6Cards) expect(content.cards[id], id).toBeDefined();
  });

  it("has 10 stages, the 10th a boss stage with 2 missions", () => {
    expect(ch6Stages.map((s) => s.id)).toEqual(Array.from({ length: 10 }, (_, i) => `c6s${i + 1}`));
    expect(ch6Stages.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const boss = ch6Stages[9]!;
    expect(boss.boss).toBe(true);
    expect(boss.bossId).toBe("tong_chutuong");
    expect(boss.missions).toBe(2);
    expect(ch6Stages.slice(0, 9).every((s) => !s.boss && s.missions === 1)).toBe(true);
  });

  it("uses the design's terrains: Ung Chau's citadel, the Nhu Nguyet river, Chi Lang's mountains", () => {
    expect(ch6Stages.map((s) => s.terrain)).toEqual([
      "citadel", "river", "citadel", "mountain", "plain",
      "river", "mountain", "plain", "citadel", "river",
    ]);
  });

  it("fields the Song in the design's order, a ranged foe on every stage, the war boats on the river only", () => {
    for (const [i, s] of ch6Stages.entries()) {
      expect(POOLS[i]!.some((id) => roleOf(unit(id)) === "ranged"), s.id).toBe(true);
    }
    for (const s of ch6Stages) {
      expect(s.enemyPool.includes("tong_thuyen"), s.id).toBe(s.terrain === "river");
    }
    for (const s of content.stages.filter((st) => st.terrain !== "river")) {
      expect(s.enemyPool, s.id).not.toContain("tong_thuyen");
    }
    // "appears from" (design §3): index of the first stage whose pool holds the id
    const firstAt = (id: string): number => ch6Stages.findIndex((s) => s.enemyPool.includes(id)) + 1;
    expect(firstAt("tong_giao")).toBe(1);
    expect(firstAt("tong_no")).toBe(1);
    expect(firstAt("tong_thuyen")).toBe(2);
    expect(firstAt("tong_khien")).toBe(3);
    expect(firstAt("tong_ky")).toBe(4);
    // moved up from 6-6 by the balance pass (design §5): it pulls Easy under 97% on 6-2
    expect(firstAt("tong_sangno")).toBe(2);
    const pooled = new Set(ch6Stages.flatMap((s) => s.enemyPool));
    expect([...pooled].sort()).toEqual([...song].sort());
    for (const s of ch6Stages) expect(s.eliteId).toBe("tong_tuong");
    for (const s of content.stages.filter((st) => st.chapter !== 6)) {
      expect(s.enemyPool.some((id) => ch6Enemies.includes(id)), s.id).toBe(false);
      expect(ch6Enemies, s.id).not.toContain(s.eliteId);
      if (s.bossId) expect(ch6Enemies, s.id).not.toContain(s.bossId);
    }
  });

  it("gives the Song army the design's roles", () => {
    for (const id of ch6Enemies) expect(unit(id).side, id).toBe("enemy");
    expect(roleOf(unit("tong_giao"))).not.toBe("ranged");
    expect(roleOf(unit("tong_no"))).toBe("ranged");
    expect(roleOf(unit("tong_thuyen"))).toBe("ranged");
    expect(unit("tong_khien").unitClass).toBe("shield");
    expect(unit("tong_ky").unitClass).toBe("cavalry");
    expect(unit("tong_ky").ability?.kind).toBe("charge");
    expect(unit("tong_tuong").elite).toBe(true);
    expect(unit("tong_chutuong").boss).toBe(true);
    // the bed crossbow: very long range with splash, out-ranging every player unit
    const sn = unit("tong_sangno");
    expect(roleOf(sn)).toBe("ranged");
    expect(sn.ability?.kind).toBe("splash");
    const playerMax = Math.max(...Object.values(content.units).filter((u) => u.side === "player").map((u) => u.stats.range));
    expect(sn.stats.range).toBeGreaterThan(playerMax);
    for (const id of ch6Enemies) expect(unit(id).levelSkill, id).toBeDefined();
  });

  it("levels follow ADR-0015 against chapter 5's curve and never pass 30 (ADR-0017)", () => {
    const levels = levelsOf(6);
    expect(levels).toEqual([25, 26, 26, 27, 28, 28, 29, 29, 30, 30]);
    for (const l of levels) expect(l).toBeLessThanOrEqual(LEVEL.max);
    for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeGreaterThanOrEqual(levels[i - 1] as number);
    const ch5 = levelsOf(5);
    const mid = ch5[Math.ceil(ch5.length / 2) - 1] as number;
    expect(levels[0]).toBeGreaterThanOrEqual(mid - 1);
    expect(levels[0]).toBeLessThanOrEqual(mid + 1);
    expect(levels[0]).toBeGreaterThan(ch5[0] as number);
    expect(levels[0]).toBeLessThanOrEqual(ch5[ch5.length - 1] as number);
  });

  it("pays more than chapter 5 and keeps rising", () => {
    const gold = ch6Stages.map((s) => s.goldReward);
    expect([...gold].sort((a, b) => a - b)).toEqual(gold);
    expect(gold[0]).toBeGreaterThan(content.stages.find((s) => s.id === "c5s10")!.goldReward);
  });

  it("gifts Ly Thuong Kiet and sells Le Hoan for 4500, both a step above chapter 5's", () => {
    const chapter = content.chapters?.find((ch) => ch.id === 6);
    expect(chapter?.heroIds).toEqual(ch6Heroes);
    expect(chapter?.giftHeroIds).toEqual(["lythuongkiet"]);
    expect(chapter?.giftLevel).toBe(30);
    expect(chapter?.dropIds).toEqual([...ch6Commons, ...ch6Items]);
    expect(content.heroes.lythuongkiet).toMatchObject({
      affinity: "river",
      price: 0,
      signatureSkillId: "nam_quoc_son_ha",
      uniqueUnitIds: ["quan_nhu_nguyet", "no_song_cau"],
    });
    expect(content.heroes.lehoan).toMatchObject({
      affinity: "mountain",
      price: 4500,
      signatureSkillId: "phuc_kich_chi_lang",
      uniqueUnitIds: ["quan_thap_dao", "ky_hoa_lu"],
    });
    const qt = content.heroes.quangtrung!.stats;
    for (const id of ch6Heroes) {
      expect(heroChapter(content, id), id).toBe(6);
      const s = content.heroes[id]!.stats;
      expect(s.hp * s.atk, id).toBeGreaterThan(qt.hp * qt.atk);
    }
  });

  it("gives Nam quoc son ha a weaken and Phuc kich Chi Lang a stunning blow", () => {
    expect(content.skills.nam_quoc_son_ha?.effect).toEqual({
      kind: "weaken",
      pct: 0.3,
      radius: 200,
      offset: 160,
      durationMs: 5000,
    });
    const pk = content.skills.phuc_kich_chi_lang?.effect;
    expect(pk?.kind).toBe("damage");
    if (pk?.kind === "damage") expect(pk.stun).toEqual({ ms: 1500 });
    for (const id of ch6Signatures) expect(content.skills[id]?.signature, id).toBe(true);
  });

  it("gives every star unit its design role; the bot saves for no_song_cau and ky_hoa_lu", () => {
    const nn = unit("quan_nhu_nguyet");
    expect(nn).toMatchObject({ unitClass: "shield", heroId: "lythuongkiet" });
    expect(roleOf(nn)).toBe("guard");

    const nsc = unit("no_song_cau");
    expect(nsc.heroId).toBe("lythuongkiet");
    expect(roleOf(nsc)).toBe("ranged");

    const td = unit("quan_thap_dao");
    expect(td).toMatchObject({ unitClass: "infantry", heroId: "lehoan" });
    expect(td.cost).toBeLessThan(unit("danbinh").cost);
    // the cheap stream must reach the enemy gate from the barrier (chapter 5's lesson)
    expect(td.stats.range).toBeGreaterThanOrEqual(BARRIER_OFFSET);

    const ky = unit("ky_hoa_lu");
    expect(ky).toMatchObject({ unitClass: "cavalry", heroId: "lehoan" });
    expect(ky.ability?.kind).toBe("charge");

    for (const id of ch6Stars) expect(unit(id).levelSkill, id).toBeDefined();
    expect(dearestStar("lythuongkiet")).toBe("no_song_cau");
    expect(dearestStar("lehoan")).toBe("ky_hoa_lu");
  });

  it("adds 2 common skills, 2 items and 4 hero-gated cards", () => {
    for (const id of ch6Commons) expect(content.skills[id]?.signature, id).toBe(false);
    expect(content.cards.card_quan_nhu_nguyet?.requires?.heroId).toBe("lythuongkiet");
    expect(content.cards.card_no_song_cau?.requires?.heroId).toBe("lythuongkiet");
    expect(content.cards.card_phuc_kich_chi_lang?.requires?.heroId).toBe("lehoan");
    expect(content.cards.card_ky_hoa_lu?.requires?.heroId).toBe("lehoan");
    // a weaken has no power to scale and a recast keeps the same values, so no card targets it
    for (const id of ch6Cards) {
      const c = content.cards[id]!;
      for (const m of [c.perLevel, c.maxBonus]) {
        if ("kind" in m) expect(m.kind === "repeatSkill" ? m.skillId : "", id).not.toBe("nam_quoc_son_ha");
        else if (typeof m.target === "object" && "skillId" in m.target) expect(m.target.skillId, id).not.toBe("nam_quoc_son_ha");
      }
    }
  });
});

describe("chapter 6 in the campaign (Review Focus 5)", () => {
  it("keeps Le Hoan locked and unsold until 5-10 falls", () => {
    const p = cleared(30, "c5s10");
    expect(chapterUnlocked(p, content, 6)).toBe(false);
    expect(heroAvailable(p, content, "lehoan")).toBe(false);
    expect(buyHero(p, content, "lehoan").ok).toBe(false);
    expect(buyHero(p, content, "lythuongkiet").ok).toBe(false);
    p.stages.c5s10 = "easy";
    expect(heroAvailable(p, content, "lehoan")).toBe(true);
    const r = buyHero(p, content, "lehoan");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.profile.gold).toBe(p.gold - 4500);
  });

  it("gives a v3 save that cleared 5-10 before chapter 6 existed Ly Thuong Kiet on load", () => {
    const old = cleared(30);
    expect(old.version).toBe(3);
    expect(old.heroes.lythuongkiet).toBeUndefined();
    const { profile, status } = parseSave(serialize(old), content);
    expect(status).toBe("migrated");
    expect(profile.heroes.lythuongkiet).toEqual({ level: 30 });
    expect(profile.units.quan_nhu_nguyet).toEqual({ level: 30 });
    expect(profile.units.no_song_cau).toEqual({ level: 30 });
    expect(profile.heroes.lehoan).toBeUndefined();
    expect(parseSave(serialize(profile), content).status).toBe("ok");
  });
});

describe("chapter 6 content: every id is named", () => {
  const levelSkills = [...ch6Stars, ...ch6Enemies].map((id) => content.units[id]?.levelSkill?.id ?? id);
  const ids = [
    ...ch6Heroes, ...ch6Stars, ...ch6Enemies, ...ch6Skills, ...ch6Items, ...ch6Cards,
    ...ch6Stages.map((s) => s.id), ...levelSkills,
  ];

  it("names every id in vi.json, by the textbook", () => {
    for (const id of ids) expect(table[id], id).toBeTruthy();
    expect(table["ui.chapter.6"]).toBe("Chương 6 · Lý Thường Kiệt");
    for (const id of ch6Heroes) expect(table[`ui.short.${id}`], id).toBeTruthy();
    for (const id of ids) expect(table[id], id).not.toMatch(/Trung Quốc/);
    expect(table.tong_chutuong).toBe("Chủ tướng Tống");
  });
});
