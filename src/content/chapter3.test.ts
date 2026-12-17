import { describe, expect, it } from "vitest";
import vi from "../i18n/vi.json";
import { content } from "./index";
import { ART_MANIFEST, RIG_MANIFEST } from "../art/manifest";
import { artRequestFor } from "../art/loadArt";
import { hasIcon } from "../art/icons";
import { heroChapter } from "../core/campaign";
import { roleOf } from "../core/levelSkills";

const table = vi as Record<string, string>;
const ch3Stages = content.stages.filter((s) => s.chapter === 3);
const ch3Heroes = ["lybi", "maithucloan"];
const ch3Stars = ["quan_van_xuan", "no_thanh", "nghia_binh_hoan_chau", "dan_phu_da"];
const liang = ["luong_giao", "luong_cung", "luong_mayda", "luong_thaytuong"];
const tang = ["duong_ky", "duong_khien"];
const ch3Enemies = [...liang, ...tang, "duong_douy", "duong_doho"];
const ch3Skills = ["van_xuan", "nghia_quan_hoan_chau", "da_lan", "phong_hoa_dai"];
const ch3Items = ["lay_no_dong", "giap_la"];
const ch3Cards = ["card_van_xuan", "card_nghia_quan_hoan_chau", "card_no_thanh", "card_dan_phu_da"];

/** Every chapter 3 character has full-body art; all but the catapult have a part sheet. */
const WITH_ART = [...ch3Heroes, ...ch3Stars, ...ch3Enemies];

describe("chapter 3 content (chapter-3 design §4, FR-57)", () => {
  it("has 10 stages, the 10th a boss stage with 2 missions", () => {
    expect(ch3Stages.map((s) => s.id)).toEqual(Array.from({ length: 10 }, (_, i) => `c3s${i + 1}`));
    expect(ch3Stages.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const boss = ch3Stages[9]!;
    expect(boss.boss).toBe(true);
    expect(boss.bossId).toBe("duong_doho");
    expect(boss.missions).toBe(2);
    expect(ch3Stages.slice(0, 9).every((s) => !s.boss && s.missions === 1)).toBe(true);
  });

  it("uses the design's terrains, three citadel stages for Ly Bi and three plain ones for Mai Thuc Loan", () => {
    expect(ch3Stages.map((s) => s.terrain)).toEqual([
      "citadel", "plain", "village", "mountain", "citadel",
      "plain", "village", "mountain", "plain", "citadel",
    ]);
    expect(ch3Stages.filter((s) => s.terrain === "citadel").length).toBeGreaterThanOrEqual(3);
    expect(ch3Stages.filter((s) => s.terrain === "plain").length).toBeGreaterThanOrEqual(3);
  });

  it("fights the Liang first and the Tang from 3-4, in historical order", () => {
    for (const s of ch3Stages.slice(0, 3)) {
      for (const id of s.enemyPool) expect(liang, `${s.id} ${id}`).toContain(id);
    }
    // the catapult comes up from 3-2
    expect(ch3Stages[0]!.enemyPool).not.toContain("luong_mayda");
    expect(ch3Stages[1]!.enemyPool).toContain("luong_mayda");
    for (const s of ch3Stages.slice(3)) {
      expect(s.enemyPool.some((id) => tang.includes(id)), s.id).toBe(true);
    }
    // 3-8 to 3-10 lean Tang
    for (const s of ch3Stages.slice(7)) {
      const t = s.enemyPool.filter((id) => tang.includes(id)).length;
      expect(t * 2, s.id).toBeGreaterThan(s.enemyPool.length);
    }
    const pooled = new Set(ch3Stages.flatMap((s) => s.enemyPool));
    expect([...pooled].sort()).toEqual([...liang, ...tang].sort());
    for (const s of ch3Stages) expect(s.eliteId).toBe("duong_douy");
  });

  it("fields the Liang and Tang armies: 6 troops, an elite and a boss, only in chapter 3", () => {
    for (const id of ch3Enemies) expect(content.units[id]?.side, id).toBe("enemy");
    expect(content.units.duong_douy?.elite).toBe(true);
    expect(content.units.duong_doho?.boss).toBe(true);
    expect(content.units.luong_mayda?.ability?.kind).toBe("splash");
    expect(content.units.luong_thaytuong?.ability).toMatchObject({ kind: "aura", stat: "speed" });
    expect(content.units.duong_ky?.ability?.kind).toBe("charge");
    expect(content.units.duong_khien?.unitClass).toBe("shield");
    expect(content.units.luong_giao?.unitClass).toBe("spear");
    expect(content.units.luong_cung?.unitClass).toBe("archer");
    for (const s of content.stages.filter((st) => st.chapter !== 3)) {
      expect(s.enemyPool.some((id) => ch3Enemies.includes(id)), s.id).toBe(false);
    }
  });

  it("gives every stage a Normal enemy level of 3 or more that never falls within the chapter", () => {
    const levels = ch3Stages.map((s) => s.enemyLevel ?? 0);
    for (const l of levels) expect(l).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < levels.length; i++) expect(levels[i], `stage ${i + 1}`).toBeGreaterThanOrEqual(levels[i - 1] as number);
  });

  it("pays more than chapter 2 and keeps rising", () => {
    const gold = ch3Stages.map((s) => s.goldReward);
    expect([...gold].sort((a, b) => a - b)).toEqual(gold);
    expect(gold[0]).toBeGreaterThan(content.stages.find((s) => s.id === "c2s10")!.goldReward);
  });

  it("gifts Ly Bi (citadel) and sells Mai Thuc Loan (plain), each with 2 star units and a signature skill", () => {
    const chapter = content.chapters?.find((ch) => ch.id === 3);
    expect(chapter?.heroIds).toEqual(ch3Heroes);
    expect(chapter?.giftHeroIds).toEqual(["lybi"]);
    expect(chapter?.giftLevel).toBeGreaterThan(0);
    expect(chapter?.dropIds).toEqual(["da_lan", "phong_hoa_dai", "lay_no_dong", "giap_la"]);
    expect(content.heroes.lybi).toMatchObject({ affinity: "citadel", price: 0, signatureSkillId: "van_xuan" });
    expect(content.heroes.maithucloan).toMatchObject({ affinity: "plain", signatureSkillId: "nghia_quan_hoan_chau" });
    expect(content.heroes.maithucloan?.price).toBeGreaterThan(0);
    expect(content.heroes.lybi?.uniqueUnitIds).toEqual(["quan_van_xuan", "no_thanh"]);
    expect(content.heroes.maithucloan?.uniqueUnitIds).toEqual(["nghia_binh_hoan_chau", "dan_phu_da"]);
    for (const id of ch3Heroes) expect(heroChapter(content, id)).toBe(3);
  });

  it("gives Van Xuan a wall that heals the base and Nghia quan Hoan Chau a summon of 3", () => {
    const vx = content.skills.van_xuan?.effect;
    expect(vx?.kind).toBe("wall");
    if (vx?.kind === "wall") expect(vx.baseHeal).toBeGreaterThan(0);
    expect(content.skills.nghia_quan_hoan_chau?.effect).toMatchObject({
      kind: "summon",
      unitId: "nghia_binh_hoan_chau",
      count: 3,
    });
    for (const id of ["van_xuan", "nghia_quan_hoan_chau"]) expect(content.skills[id]?.signature, id).toBe(true);
  });

  it("gives every star unit its design role", () => {
    expect(content.units.quan_van_xuan).toMatchObject({ unitClass: "shield", heroId: "lybi" });
    expect(roleOf(content.units.quan_van_xuan!)).toBe("guard");
    expect(content.units.no_thanh).toMatchObject({ unitClass: "archer", heroId: "lybi" });
    expect(roleOf(content.units.no_thanh!)).toBe("ranged");
    // slow and strong: a slower swing and a harder hit than the plain archer
    expect(content.units.no_thanh!.stats.atkIntervalMs).toBeGreaterThan(content.units.cungthu!.stats.atkIntervalMs);
    expect(content.units.no_thanh!.stats.atk).toBeGreaterThan(content.units.cungthu!.stats.atk);
    expect(content.units.nghia_binh_hoan_chau?.heroId).toBe("maithucloan");
    expect(["melee", "reach"]).toContain(roleOf(content.units.nghia_binh_hoan_chau!));
    // cheap and fast
    expect(content.units.nghia_binh_hoan_chau!.cost).toBeLessThan(content.units.danbinh!.cost);
    expect(content.units.nghia_binh_hoan_chau!.stats.speed).toBeGreaterThan(content.units.danbinh!.stats.speed);
    expect(content.units.dan_phu_da?.heroId).toBe("maithucloan");
    expect(roleOf(content.units.dan_phu_da!)).toBe("ranged");
    expect(content.units.dan_phu_da?.ability?.kind).toBe("splash");
    for (const id of ch3Stars) expect(content.units[id]?.levelSkill, id).toBeDefined();
  });

  it("adds 2 common skills, 2 items and 4 hero-gated cards", () => {
    for (const id of ["da_lan", "phong_hoa_dai"]) expect(content.skills[id]?.signature, id).toBe(false);
    const dl = content.skills.da_lan?.effect;
    const vxt = content.skills.voi_xung_tran?.effect;
    expect(dl?.kind).toBe("trample");
    if (dl?.kind === "trample" && vxt?.kind === "trample") expect(dl.amount).toBeLessThan(vxt.amount);
    expect(content.skills.phong_hoa_dai?.effect.kind).toBe("unitEnergy");
    expect(content.items.lay_no_dong?.mods).toEqual([expect.objectContaining({ target: { unitClass: "archer" }, stat: "atk" })]);
    expect(content.items.giap_la?.mods).toEqual([expect.objectContaining({ target: "hero", stat: "hp" })]);
    expect(content.cards.card_van_xuan?.requires?.heroId).toBe("lybi");
    expect(content.cards.card_no_thanh?.requires?.heroId).toBe("lybi");
    expect(content.cards.card_nghia_quan_hoan_chau?.requires?.heroId).toBe("maithucloan");
    expect(content.cards.card_dan_phu_da?.requires?.heroId).toBe("maithucloan");
    expect(content.cards.card_van_xuan?.maxBonus).toEqual({ kind: "repeatSkill", skillId: "van_xuan" });
    expect(content.cards.card_nghia_quan_hoan_chau?.maxBonus).toEqual({ kind: "repeatSkill", skillId: "nghia_quan_hoan_chau" });
    expect(content.cards.card_no_thanh?.maxBonus).toMatchObject({ kind: "pierce" });
    expect(content.cards.card_dan_phu_da?.maxBonus).toMatchObject({ target: { unitId: "dan_phu_da" }, stat: "hp" });
  });
});

describe("chapter 3 content: every id is named, iconed and drawn", () => {
  const levelSkills = [...ch3Stars, ...ch3Enemies].map((id) => content.units[id]?.levelSkill?.id ?? id);
  const ids = [
    ...ch3Heroes, ...ch3Stars, ...ch3Enemies, ...ch3Skills, ...ch3Items, ...ch3Cards,
    ...ch3Stages.map((s) => s.id), ...levelSkills,
  ];

  it("names every id in vi.json", () => {
    for (const id of ids) expect(table[id], id).toBeTruthy();
    expect(table["ui.chapter.3"]).toBe("Chương 3 · Lý Bí");
  });

  it("gives every skill and item a dedicated pictogram", () => {
    for (const id of [...ch3Skills, ...ch3Items]) expect(hasIcon(id), id).toBe(true);
  });

  it("has full-body art for every chapter 3 character", () => {
    for (const id of WITH_ART) {
      expect(ART_MANIFEST[id]?.ext, id).toBe("png");
      expect(artRequestFor(id).kind, id).toBe("file");
    }
  });

  it("rigs every chapter 3 character from its part sheet except the catapult", () => {
    for (const id of WITH_ART.filter((x) => x !== "luong_mayda")) expect(RIG_MANIFEST[id], id).toBeDefined();
    expect(RIG_MANIFEST.luong_mayda).toBeUndefined();
    expect(RIG_MANIFEST.duong_ky?.template).toBe("rider");
  });
});
