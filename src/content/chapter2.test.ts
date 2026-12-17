import { describe, expect, it } from "vitest";
import vi from "../i18n/vi.json";
import { content } from "./index";
import { ART_MANIFEST, RIG_MANIFEST } from "../art/manifest";
import { artRequestFor } from "../art/loadArt";
import { hasIcon } from "../art/icons";
import { campaignStages, heroChapter } from "../core/campaign";

const table = vi as Record<string, string>;
const ch2Stages = content.stages.filter((s) => s.chapter === 2);
const ch2Heroes = ["haibatrung", "batrieu"];
const ch2Stars = ["nu_binh", "voi_me_linh", "nghia_binh_cuu_chan", "cung_no_nui"];
const ch2Enemies = ["han_kich", "han_no", "han_khien", "han_ky", "han_thuy", "han_quansai", "han_hieuuy", "han_thaithu"];
const ch2Skills = ["hich_me_linh", "voi_xung_tran", "hoa_cong", "khi_the"];
const ch2Items = ["khien_lim", "vong_ngoc"];
const ch2Cards = ["card_hich_me_linh", "card_voi_xung_tran", "card_voi_me_linh", "card_cung_no_nui"];

/** Every chapter 2 character has full-body art (assets/incoming); no part sheets yet. */
const WITH_ART = [...ch2Heroes, ...ch2Stars, ...ch2Enemies];

describe("chapter 2 content (chapters-2-5 design §2)", () => {
  it("has 10 stages, the 10th a boss stage with 2 missions", () => {
    expect(ch2Stages.map((s) => s.id)).toEqual(Array.from({ length: 10 }, (_, i) => `c2s${i + 1}`));
    expect(ch2Stages.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const boss = ch2Stages[9]!;
    expect(boss.boss).toBe(true);
    expect(boss.bossId).toBe("han_thaithu");
    expect(boss.missions).toBe(2);
    expect(ch2Stages.slice(0, 9).every((s) => !s.boss && s.missions === 1)).toBe(true);
  });

  it("uses the design's terrains (village, plain, mountain, river), river included", () => {
    expect(new Set(ch2Stages.map((s) => s.terrain))).toEqual(new Set(["village", "plain", "mountain", "river"]));
    // each chapter 2 hero gets stages on their own terrain
    expect(ch2Stages.filter((s) => s.terrain === "plain").length).toBeGreaterThanOrEqual(3);
    expect(ch2Stages.filter((s) => s.terrain === "mountain").length).toBeGreaterThanOrEqual(3);
  });

  it("fields the Han army: 6 troops, an elite and a boss, only on chapter 2 stages", () => {
    for (const id of ch2Enemies) expect(content.units[id]?.side, id).toBe("enemy");
    expect(content.units.han_hieuuy?.elite).toBe(true);
    expect(content.units.han_thaithu?.boss).toBe(true);
    const pooled = new Set(ch2Stages.flatMap((s) => s.enemyPool));
    expect([...pooled].sort()).toEqual(ch2Enemies.slice(0, 6).sort());
    for (const s of ch2Stages) expect(s.eliteId).toBe("han_hieuuy");
    for (const s of content.stages.filter((st) => st.chapter === 1)) {
      expect(s.enemyPool.some((id) => id.startsWith("han_")), s.id).toBe(false);
    }
  });

  it("gives every stage an enemy level that never falls across the campaign (ADR-0012)", () => {
    // chapters 1-2 only: chapter 3 overlaps chapter 2 by rule (ADR-0015), and plan Task 7
    // replaces this check with the rule itself (levels.test.ts)
    const levels = campaignStages(content).filter((s) => s.chapter <= 2).map((s) => s.enemyLevel ?? 0);
    // Normal at 3 or more, so Easy (-2) has a level to give on every stage
    for (const l of levels) expect(l).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < levels.length; i++) expect(levels[i], `stage ${i + 1}`).toBeGreaterThanOrEqual(levels[i - 1] as number);
    // the whole campaign climbs, and chapter 2 opens where chapter 1 ends
    expect(levels[levels.length - 1]).toBeGreaterThan((levels[0] as number) + 15);
    expect(ch2Stages[0]?.enemyLevel).toBeGreaterThanOrEqual(content.stages.find((s) => s.id === "c1s10")?.enemyLevel ?? 0);
  });

  it("pays more than chapter 1 and keeps rising", () => {
    const gold = ch2Stages.map((s) => s.goldReward);
    expect([...gold].sort((a, b) => a - b)).toEqual(gold);
    const ch1Last = content.stages.find((s) => s.id === "c1s10")!.goldReward;
    expect(gold[0]).toBeGreaterThan(ch1Last);
  });

  it("gifts Hai Ba Trung (plain) and sells Ba Trieu (mountain), each with 2 star units and a signature skill", () => {
    const chapter = content.chapters?.find((ch) => ch.id === 2);
    expect(chapter?.giftHeroIds).toEqual(["haibatrung"]);
    expect(chapter?.heroIds).toEqual(ch2Heroes);
    expect(content.heroes.haibatrung).toMatchObject({ affinity: "plain", price: 0, signatureSkillId: "hich_me_linh" });
    expect(content.heroes.batrieu).toMatchObject({ affinity: "mountain", signatureSkillId: "voi_xung_tran" });
    expect(content.heroes.batrieu?.price).toBeGreaterThan(0);
    expect(content.heroes.haibatrung?.uniqueUnitIds).toEqual(["nu_binh", "voi_me_linh"]);
    expect(content.heroes.batrieu?.uniqueUnitIds).toEqual(["nghia_binh_cuu_chan", "cung_no_nui"]);
    for (const id of ch2Heroes) expect(heroChapter(content, id)).toBe(2);
    expect(content.skills.hich_me_linh?.effect.kind).toBe("rally");
    expect(content.skills.voi_xung_tran?.effect.kind).toBe("trample");
  });

  it("gives every star unit its design role", () => {
    expect(content.units.nu_binh).toMatchObject({ unitClass: "infantry", heroId: "haibatrung" });
    expect(content.units.voi_me_linh).toMatchObject({ unitClass: "cavalry", heroId: "haibatrung" });
    expect(content.units.voi_me_linh?.ability?.kind).toBe("charge");
    expect(content.units.nghia_binh_cuu_chan).toMatchObject({ unitClass: "spear", heroId: "batrieu" });
    expect(content.units.cung_no_nui).toMatchObject({ unitClass: "archer", heroId: "batrieu" });
    // fast and cheap, as the design asks
    expect(content.units.nu_binh!.stats.speed).toBeGreaterThan(content.units.danbinh!.stats.speed);
  });

  it("adds 2 common skills, 2 items and 4 hero-gated cards", () => {
    for (const id of ["hoa_cong", "khi_the"]) expect(content.skills[id]?.signature, id).toBe(false);
    for (const id of ch2Items) expect(content.items[id], id).toBeDefined();
    for (const id of ch2Cards) expect(ch2Heroes).toContain(content.cards[id]?.requires?.heroId);
  });
});

describe("chapter 2 content: every id is named, iconed and drawn (or falls back)", () => {
  const ids = [...ch2Heroes, ...ch2Stars, ...ch2Enemies, ...ch2Skills, ...ch2Items, ...ch2Cards, ...ch2Stages.map((s) => s.id)];

  it("names every id in vi.json", () => {
    for (const id of ids) expect(table[id], id).toBeTruthy();
    expect(table["ui.chapter.2"]).toBeTruthy();
  });

  it("gives every skill and item a dedicated pictogram", () => {
    for (const id of [...ch2Skills, ...ch2Items]) expect(hasIcon(id), id).toBe(true);
  });

  it("has full-body art for every character the art pack shipped", () => {
    for (const id of WITH_ART) expect(ART_MANIFEST[id]?.ext, id).toBe("png");
  });

  it("rigs every chapter 2 character from its part sheet, the riders and the war elephant included", () => {
    for (const id of WITH_ART) {
      expect(artRequestFor(id).kind, id).toBe("file");
      expect(RIG_MANIFEST[id], id).toBeDefined();
    }
    // the two heroes on elephants and the Han horseman use the rider template
    for (const id of ["haibatrung", "batrieu", "han_ky"]) expect(RIG_MANIFEST[id]?.template, id).toBe("rider");
    expect(RIG_MANIFEST.voi_me_linh?.template).toBe("quadruped");
  });
});
