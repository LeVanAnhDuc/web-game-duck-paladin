import { describe, expect, it } from "vitest";
import vi from "../i18n/vi.json";
import { content } from "./index";
import { POOLS } from "./chapter5/stages";
import { ART_MANIFEST, RIG_MANIFEST } from "../art/manifest";
import { artRequestFor } from "../art/loadArt";
import { hasIcon } from "../art/icons";
import { heroChapter } from "../core/campaign";
import { roleOf } from "../core/levelSkills";
import { BARRIER_OFFSET } from "../core/balance";
import type { UnitDef } from "../core/types";

const table = vi as Record<string, string>;
const ch5Stages = content.stages.filter((s) => s.chapter === 5);
const ch5Heroes = ["quangtrung", "leloi"];
const ch5Stars = ["tayson_vong", "voi_tayson", "nghia_quan_lamson", "hoa_ho"];
const ming = ["minh_giao", "minh_hoathuong", "minh_tuongtrong"];
const qing = ["thanh_ky", "thanh_khienmay", "thanh_phao"];
const ch5Enemies = [...ming, ...qing, "thanh_dedoc", "thanh_tongdoc"];
const ch5Signatures = ["than_toc", "lam_son_tu_nghia"];
const ch5Commons = ["hoa_phao", "an_tet_som"];
const ch5Skills = [...ch5Signatures, ...ch5Commons];
const ch5Items = ["guom_thuan_thien", "co_lenh"];
const ch5Cards = ["card_than_toc", "card_lam_son_tu_nghia", "card_voi_tayson", "card_hoa_ho"];

/** Every chapter 5 character has full-body art and no part sheet yet (rig-lite, design §7.1). */
const WITH_ART = [...ch5Heroes, ...ch5Stars, ...ch5Enemies];

const unit = (id: string): UnitDef => content.units[id] as UnitDef;
/** The hero's dearest ★ unit, the one the bot saves for (tie: earlier in uniqueUnitIds). */
const dearestStar = (heroId: string): string => {
  const ids = content.heroes[heroId]?.uniqueUnitIds ?? [];
  return ids.reduce((best, id) => (unit(id).cost > unit(best).cost ? id : best), ids[0] as string);
};

describe("chapter 5 content (chapters-4-5 design §5, FR-62)", () => {
  it("has 10 stages, the 10th a boss stage with 2 missions", () => {
    expect(ch5Stages.map((s) => s.id)).toEqual(Array.from({ length: 10 }, (_, i) => `c5s${i + 1}`));
    expect(ch5Stages.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const boss = ch5Stages[9]!;
    expect(boss.boss).toBe(true);
    expect(boss.bossId).toBe("thanh_tongdoc");
    expect(boss.missions).toBe(2);
    expect(ch5Stages.slice(0, 9).every((s) => !s.boss && s.missions === 1)).toBe(true);
  });

  it("uses the design's terrains", () => {
    expect(ch5Stages.map((s) => s.terrain)).toEqual([
      "plain", "mountain", "village", "citadel", "plain",
      "mountain", "village", "citadel", "mountain", "plain",
    ]);
  });

  it("fights the Ming first and the Qing from 5-4, in historical order", () => {
    for (const s of ch5Stages.slice(0, 3)) {
      for (const id of s.enemyPool) expect(ming, `${s.id} ${id}`).toContain(id);
    }
    for (const s of ch5Stages.slice(3)) {
      expect(s.enemyPool.some((id) => qing.includes(id)), s.id).toBe(true);
    }
    // a ranged threat from the first stage (owner ruling 2026-12-21): melee-only pools read ~100%
    for (const [i, s] of ch5Stages.entries()) {
      expect(POOLS[i]!.some((id) => roleOf(unit(id)) === "ranged"), s.id).toBe(true);
    }
    // the riders and rattan shields first, the guns from 5-5
    expect(ch5Stages[3]!.enemyPool).toContain("thanh_ky");
    expect(ch5Stages[3]!.enemyPool).toContain("thanh_khienmay");
    for (const s of ch5Stages.slice(0, 4)) expect(s.enemyPool, s.id).not.toContain("thanh_phao");
    expect(ch5Stages[4]!.enemyPool).toContain("thanh_phao");
    // 5-8 to 5-10 lean Qing
    for (const s of ch5Stages.slice(7)) {
      const q = s.enemyPool.filter((id) => qing.includes(id)).length;
      expect(q * 2, s.id).toBeGreaterThan(s.enemyPool.length);
    }
    const pooled = new Set(ch5Stages.flatMap((s) => s.enemyPool));
    expect([...pooled].sort()).toEqual([...ming, ...qing].sort());
    for (const s of ch5Stages) expect(s.eliteId).toBe("thanh_dedoc");
    for (const s of content.stages.filter((st) => st.chapter !== 5)) {
      expect(s.enemyPool.some((id) => ch5Enemies.includes(id)), s.id).toBe(false);
      expect(ch5Enemies, s.id).not.toContain(s.eliteId);
      if (s.bossId) expect(ch5Enemies, s.id).not.toContain(s.bossId);
    }
  });

  it("fields the Ming and Qing armies with the design's classes, abilities and level skills", () => {
    for (const id of ch5Enemies) expect(unit(id).side, id).toBe("enemy");
    expect(unit("thanh_dedoc").elite).toBe(true);
    expect(unit("thanh_tongdoc").boss).toBe(true);
    expect(unit("minh_giao").unitClass).toBe("spear");
    expect(unit("minh_hoathuong").unitClass).toBe("archer");
    expect(roleOf(unit("minh_hoathuong"))).toBe("ranged");
    expect(unit("minh_tuongtrong").ability).toMatchObject({ kind: "aura", stat: "atk" });
    const drum = unit("minh_tuongtrong").ability;
    if (drum?.kind === "aura") expect(drum.defPct).toBeGreaterThan(0);
    expect(roleOf(unit("minh_tuongtrong"))).toBe("drummer");
    expect(unit("thanh_ky").unitClass).toBe("cavalry");
    expect(unit("thanh_ky").ability?.kind).toBe("charge");
    expect(unit("thanh_khienmay").unitClass).toBe("shield");
    expect(unit("thanh_phao").unitClass).toBe("archer");
    expect(unit("thanh_phao").ability?.kind).toBe("splash");
    const kinds = Object.fromEntries(ch5Enemies.map((id) => [id, unit(id).levelSkill?.effect.kind]));
    expect(kinds).toEqual({
      minh_giao: "pierce",
      minh_hoathuong: "volley",
      minh_tuongtrong: "tempo",
      thanh_ky: "knockback",
      thanh_khienmay: "reflect",
      thanh_phao: "volley",
      thanh_dedoc: "cleave",
      thanh_tongdoc: "cleave",
    });
  });

  it("makes the fire lance a heavy bow of luong_cung's reach and the gun outrange every player unit", () => {
    const ht = unit("minh_hoathuong").stats;
    const cung = unit("luong_cung").stats;
    expect(ht.range).toBe(cung.range);
    expect(ht.atk).toBeGreaterThan(cung.atk);
    expect(ht.atkIntervalMs).toBeGreaterThan(cung.atkIntervalMs);
    const phao = unit("thanh_phao").stats;
    const playerMax = Math.max(...Object.values(content.units).filter((u) => u.side === "player").map((u) => u.stats.range));
    expect(phao.range).toBeGreaterThan(playerMax);
    expect(phao.speed).toBeLessThan(unit("luong_mayda").stats.speed);
  });

  it("gives every stage a Normal enemy level that never falls and never passes 30 (ADR-0015)", () => {
    const levels = ch5Stages.map((s) => s.enemyLevel ?? 0);
    expect(levels).toEqual([22, 22, 23, 23, 25, 25, 26, 27, 27, 28]); // ADR-0017 curve; 5-4 at 23 from the chapter 6 balance pass
    for (const l of levels) {
      expect(l).toBeGreaterThanOrEqual(3);
      expect(l).toBeLessThanOrEqual(30);
    }
    for (let i = 1; i < levels.length; i++) expect(levels[i], `stage ${i + 1}`).toBeGreaterThanOrEqual(levels[i - 1] as number);
  });

  it("pays more than chapter 4 and keeps rising", () => {
    const gold = ch5Stages.map((s) => s.goldReward);
    expect([...gold].sort((a, b) => a - b)).toEqual(gold);
    expect(gold[0]).toBeGreaterThan(content.stages.find((s) => s.id === "c4s10")!.goldReward);
  });

  it("gifts Quang Trung and sells Le Loi, both a little above chapter 4's", () => {
    const chapter = content.chapters?.find((ch) => ch.id === 5);
    expect(chapter?.heroIds).toEqual(ch5Heroes);
    expect(chapter?.giftHeroIds).toEqual(["quangtrung"]);
    expect(chapter?.giftLevel).toBeGreaterThan(0);
    expect(chapter?.dropIds).toEqual(["hoa_phao", "an_tet_som", "guom_thuan_thien", "co_lenh"]);
    expect(content.heroes.quangtrung).toMatchObject({ affinity: "plain", price: 0, signatureSkillId: "than_toc" });
    expect(content.heroes.leloi).toMatchObject({ affinity: "mountain", signatureSkillId: "lam_son_tu_nghia" });
    expect(content.heroes.leloi!.price).toBeGreaterThan(content.heroes.tranhungdao!.price);
    expect(content.heroes.quangtrung?.uniqueUnitIds).toEqual(["tayson_vong", "voi_tayson"]);
    expect(content.heroes.leloi?.uniqueUnitIds).toEqual(["nghia_quan_lamson", "hoa_ho"]);
    const nq = content.heroes.ngoquyen!.stats;
    for (const id of ch5Heroes) {
      expect(heroChapter(content, id), id).toBe(5);
      const s = content.heroes[id]!.stats;
      expect(s.hp * s.atk, id).toBeGreaterThan(nq.hp * nq.atk);
    }
  });

  it("gives Than toc a rush and Lam Son tu nghia an ambush ahead of the hero", () => {
    expect(content.skills.than_toc?.effect).toEqual({ kind: "haste", pct: 0.6, durationMs: 6000, summonCdPct: 1 });
    expect(content.skills.lam_son_tu_nghia?.effect).toMatchObject({
      kind: "summon",
      unitId: "nghia_quan_lamson",
      count: 3,
      offset: 160,
    });
    for (const id of ch5Signatures) expect(content.skills[id]?.signature, id).toBe(true);
  });

  it("gives every star unit its design role; the bot saves for voi_tayson and hoa_ho", () => {
    const tv = unit("tayson_vong");
    expect(tv.heroId).toBe("quangtrung");
    expect(roleOf(tv)).toBe("melee");
    expect(tv.levelSkill?.effect.kind).toBe("stoneskin");
    expect(tv.cost).toBeLessThan(unit("danbinh").cost);
    expect(tv.stats.speed).toBeGreaterThan(unit("danbinh").stats.speed);
    // the cheap stream must reach the enemy gate from the barrier: at range 59 Quang Trung's
    // floor read 0% at 5-5, at 60 98% (design §6.5, balance-sim.md lần 8)
    expect(tv.stats.range).toBeGreaterThanOrEqual(BARRIER_OFFSET);

    const voi = unit("voi_tayson");
    expect(voi).toMatchObject({ unitClass: "cavalry", heroId: "quangtrung" });
    expect(voi.ability?.kind).toBe("charge");
    expect(voi.levelSkill?.effect.kind).toBe("stun");
    // heavier than Hai Ba Trung's elephant
    expect(voi.stats.hp).toBeGreaterThan(unit("voi_me_linh").stats.hp);

    const nq = unit("nghia_quan_lamson");
    expect(nq.heroId).toBe("leloi");
    expect(roleOf(nq)).toBe("reach");
    expect(nq.levelSkill?.effect.kind).toBe("crowd");
    expect(nq.cost).toBeLessThan(unit("danbinh").cost);

    const hh = unit("hoa_ho");
    expect(hh.heroId).toBe("leloi");
    expect(roleOf(hh)).toBe("ranged");
    expect(hh.ability?.kind).toBe("splash");
    expect(hh.levelSkill?.effect.kind).toBe("pierce");
    // a fire lance: shorter than a bow
    expect(hh.stats.range).toBeLessThan(unit("cungthu").stats.range);

    expect(dearestStar("quangtrung")).toBe("voi_tayson");
    expect(dearestStar("leloi")).toBe("hoa_ho");
  });

  it("adds 2 common skills, 2 items and 4 hero-gated cards", () => {
    for (const id of ch5Commons) expect(content.skills[id]?.signature, id).toBe(false);
    const hp = content.skills.hoa_phao?.effect;
    const sam = content.skills.sam_set?.effect;
    expect(hp?.kind).toBe("damage");
    if (hp?.kind === "damage" && sam?.kind === "damage") expect(hp.offset).toBeGreaterThan(sam.offset);
    const tet = content.skills.an_tet_som?.effect;
    const hoi = content.skills.hoi_mau?.effect;
    expect(tet?.kind).toBe("heal");
    if (tet?.kind === "heal" && hoi?.kind === "heal") expect(tet.amount).toBeGreaterThan(hoi.amount);
    expect(content.items.guom_thuan_thien).toMatchObject({
      mods: [{ target: "hero", stat: "atk", pct: 0.2 }],
      plusPct: 0.03,
    });
    expect(content.items.co_lenh?.mods).toEqual([expect.objectContaining({ target: "economy", stat: "unitCooldown" })]);
    expect(content.items.co_lenh!.mods[0]!.pct).toBeLessThan(0);
    expect(content.cards.card_than_toc?.requires?.heroId).toBe("quangtrung");
    expect(content.cards.card_voi_tayson?.requires?.heroId).toBe("quangtrung");
    expect(content.cards.card_lam_son_tu_nghia?.requires?.heroId).toBe("leloi");
    expect(content.cards.card_hoa_ho?.requires?.heroId).toBe("leloi");
    expect(content.cards.card_than_toc?.perLevel).toMatchObject({ target: { skillId: "than_toc" }, stat: "power" });
    expect(content.cards.card_lam_son_tu_nghia?.perLevel).toMatchObject({ target: { skillId: "lam_son_tu_nghia" }, stat: "power" });
    expect(content.cards.card_voi_tayson?.perLevel).toMatchObject({ target: { unitId: "voi_tayson" }, stat: "power" });
    expect(content.cards.card_hoa_ho?.perLevel).toMatchObject({ target: { unitId: "hoa_ho" }, stat: "power" });
    // a second rush equals the first under "take the larger", so the max card adds power instead
    expect(content.cards.card_than_toc?.maxBonus).toMatchObject({ target: { skillId: "than_toc" }, stat: "power" });
    expect(content.cards.card_lam_son_tu_nghia?.maxBonus).toEqual({ kind: "repeatSkill", skillId: "lam_son_tu_nghia" });
    expect(content.cards.card_voi_tayson?.maxBonus).toEqual({ target: { unitId: "voi_tayson" }, stat: "hp", pct: 0.15 });
    expect(content.cards.card_hoa_ho?.maxBonus).toEqual({ kind: "pierce", pct: 0.15 });
  });
});

describe("chapter 5 content: every id is named, iconed and drawn", () => {
  const levelSkills = [...ch5Stars, ...ch5Enemies].map((id) => content.units[id]?.levelSkill?.id ?? id);
  const ids = [
    ...ch5Heroes, ...ch5Stars, ...ch5Enemies, ...ch5Skills, ...ch5Items, ...ch5Cards,
    ...ch5Stages.map((s) => s.id), ...levelSkills,
  ];

  it("names every id in vi.json, by the textbook", () => {
    for (const id of ids) expect(table[id], id).toBeTruthy();
    expect(table["ui.chapter.5"]).toBe("Chương 5 · Quang Trung");
    for (const id of ch5Heroes) expect(table[`ui.short.${id}`], id).toBeTruthy();
    for (const id of ids) expect(table[id], id).not.toMatch(/Trung Quốc/);
  });

  it("gives every skill and item a dedicated pictogram", () => {
    for (const id of [...ch5Skills, ...ch5Items]) expect(hasIcon(id), id).toBe(true);
  });

  it("has full-body art for every chapter 5 character", () => {
    for (const id of WITH_ART) {
      expect(ART_MANIFEST[id]?.ext, id).toBe("png");
      expect(artRequestFor(id).kind, id).toBe("file");
    }
  });

  it("rigs no chapter 5 character yet (rig-lite until the part sheets are imported)", () => {
    for (const id of WITH_ART) expect(RIG_MANIFEST[id], id).toBeUndefined();
  });
});
