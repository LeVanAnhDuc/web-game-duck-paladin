import { LEVEL } from "../../core/balance";
import {
  buyGear,
  buyHero,
  levelHero,
  levelUnit,
  unlockUnit,
  type Fail,
  type Profile,
  type Result,
} from "../../core/profile";
import { levelPrice, resolveStats } from "../../core/stats";
import type { CombatStats, ContentIndex } from "../../core/types";
import { t, tf } from "../../i18n";
import { modifierText } from "../cardText";
import { skillEffectText } from "../gearInfo";

export type ShopKind = "hero" | "unit" | "skill" | "item";
export type ShopState = "buy" | "owned" | "locked" | "poor";

/** One card in the shop. */
export interface ShopEntry {
  kind: ShopKind;
  id: string;
  price: number;
  state: ShopState;
  /** Gold still missing, only when `state` is 'poor'. */
  shortBy?: number;
  /** Gear: copies already owned (each copy is its own piece). */
  owned?: number;
  /** Gear: highest forge level among the owned copies, only when above +0. */
  bestPlus?: number;
  /** Hero: the ★ units buying him also grants. */
  grants?: string[];
}

export interface ShopModel {
  heroes: ShopEntry[];
  units: ShopEntry[];
  skills: ShopEntry[];
  items: ShopEntry[];
}

export const SHOP_SECTIONS = ["heroes", "units", "skills", "items"] as const;
export type ShopSection = (typeof SHOP_SECTIONS)[number];

function priced(gold: number, price: number): Pick<ShopEntry, "state" | "shortBy"> {
  return gold >= price ? { state: "buy" } : { state: "poor", shortBy: price - gold };
}

/**
 * What the shop sells, in content order: heroes, common units (★ units only come with
 * their hero), common skills (★ skills are never sold) and items, gear at +0.
 */
export function shopModel(profile: Profile, c: ContentIndex): ShopModel {
  const gold = profile.gold;
  const heroes: ShopEntry[] = Object.values(c.heroes).map((h) => ({
    kind: "hero",
    id: h.id,
    price: h.price,
    grants: [...h.uniqueUnitIds],
    ...(profile.heroes[h.id] ? { state: "owned" as const } : priced(gold, h.price)),
  }));
  const units: ShopEntry[] = Object.values(c.units)
    .filter((u) => u.side === "player" && u.heroId === undefined)
    .map((u) => {
      const price = u.unlockPrice ?? 0;
      if (profile.units[u.id]) return { kind: "unit", id: u.id, price, state: "owned" };
      if (u.unlockPrice === undefined) return { kind: "unit", id: u.id, price, state: "locked" };
      return { kind: "unit", id: u.id, price, ...priced(gold, price) };
    });
  const copies = (kind: "skill" | "item", id: string): Pick<ShopEntry, "owned" | "bestPlus"> => {
    const mine = profile.gear.filter((g) => g.kind === kind && g.defId === id);
    const best = mine.reduce((m, g) => Math.max(m, g.plus), 0);
    return { owned: mine.length, ...(best > 0 ? { bestPlus: best } : {}) };
  };
  const skills: ShopEntry[] = Object.values(c.skills)
    .filter((s) => !s.signature)
    .map((s) => ({ kind: "skill", id: s.id, price: s.price, ...copies("skill", s.id), ...priced(gold, s.price) }));
  const items: ShopEntry[] = Object.values(c.items).map((it) => ({
    kind: "item",
    id: it.id,
    price: it.price,
    ...copies("item", it.id),
    ...priced(gold, it.price),
  }));
  return { heroes, units, skills, items };
}

export type ShopResult =
  | { ok: true; profile: Profile }
  | { ok: false; reason: Fail["reason"]; /** i18n key for the reason. */ messageKey: string };

const withMessage = (r: Result): ShopResult =>
  r.ok ? r : { ok: false, reason: r.reason, messageKey: `ui.shop.error.${r.reason}` };

/** The core purchase behind a shop card; gear is bought at +0. */
export function shopBuy(profile: Profile, c: ContentIndex, entry: Pick<ShopEntry, "kind" | "id">): ShopResult {
  switch (entry.kind) {
    case "hero":
      return withMessage(buyHero(profile, c, entry.id));
    case "unit":
      return withMessage(unlockUnit(profile, c, entry.id));
    case "skill":
    case "item":
      return withMessage(buyGear(profile, c, entry.kind, entry.id, 0));
  }
}

export interface BarracksEntry {
  kind: "hero" | "unit";
  id: string;
  /** ★ unit: the hero it belongs to. */
  heroId?: string;
  level: number;
  /** Price of the next level, null at the max level. */
  nextPrice: number | null;
  maxed: boolean;
  affordable: boolean;
  shortBy?: number;
  statsNow: CombatStats;
  /** Stats at level + 1, null at the max level. */
  statsNext: CombatStats | null;
}

export interface BarracksModel {
  heroes: BarracksEntry[];
  /** Owned units: common ones first, then ★ units, each in content order. */
  units: BarracksEntry[];
}

/** Stats at a level with no terrain buff, card or item: what levelling alone changes. */
const statsAt = (base: CombatStats, level: number): CombatStats =>
  resolveStats(base, { level, buffed: false, mods: [], match: () => false });

function entry(
  kind: "hero" | "unit",
  id: string,
  base: CombatStats,
  priceBase: number,
  level: number,
  gold: number,
  heroId?: string,
): BarracksEntry {
  const maxed = level >= LEVEL.max;
  const nextPrice = maxed ? null : levelPrice(priceBase, level);
  const affordable = nextPrice !== null && gold >= nextPrice;
  return {
    kind,
    id,
    ...(heroId !== undefined ? { heroId } : {}),
    level,
    nextPrice,
    maxed,
    affordable,
    ...(nextPrice !== null && !affordable ? { shortBy: nextPrice - gold } : {}),
    statsNow: statsAt(base, level),
    statsNext: maxed ? null : statsAt(base, level + 1),
  };
}

export function barracksModel(profile: Profile, c: ContentIndex): BarracksModel {
  const heroes = Object.values(c.heroes)
    .filter((h) => profile.heroes[h.id])
    .map((h) => entry("hero", h.id, h.stats, h.levelPriceBase, profile.heroes[h.id]?.level ?? LEVEL.min, profile.gold));
  const owned = Object.values(c.units).filter(
    (u) => u.side === "player" && u.levelPriceBase !== undefined && profile.units[u.id],
  );
  const units = [...owned.filter((u) => u.heroId === undefined), ...owned.filter((u) => u.heroId !== undefined)].map((u) =>
    entry("unit", u.id, u.stats, u.levelPriceBase ?? 0, profile.units[u.id]?.level ?? LEVEL.min, profile.gold, u.heroId),
  );
  return { heroes, units };
}

export const BARRACKS_FILTERS = ["all", "heroes", "units"] as const;
export type BarracksFilter = (typeof BARRACKS_FILTERS)[number];

/** The barracks list under a filter (FR-42): heroes first, then units, as in the model. */
export function filterBarracks(model: BarracksModel, filter: BarracksFilter): BarracksEntry[] {
  if (filter === "heroes") return [...model.heroes];
  if (filter === "units") return [...model.units];
  return [...model.heroes, ...model.units];
}

/** The selected entry if the filtered list still holds it, else the list's first (or null). */
export function pickInList(
  list: readonly BarracksEntry[],
  selected: { kind: "hero" | "unit"; id: string } | null,
): BarracksEntry | null {
  return list.find((e) => selected !== null && e.kind === selected.kind && e.id === selected.id) ?? list[0] ?? null;
}

/** The core level-up behind the barracks' "Nâng cấp". */
export function barracksLevel(profile: Profile, c: ContentIndex, kind: "hero" | "unit", id: string): ShopResult {
  return withMessage(kind === "hero" ? levelHero(profile, c, id) : levelUnit(profile, c, id));
}

/** One page of a list; the page is clamped into range (a list that shrank stays valid). */
export function paginate<T>(list: readonly T[], page: number, perPage: number): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const p = Math.min(pages - 1, Math.max(0, Math.floor(page)));
  return { items: list.slice(p * perPage, (p + 1) * perPage), page: p, pages };
}

/** The short line under a shop card's name, in Vietnamese. */
export function entryLine(c: ContentIndex, e: Pick<ShopEntry, "kind" | "id">): string {
  switch (e.kind) {
    case "hero": {
      const h = c.heroes[e.id];
      return h ? tf("ui.shop.heroLine", { units: h.uniqueUnitIds.map((u) => t(u)).join(", ") }) : "";
    }
    case "unit": {
      const u = c.units[e.id];
      if (!u) return "";
      const line = tf("ui.shop.unitLine", { role: t(`ui.shop.role.${u.unitClass}`), cost: u.cost });
      const a = u.ability;
      if (a?.kind === "heal") return `${line} · ${tf("ui.shop.ability.heal", { n: a.amount })}`;
      if (a?.kind === "aura") return `${line} · ${tf("ui.shop.ability.aura", { pct: Math.round(a.pct * 100), stat: t(`ui.card.stat.${a.stat}`) })}`;
      return line;
    }
    case "skill": {
      const s = c.skills[e.id];
      return s ? tf("ui.shop.skillLine", { effect: skillEffectText(s.effect), cost: s.cost }) : "";
    }
    case "item": {
      const it = c.items[e.id];
      return it ? it.mods.map((m) => modifierText(m)).join(" · ") : "";
    }
  }
}
