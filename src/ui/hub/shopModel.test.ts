import { describe, expect, it } from "vitest";
import { content } from "../../content";
import { LEVEL } from "../../core/balance";
import { buyGear, newProfile, type Profile } from "../../core/profile";
import { levelPrice } from "../../core/stats";
import { barracksLevel, barracksModel, entryLine, filterBarracks, paginate, pickInList, shopBuy, shopModel, type ShopEntry } from "./shopModel";

const fresh = (gold = 0): Profile => ({ ...newProfile(content), gold });
const find = (list: ShopEntry[], id: string): ShopEntry => {
  const e = list.find((x) => x.id === id);
  if (!e) throw new Error(`no entry ${id}`);
  return e;
};

describe("shopModel", () => {
  it("fresh profile: Dân binh owned, other common units buy or poor by gold", () => {
    const m = shopModel(fresh(220), content);
    expect(find(m.units, "danbinh").state).toBe("owned");
    expect(find(m.units, "giaobinh")).toMatchObject({ price: 200, state: "buy" });
    expect(find(m.units, "cungthu")).toMatchObject({ price: 250, state: "poor", shortBy: 30 });
    expect(find(m.units, "giaobinh").shortBy).toBeUndefined();
  });

  it("lists common units only (★ units come with their hero)", () => {
    const ids = shopModel(fresh(), content).units.map((u) => u.id);
    expect(ids).not.toContain("ngua_sat");
    expect(ids).not.toContain("voi_chin_nga");
    expect(ids).toContain("trongdong");
  });

  it("Sơn Tinh is poor with the right shortBy, and names the ★ units he brings", () => {
    const m = shopModel(fresh(1000), content);
    const son = find(m.heroes, "sontinh");
    expect(son).toMatchObject({ price: 1500, state: "poor", shortBy: 500 });
    expect(son.grants).toEqual(["voi_chin_nga", "son_binh"]);
    expect(find(m.heroes, "giong").state).toBe("owned");
  });

  it("never lists a ★ skill; gear shows the owned count and can be bought again", () => {
    let p = fresh(10_000);
    const r = buyGear(p, content, "skill", "hoi_mau");
    if (!r.ok) throw new Error(r.reason);
    p = r.profile;
    const m = shopModel(p, content);
    const ids = m.skills.map((s) => s.id);
    expect(ids).not.toContain("nho_tre");
    expect(ids).not.toContain("doi_non");
    expect(find(m.skills, "hoi_mau")).toMatchObject({ state: "buy", owned: 1, price: 300 });
    expect(find(m.items, "giap_sat")).toMatchObject({ state: "buy", owned: 0 });
  });

  it("a unit with no unlock price that is not owned is locked", () => {
    const p = fresh(10_000);
    delete p.units.danbinh;
    expect(find(shopModel(p, content).units, "danbinh").state).toBe("locked");
  });
});

describe("shopBuy", () => {
  it("unlocks a unit and takes the gold", () => {
    const p = fresh(300);
    const r = shopBuy(p, content, find(shopModel(p, content).units, "giaobinh"));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.profile.units.giaobinh).toEqual({ level: 1 });
      expect(r.profile.gold).toBe(100);
    }
  });

  it("buying Sơn Tinh grants his ★ units", () => {
    const p = fresh(2000);
    const r = shopBuy(p, content, find(shopModel(p, content).heroes, "sontinh"));
    expect(r.ok && r.profile.units.voi_chin_nga && r.profile.units.son_binh).toBeTruthy();
  });

  it("buys gear at +0 and refuses with a message key when gold is short", () => {
    const p = fresh(350);
    const ok = shopBuy(p, content, find(shopModel(p, content).skills, "hoi_mau"));
    expect(ok.ok && ok.profile.gear[0]).toMatchObject({ kind: "skill", defId: "hoi_mau", plus: 0 });
    const bad = shopBuy(p, content, find(shopModel(p, content).skills, "sam_set"));
    expect(bad).toMatchObject({ ok: false, reason: "insufficientGold", messageKey: "ui.shop.error.insufficientGold" });
  });

  it("a ★ skill is refused by core", () => {
    const p = fresh(10_000);
    const r = shopBuy(p, content, { kind: "skill", id: "nho_tre" });
    expect(r).toMatchObject({ ok: false, reason: "invalid" });
  });
});

describe("barracksModel", () => {
  it("lists owned heroes and owned units, ★ included", () => {
    const m = barracksModel(fresh(), content);
    expect(m.heroes.map((h) => h.id)).toEqual(["giong"]);
    expect(m.units.map((u) => u.id).sort()).toEqual(["danbinh", "doi_tre", "ngua_sat"]);
    expect(m.units.find((u) => u.id === "ngua_sat")?.heroId).toBe("giong");
  });

  it("next price is levelPrice and next stats are higher", () => {
    const m = barracksModel(fresh(), content);
    const dan = m.units.find((u) => u.id === "danbinh");
    expect(dan).toBeDefined();
    if (!dan) return;
    expect(dan.level).toBe(1);
    expect(dan.nextPrice).toBe(levelPrice(20, 1));
    expect(dan.maxed).toBe(false);
    expect(dan.statsNext && dan.statsNext.hp > dan.statsNow.hp).toBe(true);
    expect(dan.statsNext && dan.statsNext.atk > dan.statsNow.atk).toBe(true);
    const hero = m.heroes[0];
    expect(hero?.nextPrice).toBe(levelPrice(80, 1));
  });

  it("level 20 is maxed with no next price or stats", () => {
    const p = fresh();
    (p.units.danbinh as { level: number }).level = LEVEL.max;
    const dan = barracksModel(p, content).units.find((u) => u.id === "danbinh");
    expect(dan).toMatchObject({ level: 20, maxed: true, nextPrice: null, statsNext: null });
  });

  it("marks what the gold cannot pay for", () => {
    const dan = barracksModel(fresh(5), content).units.find((u) => u.id === "danbinh");
    expect(dan).toMatchObject({ affordable: false, shortBy: 15 });
  });
});

describe("barracksLevel", () => {
  it("levels a unit through core and reports refusals", () => {
    const ok = barracksLevel(fresh(100), content, "unit", "danbinh");
    expect(ok.ok && ok.profile.units.danbinh?.level).toBe(2);
    const poor = barracksLevel(fresh(0), content, "hero", "giong");
    expect(poor).toMatchObject({ ok: false, messageKey: "ui.shop.error.insufficientGold" });
  });
});

describe("paginate", () => {
  it("clamps the page and slices", () => {
    const list = [1, 2, 3, 4, 5];
    expect(paginate(list, 0, 2)).toEqual({ items: [1, 2], page: 0, pages: 3 });
    expect(paginate(list, 9, 2)).toEqual({ items: [5], page: 2, pages: 3 });
    expect(paginate([], 3, 2)).toEqual({ items: [], page: 0, pages: 1 });
  });
});

describe("filterBarracks (FR-42)", () => {
  const owned = (): Profile => {
    const p = fresh(0);
    p.heroes = { giong: { level: 1 }, sontinh: { level: 7 } };
    p.units = { danbinh: { level: 1 }, giaobinh: { level: 12 }, ngua_sat: { level: 1 } };
    return p;
  };

  it("all = heroes then units; heroes and units alone", () => {
    const m = barracksModel(owned(), content);
    expect(filterBarracks(m, "all").map((e) => e.id)).toEqual([...m.heroes, ...m.units].map((e) => e.id));
    expect(filterBarracks(m, "heroes").map((e) => e.id)).toEqual(["giong", "sontinh"]);
    expect(filterBarracks(m, "units").every((e) => e.kind === "unit")).toBe(true);
    expect(filterBarracks(m, "units").map((e) => e.id)).toContain("ngua_sat");
  });

  it("keeps the selection when it is in the list, else falls back to the first", () => {
    const units = filterBarracks(barracksModel(owned(), content), "units");
    expect(pickInList(units, { kind: "unit", id: "giaobinh" })?.id).toBe("giaobinh");
    expect(pickInList(units, { kind: "hero", id: "giong" })?.id).toBe(units[0]?.id);
    expect(pickInList([], null)).toBeNull();
  });

  it("a page past the end of a shorter filtered list is clamped back into range", () => {
    const heroes = filterBarracks(barracksModel(owned(), content), "heroes");
    expect(paginate(heroes, 3, 15)).toMatchObject({ page: 0, pages: 1 });
  });
});

describe("entryLine", () => {
  it("describes units by role and cost, gear by effect", () => {
    const p = fresh();
    const m = shopModel(p, content);
    expect(entryLine(content, find(m.units, "cungthu"))).toContain("30");
    expect(entryLine(content, find(m.units, "thaylang"))).toContain("hồi 6 máu");
    expect(entryLine(content, find(m.units, "trongdong"))).toContain("+15% công");
    expect(entryLine(content, find(m.items, "giap_sat"))).toContain("15%");
    expect(entryLine(content, find(m.skills, "hoi_mau"))).toContain("150");
    expect(entryLine(content, find(m.heroes, "sontinh"))).toContain("Voi chín ngà");
  });
});
