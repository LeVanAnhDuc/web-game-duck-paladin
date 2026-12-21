import { describe, expect, it } from "vitest";
import vi from "../i18n/vi.json";
import { content } from "./index";
import { POOLS } from "./chapter7/stages";
import { chapterUnlocked, heroAvailable, heroChapter } from "../core/campaign";
import { roleOf } from "../core/levelSkills";
import { BARRIER_OFFSET, LEVEL } from "../core/balance";
import { buyHero, newProfile, type Profile } from "../core/profile";
import { parseSave, serialize } from "../core/save";
import type { UnitDef } from "../core/types";

const table = vi as Record<string, string>;
const ch7Stages = content.stages.filter((s) => s.chapter === 7);
const ch7Heroes = ["phunghung", "khucthuadu"];
const ch7Stars = ["trang_si_duong_lam", "cung_phong_chau", "quan_hong_chau", "trong_hong_chau"];
const tang = ["annam_giao", "annam_cung", "annam_giapsi", "annam_trong", "annam_ky", "annam_lauten"];
const ch7Enemies = [...tang, "annam_tuong", "annam_doho"];
const ch7Signatures = ["danh_ho_vat_trau", "tu_chu"];
const ch7Commons = ["trong_hoi_duong_lam", "luy_tre_lang"];
const ch7Skills = [...ch7Signatures, ...ch7Commons];
const ch7Items = ["dai_dao", "an_tiet_do"];
const ch7Cards = ["card_danh_ho_vat_trau", "card_trang_si_duong_lam", "card_tu_chu", "card_quan_hong_chau"];

const unit = (id: string): UnitDef => content.units[id] as UnitDef;
/** The hero's dearest ★ unit, the one the bot saves for (tie: earlier in uniqueUnitIds). */
const dearestStar = (heroId: string): string => {
  const ids = content.heroes[heroId]?.uniqueUnitIds ?? [];
  return ids.reduce((best, id) => (unit(id).cost > unit(best).cost ? id : best), ids[0] as string);
};

/** Every stage of chapters 1 to 6 won (normal), all but `skip`; Giong at `heroLevel`. */
function cleared(heroLevel: number, skip?: string): Profile {
  const p = newProfile(content);
  for (const s of content.stages.filter((st) => st.chapter <= 6 && st.id !== skip)) p.stages[s.id] = "normal";
  (p.heroes.giong as { level: number }).level = heroLevel;
  p.gold = 100_000;
  return p;
}

describe("chapter 7 content (chapter-7 design §2-§3, FR-70)", () => {
  it("adds every id once, never clashing with another chapter's", () => {
    const ids = [...ch7Heroes, ...ch7Stars, ...ch7Enemies, ...ch7Skills, ...ch7Items, ...ch7Cards];
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ch7Heroes) expect(content.heroes[id], id).toBeDefined();
    for (const id of [...ch7Stars, ...ch7Enemies]) expect(content.units[id], id).toBeDefined();
    for (const id of ch7Skills) expect(content.skills[id], id).toBeDefined();
    for (const id of ch7Items) expect(content.items[id], id).toBeDefined();
    for (const id of ch7Cards) expect(content.cards[id], id).toBeDefined();
    // ids are keys of one record per kind: a clash would have replaced an earlier chapter's def
    const all = [
      ...Object.keys(content.heroes), ...Object.keys(content.units), ...Object.keys(content.skills),
      ...Object.keys(content.items), ...Object.keys(content.cards),
    ];
    expect(new Set(all).size).toBe(all.length);
  });

  it("has 10 stages, the 10th a boss stage with 2 missions", () => {
    expect(ch7Stages.map((s) => s.id)).toEqual(Array.from({ length: 10 }, (_, i) => `c7s${i + 1}`));
    expect(ch7Stages.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const boss = ch7Stages[9]!;
    expect(boss.boss).toBe(true);
    expect(boss.bossId).toBe("annam_doho");
    expect(boss.missions).toBe(2);
    expect(ch7Stages.slice(0, 9).every((s) => !s.boss && s.missions === 1)).toBe(true);
  });

  it("uses the design's terrains: Duong Lam's village, the plain, the Red River to Tong Binh's citadel", () => {
    expect(ch7Stages.map((s) => s.terrain)).toEqual([
      "village", "plain", "village", "mountain", "village",
      "river", "plain", "river", "citadel", "citadel",
    ]);
    // village scenery is measured up to 3500 px (backlog "Vật cảnh địa hình Làng")
    for (const s of ch7Stages.filter((st) => st.terrain === "village")) {
      expect(s.length, s.id).toBeLessThanOrEqual(3500);
    }
  });

  it("fields the Tang in the design's order, a ranged foe in every base pool from 7-1", () => {
    expect(POOLS).toHaveLength(10);
    for (const [i, s] of ch7Stages.entries()) {
      expect(POOLS[i]!.some((id) => roleOf(unit(id)) === "ranged"), s.id).toBe(true);
      expect(POOLS[i], s.id).toContain("annam_cung");
    }
    // "appears from" (design §3): index of the first stage whose pool holds the id
    const firstAt = (id: string): number => ch7Stages.findIndex((s) => s.enemyPool.includes(id)) + 1;
    expect(firstAt("annam_giao")).toBe(1);
    expect(firstAt("annam_cung")).toBe(1);
    expect(firstAt("annam_giapsi")).toBe(2);
    expect(firstAt("annam_trong")).toBe(3);
    expect(firstAt("annam_ky")).toBe(4);
    // Task 5: the tower lives only in EXTRA (never the base pool), one per stage, two on 7-7
    expect(ch7Stages.some((s) => s.enemyPool.includes("annam_lauten"))).toBe(true);
    for (const [i, s] of ch7Stages.entries()) {
      expect(POOLS[i]!.includes("annam_lauten"), s.id).toBe(false);
      expect(s.enemyPool.filter((id) => id === "annam_lauten").length, s.id).toBe(i === 6 ? 2 : 1);
    }
    const pooled = new Set(ch7Stages.flatMap((s) => s.enemyPool));
    expect([...pooled].sort()).toEqual([...tang].sort());
    for (const s of ch7Stages) expect(s.eliteId).toBe("annam_tuong");
    for (const s of content.stages.filter((st) => st.chapter !== 7)) {
      expect(s.enemyPool.some((id) => ch7Enemies.includes(id)), s.id).toBe(false);
      expect(ch7Enemies, s.id).not.toContain(s.eliteId);
      if (s.bossId) expect(ch7Enemies, s.id).not.toContain(s.bossId);
    }
  });

  it("gives the Tang army the design's roles", () => {
    for (const id of ch7Enemies) expect(unit(id).side, id).toBe("enemy");
    expect(roleOf(unit("annam_giao"))).not.toBe("ranged");
    expect(roleOf(unit("annam_cung"))).toBe("ranged");
    expect(unit("annam_giapsi").levelSkill?.effect.kind).toBe("stoneskin");
    expect(roleOf(unit("annam_trong"))).toBe("drummer");
    expect(unit("annam_trong").ability).toMatchObject({ kind: "aura", stat: "speed" });
    expect(unit("annam_ky").unitClass).toBe("cavalry");
    expect(unit("annam_ky").ability?.kind).toBe("charge");
    expect(unit("annam_tuong").elite).toBe(true);
    expect(unit("annam_doho").boss).toBe(true);
    // the arrow tower: very long range with splash, out-ranging every player unit
    const lt = unit("annam_lauten");
    expect(roleOf(lt)).toBe("ranged");
    expect(lt.ability?.kind).toBe("splash");
    const playerMax = Math.max(...Object.values(content.units).filter((u) => u.side === "player").map((u) => u.stats.range));
    expect(lt.stats.range).toBeGreaterThan(playerMax);
    for (const id of ch7Enemies) expect(unit(id).levelSkill, id).toBeDefined();
  });

  it("is Normal level 30 everywhere, past the cap by enemy power (ADR-0018), 7-1 exactly 1", () => {
    for (const s of ch7Stages) expect(s.enemyLevel, s.id).toBe(LEVEL.max);
    expect(ch7Stages.map((s) => s.enemyPower)).toEqual([1.0, 1.02, 1.03, 1.05, 1.06, 1.08, 1.09, 1.11, 1.12, 1.14]);
    expect(content.stages.find((s) => s.id === "c7s1")?.enemyPower).toBe(1);
    // chapters 1 to 6 stay below the cap: no stage there carries a power
    for (const s of content.stages.filter((st) => st.chapter < 7)) expect(s.enemyPower, s.id).toBeUndefined();
  });

  it("pays more than chapter 6 and keeps rising", () => {
    const gold = ch7Stages.map((s) => s.goldReward);
    expect([...gold].sort((a, b) => a - b)).toEqual(gold);
    expect(gold[0]).toBeGreaterThan(content.stages.find((s) => s.id === "c6s10")!.goldReward);
  });

  it("gifts Phung Hung and sells Khuc Thua Du for 5000, both a step above chapter 6's", () => {
    const chapter = content.chapters?.find((ch) => ch.id === 7);
    expect(chapter?.heroIds).toEqual(ch7Heroes);
    expect(chapter?.giftHeroIds).toEqual(["phunghung"]);
    expect(chapter?.giftLevel).toBe(30);
    expect(chapter?.dropIds).toEqual([...ch7Commons, ...ch7Items]);
    expect(content.heroes.phunghung).toMatchObject({
      affinity: "village",
      price: 0,
      signatureSkillId: "danh_ho_vat_trau",
      uniqueUnitIds: ["trang_si_duong_lam", "cung_phong_chau"],
    });
    expect(content.heroes.khucthuadu).toMatchObject({
      affinity: "plain",
      price: 5000,
      signatureSkillId: "tu_chu",
      uniqueUnitIds: ["quan_hong_chau", "trong_hong_chau"],
    });
    const lt = content.heroes.lythuongkiet!.stats;
    for (const id of ch7Heroes) {
      expect(heroChapter(content, id), id).toBe(7);
      const s = content.heroes[id]!.stats;
      expect(s.hp * s.atk, id).toBeGreaterThan(lt.hp * lt.atk);
    }
  });

  it("gives Danh ho vat trau a routing blow and Tu chu a summons of Hong Chau levies", () => {
    const dh = content.skills.danh_ho_vat_trau?.effect;
    expect(dh?.kind).toBe("damage");
    if (dh?.kind === "damage") expect(dh.rout).toEqual({ ms: 2500 });
    const tc = content.skills.tu_chu?.effect;
    expect(tc?.kind).toBe("summon");
    if (tc?.kind === "summon") expect(tc.unitId).toBe("quan_hong_chau");
    for (const id of ch7Signatures) expect(content.skills[id]?.signature, id).toBe(true);
  });

  it("gives every star unit its design role; the bot saves for cung_phong_chau and trong_hong_chau", () => {
    const ts = unit("trang_si_duong_lam");
    expect(ts).toMatchObject({ unitClass: "infantry", heroId: "phunghung" });
    expect(roleOf(ts)).toBe("melee");
    expect(ts.levelSkill?.effect).toMatchObject({ kind: "cleave", targets: [2, 3] });

    const cp = unit("cung_phong_chau");
    expect(cp.heroId).toBe("phunghung");
    expect(roleOf(cp)).toBe("ranged");
    expect(cp.levelSkill?.effect.kind).toBe("volley");

    const hc = unit("quan_hong_chau");
    expect(hc).toMatchObject({ unitClass: "spear", heroId: "khucthuadu" });
    expect(roleOf(hc)).toBe("reach");
    expect(hc.levelSkill?.effect.kind).toBe("pierce");
    expect(hc.cost).toBeLessThan(unit("danbinh").cost);
    // the cheap stream must reach the enemy gate from the barrier (chapter 5's lesson)
    expect(hc.stats.range).toBeGreaterThanOrEqual(BARRIER_OFFSET);

    const tr = unit("trong_hong_chau");
    expect(tr.heroId).toBe("khucthuadu");
    expect(roleOf(tr)).toBe("drummer");
    // chapter 1's drum, a step up
    const drum = unit("trongdong").ability;
    const aura = tr.ability;
    expect(aura?.kind).toBe("aura");
    if (aura?.kind === "aura" && drum?.kind === "aura") {
      expect(aura.stat).toBe("atk");
      expect(aura.pct).toBeGreaterThan(drum.pct);
      expect(aura.defPct ?? 0).toBeGreaterThan(drum.defPct ?? 0);
    }

    for (const id of ch7Stars) expect(unit(id).levelSkill, id).toBeDefined();
    expect(dearestStar("phunghung")).toBe("cung_phong_chau");
    expect(dearestStar("khucthuadu")).toBe("trong_hong_chau");
  });

  it("adds 2 common skills, 2 items and 4 hero-gated cards", () => {
    for (const id of ch7Commons) expect(content.skills[id]?.signature, id).toBe(false);
    expect(content.skills.trong_hoi_duong_lam?.effect).toEqual({ kind: "haste", pct: 0.4, durationMs: 6000 });
    expect(content.skills.luy_tre_lang?.effect).toEqual({ kind: "shield", amount: 350, durationMs: 7000 });
    expect(content.items.dai_dao?.mods).toEqual([{ target: "hero", stat: "atk", pct: 0.25 }]);
    expect(content.items.an_tiet_do?.mods).toEqual([{ target: "economy", stat: "skillEnergyRegen", pct: 0.15 }]);
    expect(content.cards.card_danh_ho_vat_trau?.requires?.heroId).toBe("phunghung");
    expect(content.cards.card_trang_si_duong_lam?.requires?.heroId).toBe("phunghung");
    expect(content.cards.card_tu_chu?.requires?.heroId).toBe("khucthuadu");
    expect(content.cards.card_quan_hong_chau?.requires?.heroId).toBe("khucthuadu");
  });
});

describe("chapter 7 in the campaign (Review Focus 5)", () => {
  it("keeps Khuc Thua Du locked and unsold until 6-10 falls", () => {
    const p = cleared(30, "c6s10");
    expect(chapterUnlocked(p, content, 7)).toBe(false);
    expect(heroAvailable(p, content, "khucthuadu")).toBe(false);
    expect(buyHero(p, content, "khucthuadu").ok).toBe(false);
    expect(buyHero(p, content, "phunghung").ok).toBe(false);
    p.stages.c6s10 = "easy";
    expect(chapterUnlocked(p, content, 7)).toBe(true);
    expect(heroAvailable(p, content, "khucthuadu")).toBe(true);
    const r = buyHero(p, content, "khucthuadu");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.profile.gold).toBe(p.gold - 5000);
  });

  it("gives a v3 save that cleared 6-10 before chapter 7 existed Phung Hung at level 30 on load", () => {
    const old = cleared(30);
    expect(old.version).toBe(3);
    expect(old.heroes.phunghung).toBeUndefined();
    const { profile, status } = parseSave(serialize(old), content);
    expect(status).toBe("migrated");
    expect(profile.heroes.phunghung).toEqual({ level: 30 });
    expect(profile.units.trang_si_duong_lam).toEqual({ level: 30 });
    expect(profile.units.cung_phong_chau).toEqual({ level: 30 });
    expect(profile.heroes.khucthuadu).toBeUndefined();
    expect(parseSave(serialize(profile), content).status).toBe("ok");
  });
});

describe("chapter 7 content: every id is named", () => {
  const levelSkills = [...ch7Stars, ...ch7Enemies].map((id) => content.units[id]?.levelSkill?.id ?? id);
  const ids = [
    ...ch7Heroes, ...ch7Stars, ...ch7Enemies, ...ch7Skills, ...ch7Items, ...ch7Cards,
    ...ch7Stages.map((s) => s.id), ...levelSkills,
  ];

  it("names every id in vi.json, by the textbook", () => {
    for (const id of ids) expect(table[id], id).toBeTruthy();
    expect(table["ui.chapter.7"]).toBe("Chương 7 · Phùng Hưng");
    for (const id of ch7Heroes) expect(table[`ui.short.${id}`], id).toBeTruthy();
    for (const id of ids) expect(table[id], id).not.toMatch(/Trung Quốc/);
    // the boss by rank and seat, never a real person's name
    expect(table.annam_doho).toBe("Đô hộ Tống Bình");
  });

  it("never repeats a chapter 3 Tang name (the prep Enemy step shows both armies' names)", () => {
    const ch3Names = Object.keys(table).filter((k) => k.startsWith("duong_")).map((k) => table[k]);
    expect(ch3Names.length).toBeGreaterThan(0);
    for (const id of ch7Enemies) expect(ch3Names, id).not.toContain(table[id]);
  });
});
