import { describe, expect, it } from "vitest";
import vi from "../i18n/vi.json";
import { content } from "./index";
import { POOLS } from "./chapter4/stages";
import { ART_MANIFEST, RIG_MANIFEST } from "../art/manifest";
import { artRequestFor } from "../art/loadArt";
import { hasIcon } from "../art/icons";
import { heroChapter } from "../core/campaign";
import { roleOf } from "../core/levelSkills";
import type { UnitDef } from "../core/types";

const table = vi as Record<string, string>;
const ch4Stages = content.stages.filter((s) => s.chapter === 4);
const ch4Heroes = ["ngoquyen", "tranhungdao"];
const ch4Stars = ["thuy_binh_thuyen_nhe", "linh_dong_coc", "sat_that", "thuy_binh_tran"];
const southernHan = ["namhan_thuy", "namhan_thuyen", "namhan_trong"];
const yuan = ["nguyen_kycung", "nguyen_thietky", "nguyen_khien"];
const ch4Enemies = [...southernHan, ...yuan, "nguyen_vanho", "nguyen_nguyensoai"];
const ch4Signatures = ["coc_bach_dang", "hich_tuong_si"];
const ch4Commons = ["thuyen_moi", "hoi_dien_hong"];
const ch4Skills = [...ch4Signatures, ...ch4Commons];
const ch4Items = ["mai_cheo", "mui_giao_sat"];
const ch4Cards = ["card_coc_bach_dang", "card_hich_tuong_si", "card_linh_dong_coc", "card_sat_that"];

/** Every chapter 4 character has full-body art and no part sheet yet (rig-lite, design §7.1). */
const WITH_ART = [...ch4Heroes, ...ch4Stars, ...ch4Enemies];

const unit = (id: string): UnitDef => content.units[id] as UnitDef;
/** The hero's dearest ★ unit, the one the bot saves for (tie: earlier in uniqueUnitIds). */
const dearestStar = (heroId: string): string => {
  const ids = content.heroes[heroId]?.uniqueUnitIds ?? [];
  return ids.reduce((best, id) => (unit(id).cost > unit(best).cost ? id : best), ids[0] as string);
};

describe("chapter 4 content (chapters-4-5 design §4, FR-61)", () => {
  it("has 10 stages, the 10th a boss stage with 2 missions", () => {
    expect(ch4Stages.map((s) => s.id)).toEqual(Array.from({ length: 10 }, (_, i) => `c4s${i + 1}`));
    expect(ch4Stages.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const boss = ch4Stages[9]!;
    expect(boss.boss).toBe(true);
    expect(boss.bossId).toBe("nguyen_nguyensoai");
    expect(boss.missions).toBe(2);
    expect(ch4Stages.slice(0, 9).every((s) => !s.boss && s.missions === 1)).toBe(true);
  });

  it("uses the design's terrains, four river stages for the two river heroes", () => {
    expect(ch4Stages.map((s) => s.terrain)).toEqual([
      "river", "plain", "village", "mountain", "river",
      "plain", "village", "river", "mountain", "river",
    ]);
    expect(ch4Stages.filter((s) => s.terrain === "river")).toHaveLength(4);
  });

  it("fights the Southern Han first and the Yuan from 4-4, in historical order", () => {
    for (const s of ch4Stages.slice(0, 3)) {
      for (const id of s.enemyPool) expect(southernHan, `${s.id} ${id}`).toContain(id);
    }
    // a ranged threat from the first stage: the war junk's crossbows (owner ruling 2026-12-21)
    for (const [i, s] of ch4Stages.entries()) {
      expect(POOLS[i]!.some((id) => roleOf(unit(id)) === "ranged"), s.id).toBe(true);
    }
    expect(ch4Stages[0]!.enemyPool).toContain("namhan_thuyen");
    for (const s of ch4Stages.slice(3)) {
      expect(s.enemyPool.some((id) => yuan.includes(id)), s.id).toBe(true);
    }
    // the shields and the iron horse first (4-4), the horse archers from 4-5
    expect(ch4Stages[3]!.enemyPool).toContain("nguyen_khien");
    expect(ch4Stages[3]!.enemyPool).toContain("nguyen_thietky");
    for (const s of ch4Stages.slice(0, 4)) expect(s.enemyPool, s.id).not.toContain("nguyen_kycung");
    expect(ch4Stages[4]!.enemyPool).toContain("nguyen_kycung");
    // 4-8 to 4-10 lean Yuan
    for (const s of ch4Stages.slice(7)) {
      const y = s.enemyPool.filter((id) => yuan.includes(id)).length;
      expect(y * 2, s.id).toBeGreaterThan(s.enemyPool.length);
    }
    const pooled = new Set(ch4Stages.flatMap((s) => s.enemyPool));
    expect([...pooled].sort()).toEqual([...southernHan, ...yuan].sort());
    for (const s of ch4Stages) expect(s.eliteId).toBe("nguyen_vanho");
    for (const s of content.stages.filter((st) => st.chapter !== 4)) {
      expect(s.enemyPool.some((id) => ch4Enemies.includes(id)), s.id).toBe(false);
      expect(ch4Enemies, s.id).not.toContain(s.eliteId);
      if (s.bossId) expect(ch4Enemies, s.id).not.toContain(s.bossId);
    }
  });

  it("fields the Southern Han and Yuan armies with the design's classes, abilities and level skills", () => {
    for (const id of ch4Enemies) expect(unit(id).side, id).toBe("enemy");
    expect(unit("nguyen_vanho").elite).toBe(true);
    expect(unit("nguyen_nguyensoai").boss).toBe(true);
    expect(unit("namhan_thuy").unitClass).toBe("spear");
    expect(unit("namhan_thuyen").unitClass).toBe("archer");
    expect(roleOf(unit("namhan_thuyen"))).toBe("ranged");
    expect(unit("namhan_trong").ability).toMatchObject({ kind: "aura", stat: "atk" });
    const drum = unit("namhan_trong").ability;
    if (drum?.kind === "aura") expect(drum.defPct).toBeGreaterThan(0);
    expect(roleOf(unit("namhan_trong"))).toBe("drummer");
    expect(unit("nguyen_kycung").unitClass).toBe("cavalry");
    expect(roleOf(unit("nguyen_kycung"))).toBe("ranged");
    expect(unit("nguyen_thietky").unitClass).toBe("cavalry");
    expect(unit("nguyen_thietky").ability?.kind).toBe("charge");
    expect(unit("nguyen_khien").unitClass).toBe("shield");
    const kinds = Object.fromEntries(ch4Enemies.map((id) => [id, unit(id).levelSkill?.effect.kind]));
    expect(kinds).toEqual({
      namhan_thuy: "pierce",
      namhan_thuyen: "volley",
      namhan_trong: "tempo",
      nguyen_kycung: "volley",
      nguyen_thietky: "stun",
      nguyen_khien: "stoneskin",
      nguyen_vanho: "cleave",
      nguyen_nguyensoai: "cleave",
    });
  });

  it("makes the horse archer luong_cung's bow on a faster horse and the iron horse a heavier, slower rider", () => {
    const kc = unit("nguyen_kycung").stats;
    const cung = unit("luong_cung").stats;
    expect(kc.range).toBe(cung.range);
    expect(kc.atk).toBe(cung.atk);
    expect(kc.speed).toBeGreaterThan(cung.speed);
    const tk = unit("nguyen_thietky").stats;
    const ky = unit("duong_ky").stats;
    expect(tk.hp).toBeGreaterThan(ky.hp);
    expect(tk.speed).toBeLessThan(ky.speed);
  });

  it("gives every stage a Normal enemy level that never falls within the chapter", () => {
    const levels = ch4Stages.map((s) => s.enemyLevel ?? 0);
    expect(levels).toEqual([18, 19, 19, 20, 21, 22, 23, 24, 25, 25]); // ADR-0017: compressed to leave room for chapter 6
    for (const l of levels) expect(l).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < levels.length; i++) expect(levels[i], `stage ${i + 1}`).toBeGreaterThanOrEqual(levels[i - 1] as number);
  });

  it("pays more than chapter 3 and keeps rising", () => {
    const gold = ch4Stages.map((s) => s.goldReward);
    expect([...gold].sort((a, b) => a - b)).toEqual(gold);
    expect(gold[0]).toBeGreaterThan(content.stages.find((s) => s.id === "c3s10")!.goldReward);
  });

  it("gifts Ngo Quyen and sells Tran Hung Dao, both river heroes a little above chapter 3's", () => {
    const chapter = content.chapters?.find((ch) => ch.id === 4);
    expect(chapter?.heroIds).toEqual(ch4Heroes);
    expect(chapter?.giftHeroIds).toEqual(["ngoquyen"]);
    expect(chapter?.giftLevel).toBeGreaterThan(0);
    expect(chapter?.dropIds).toEqual(["thuyen_moi", "hoi_dien_hong", "mai_cheo", "mui_giao_sat"]);
    expect(content.heroes.ngoquyen).toMatchObject({ affinity: "river", price: 0, signatureSkillId: "coc_bach_dang" });
    expect(content.heroes.tranhungdao).toMatchObject({ affinity: "river", signatureSkillId: "hich_tuong_si" });
    expect(content.heroes.tranhungdao!.price).toBeGreaterThan(content.heroes.maithucloan!.price);
    expect(content.heroes.ngoquyen?.uniqueUnitIds).toEqual(["thuy_binh_thuyen_nhe", "linh_dong_coc"]);
    expect(content.heroes.tranhungdao?.uniqueUnitIds).toEqual(["sat_that", "thuy_binh_tran"]);
    const lybi = content.heroes.lybi!.stats;
    for (const id of ch4Heroes) {
      expect(heroChapter(content, id), id).toBe(4);
      const s = content.heroes[id]!.stats;
      expect(s.hp * s.atk, id).toBeGreaterThan(lybi.hp * lybi.atk);
    }
  });

  it("gives Coc Bach Dang a damage that slows and Hich tuong si an inspire", () => {
    expect(content.skills.coc_bach_dang?.effect).toMatchObject({
      kind: "damage",
      slow: { pct: 0.4, durationMs: 3000 },
    });
    expect(content.skills.hich_tuong_si?.effect).toEqual({
      kind: "inspire",
      hpPct: 0.2,
      healPct: 0.15,
      durationMs: 8000,
    });
    for (const id of ch4Signatures) expect(content.skills[id]?.signature, id).toBe(true);
  });

  it("gives every star unit its design role; the bot saves for linh_dong_coc and sat_that", () => {
    const tbn = unit("thuy_binh_thuyen_nhe");
    expect(tbn.heroId).toBe("ngoquyen");
    expect(roleOf(tbn)).toBe("melee");
    // charge, so its knockback fires
    expect(tbn.ability?.kind).toBe("charge");
    expect(tbn.levelSkill?.effect.kind).toBe("knockback");
    expect(tbn.cost).toBeLessThan(unit("danbinh").cost);
    expect(tbn.stats.speed).toBeGreaterThan(unit("danbinh").stats.speed);

    const ldc = unit("linh_dong_coc");
    expect(ldc).toMatchObject({ unitClass: "shield", heroId: "ngoquyen", cost: 45 });
    expect(roleOf(ldc)).toBe("guard");
    expect(ldc.stats.speed).toBeLessThan(unit("danbinh").stats.speed);
    expect(ldc.levelSkill?.effect.kind).toBe("reflect");

    const st = unit("sat_that");
    expect(st).toMatchObject({ heroId: "tranhungdao", cost: 45 });
    expect(roleOf(st)).toBe("melee");
    expect(st.levelSkill?.effect.kind).toBe("cleave");
    // a suicide squad: hits harder and dies sooner than the plain militia for its price
    expect(st.stats.atk).toBeGreaterThan(unit("danbinh").stats.atk * 2);
    expect(st.stats.hp).toBeLessThan(unit("danbinh").stats.hp);

    const tbt = unit("thuy_binh_tran");
    expect(tbt.heroId).toBe("tranhungdao");
    expect(roleOf(tbt)).toBe("reach");
    expect(tbt.levelSkill?.effect.kind).toBe("pierce");

    expect(dearestStar("ngoquyen")).toBe("linh_dong_coc");
    expect(dearestStar("tranhungdao")).toBe("sat_that");
  });

  it("adds 2 common skills, 2 items and 4 hero-gated cards", () => {
    for (const id of ch4Commons) expect(content.skills[id]?.signature, id).toBe(false);
    const tm = content.skills.thuyen_moi?.effect;
    expect(tm?.kind).toBe("wall");
    if (tm?.kind === "wall") expect(tm.baseHeal).toBeUndefined();
    expect(content.skills.hoi_dien_hong?.effect.kind).toBe("shield");
    expect(content.items.mai_cheo?.mods).toEqual([expect.objectContaining({ target: "units", stat: "speed" })]);
    expect(content.items.mui_giao_sat?.mods).toEqual([
      expect.objectContaining({ target: { unitClass: "spear" }, stat: "atk" }),
    ]);
    expect(content.cards.card_coc_bach_dang?.requires?.heroId).toBe("ngoquyen");
    expect(content.cards.card_linh_dong_coc?.requires?.heroId).toBe("ngoquyen");
    expect(content.cards.card_hich_tuong_si?.requires?.heroId).toBe("tranhungdao");
    expect(content.cards.card_sat_that?.requires?.heroId).toBe("tranhungdao");
    expect(content.cards.card_coc_bach_dang?.perLevel).toMatchObject({ target: { skillId: "coc_bach_dang" }, stat: "power" });
    expect(content.cards.card_hich_tuong_si?.perLevel).toMatchObject({ target: { skillId: "hich_tuong_si" }, stat: "power" });
    expect(content.cards.card_linh_dong_coc?.perLevel).toMatchObject({ target: { unitId: "linh_dong_coc" }, stat: "power" });
    expect(content.cards.card_sat_that?.perLevel).toMatchObject({ target: { unitId: "sat_that" }, stat: "power" });
    expect(content.cards.card_coc_bach_dang?.maxBonus).toEqual({ kind: "repeatSkill", skillId: "coc_bach_dang" });
    expect(content.cards.card_hich_tuong_si?.maxBonus).toEqual({ kind: "repeatSkill", skillId: "hich_tuong_si" });
    expect(content.cards.card_linh_dong_coc?.maxBonus).toEqual({ target: { unitId: "linh_dong_coc" }, stat: "hp", pct: 0.15 });
    expect(content.cards.card_sat_that?.maxBonus).toEqual({ target: { unitId: "sat_that" }, stat: "atk", pct: 0.15 });
  });
});

describe("chapter 4 content: every id is named, iconed and drawn", () => {
  const levelSkills = [...ch4Stars, ...ch4Enemies].map((id) => content.units[id]?.levelSkill?.id ?? id);
  const ids = [
    ...ch4Heroes, ...ch4Stars, ...ch4Enemies, ...ch4Skills, ...ch4Items, ...ch4Cards,
    ...ch4Stages.map((s) => s.id), ...levelSkills,
  ];

  it("names every id in vi.json, by the textbook", () => {
    for (const id of ids) expect(table[id], id).toBeTruthy();
    expect(table["ui.chapter.4"]).toBe("Chương 4 · Ngô Quyền");
    for (const id of ch4Heroes) expect(table[`ui.short.${id}`], id).toBeTruthy();
    for (const id of ids) {
      expect(table[id], id).not.toMatch(/Trung Quốc|Mông Cổ/);
    }
    // a single river affinity (design §4.2): nothing about Tran Hung Dao says plain
    for (const [key, text] of Object.entries(table)) {
      if (key.includes("tranhungdao")) expect(text, key).not.toMatch(/đồng bằng/i);
    }
  });

  it("gives every skill and item a dedicated pictogram", () => {
    for (const id of [...ch4Skills, ...ch4Items]) expect(hasIcon(id), id).toBe(true);
  });

  it("has full-body art for every chapter 4 character", () => {
    for (const id of WITH_ART) {
      expect(ART_MANIFEST[id]?.ext, id).toBe("png");
      expect(artRequestFor(id).kind, id).toBe("file");
    }
  });

  it("rigs no chapter 4 character yet (rig-lite until the part sheets are imported)", () => {
    for (const id of WITH_ART) expect(RIG_MANIFEST[id], id).toBeUndefined();
  });
});
