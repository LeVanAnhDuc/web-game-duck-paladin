import { ENHANCE, ITEM_SLOTS, LEVEL, SKILL_SLOTS } from "./balance";
import { grantChapterGifts } from "./campaign";
import type { GearInstance, HeroLoadout, Profile } from "./profile";
import { newProfile, SAVE_VERSION } from "./profile";
import { Bad, clampInt, clampNum, dict, type Dict, isDict, list, num, type Tracker } from "./saveGuards";
import { defaultSettings, isMotionPref, type Settings } from "./settings";
import type { ContentIndex, Difficulty } from "./types";

export type SaveStatus = "ok" | "new" | "migrated" | "corrupt" | "tooNew";

export interface SaveStorage {
  load(): string | null;
  save(data: string): void;
}

const CURRENT_VERSION = SAVE_VERSION;
const DIFFICULTIES: readonly string[] = ["easy", "normal", "hard"];
const UID_PATTERN = /^g(\d+)$/;

/**
 * v2 → v3 (cards-wave, ADR-0008). Levels map to the first new level worth at least as much,
 * every stat and max bonus summed (the game is unreleased, so sane beats perfect):
 * - `card_gold` (4 × +5%, +10% at 4) went to the level-20 curve at +3%: 1-4 -> 2, 4, 5, 10.
 * - `card_unit_energy` / `card_skill_energy` (5 × +4%) were folded into `card_unit_regen` /
 *   `card_skill_regen` (+3%): level L -> ceil(4L / 3), level 5 -> 10 (30% >= 20% + 8%). The
 *   old killEnergy max bonus is dropped. A level below 1 is left for parseCards to drop.
 */
const V3_GOLD: Record<number, number> = { 1: 2, 2: 4, 3: 5, 4: 10 };
const V3_FOLDED: Record<string, string> = {
  card_unit_energy: "card_unit_regen",
  card_skill_energy: "card_skill_regen",
};
const energyToRegen = (level: number): number => (level >= 5 ? 10 : Math.ceil((4 * level) / 3));
const isLevel = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 1;

function v2ToV3(old: unknown): unknown {
  if (!isDict(old)) return old;
  if (!isDict(old.cards)) return { ...old, version: 3 };
  const cards: Dict = { ...old.cards };
  if (isLevel(cards.card_gold)) cards.card_gold = V3_GOLD[Math.min(Math.trunc(cards.card_gold), 4)];
  for (const [from, to] of Object.entries(V3_FOLDED)) {
    const level = cards[from];
    if (!(from in cards)) continue;
    delete cards[from];
    if (isLevel(level)) cards[to] = Math.max(isLevel(cards[to]) ? cards[to] : 0, energyToRegen(Math.trunc(level)));
  }
  return { ...old, version: 3, cards };
}

/**
 * Upgrades a save from version N to N + 1. Each step is pure and only reshapes: `build`
 * still validates every value afterwards.
 */
export const MIGRATIONS: Record<number, (old: unknown) => unknown> = {
  // v2 adds settings.reducedMotion; a v1 player had no choice, so they follow the device
  1: (old) => {
    if (!isDict(old)) return old;
    const settings = isDict(old.settings) ? { ...old.settings, reducedMotion: "auto" } : old.settings;
    return { ...old, version: 2, settings };
  },
  2: v2ToV3,
};

function parseSettings(raw: unknown, t: Tracker): Settings {
  const s = dict(raw);
  const motion = s.reducedMotion;
  if (!isMotionPref(motion)) t.changed = true;
  return {
    volume: clampNum(s.volume, 0, 1, t),
    reducedMotion: isMotionPref(motion) ? motion : defaultSettings().reducedMotion,
  };
}

export function serialize(p: Profile): string {
  return JSON.stringify(p);
}

function has(table: object, id: string): boolean {
  return Object.prototype.hasOwnProperty.call(table, id);
}

function emptyLoadout(): HeroLoadout {
  return {
    items: Array.from({ length: ITEM_SLOTS }, () => null),
    skills: Array.from({ length: SKILL_SLOTS }, () => null),
  };
}

function levels(
  raw: unknown,
  known: (id: string) => boolean,
  t: Tracker,
): Record<string, { level: number }> {
  const out: Record<string, { level: number }> = {};
  for (const [id, v] of Object.entries(dict(raw))) {
    if (!known(id)) {
      t.changed = true;
      continue;
    }
    out[id] = { level: clampInt(dict(v).level, LEVEL.min, LEVEL.max, t) };
  }
  return out;
}

function parseGear(raw: unknown, c: ContentIndex, t: Tracker): GearInstance[] {
  const out: GearInstance[] = [];
  const seen = new Set<string>();
  for (const entry of list(raw)) {
    // One malformed entry costs that piece of gear, not the whole save.
    const g = isDict(entry) ? entry : {};
    const { uid, kind, defId, plus: rawPlus } = g;
    const wellFormed =
      typeof uid === "string" &&
      typeof defId === "string" &&
      (kind === "skill" || kind === "item") &&
      typeof rawPlus === "number" &&
      Number.isFinite(rawPlus);
    if (!wellFormed) {
      t.changed = true;
      continue;
    }
    const plus = clampInt(rawPlus, 0, ENHANCE.maxPlus, t);
    const table = kind === "skill" ? c.skills : c.items;
    if (!has(table, defId) || seen.has(uid)) {
      t.changed = true;
      continue;
    }
    seen.add(uid);
    out.push({ uid, kind, defId, plus });
  }
  return out;
}

function parseSlots(
  raw: unknown,
  size: number,
  kind: "skill" | "item",
  gear: Map<string, GearInstance>,
  used: Set<string>,
  t: Tracker,
): (string | null)[] {
  const arr = list(raw);
  if (arr.length !== size) t.changed = true;
  return Array.from({ length: size }, (_, i) => {
    const uid = arr[i];
    if (uid === null || uid === undefined) return null;
    const g = typeof uid === "string" ? gear.get(uid) : undefined;
    if (!g || g.kind !== kind || used.has(g.uid)) {
      t.changed = true;
      return null;
    }
    used.add(g.uid);
    return g.uid;
  });
}

function parseLoadouts(
  raw: unknown,
  heroes: Profile["heroes"],
  gear: GearInstance[],
  t: Tracker,
): Record<string, HeroLoadout> {
  const byUid = new Map(gear.map((g) => [g.uid, g]));
  const used = new Set<string>();
  const out: Record<string, HeroLoadout> = {};
  for (const [heroId, v] of Object.entries(dict(raw))) {
    if (!has(heroes, heroId)) {
      t.changed = true;
      continue;
    }
    const l = dict(v);
    out[heroId] = {
      items: parseSlots(l.items, ITEM_SLOTS, "item", byUid, used, t),
      skills: parseSlots(l.skills, SKILL_SLOTS, "skill", byUid, used, t),
    };
  }
  for (const heroId of Object.keys(heroes)) {
    if (!has(out, heroId)) {
      out[heroId] = emptyLoadout();
      t.changed = true;
    }
  }
  return out;
}

function parseCards(raw: unknown, c: ContentIndex, t: Tracker): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(dict(raw))) {
    const card = has(c.cards, id) ? c.cards[id] : undefined;
    if (!card) {
      t.changed = true;
      continue;
    }
    // level 0 (or below) means the card is not owned: drop it rather than hand out level 1
    if (num(v) < 1) {
      t.changed = true;
      continue;
    }
    out[id] = clampInt(v, 1, card.maxLevel, t);
  }
  return out;
}

function parseStages(raw: unknown, c: ContentIndex, t: Tracker): Record<string, Difficulty> {
  const ids = new Set(c.stages.map((s) => s.id));
  const out: Record<string, Difficulty> = {};
  for (const [id, v] of Object.entries(dict(raw))) {
    if (!ids.has(id) || typeof v !== "string" || !DIFFICULTIES.includes(v)) {
      t.changed = true;
      continue;
    }
    out[id] = v as Difficulty;
  }
  return out;
}

/** Gift heroes, starter units and the star units of owned heroes always exist. */
function ensureGifts(p: Profile, c: ContentIndex, t: Tracker): void {
  for (const id of c.giftHeroIds) {
    if (has(p.heroes, id) || !has(c.heroes, id)) continue;
    p.heroes[id] = { level: LEVEL.min };
    p.loadouts[id] = emptyLoadout();
    t.changed = true;
  }
  // a save that cleared a chapter before the next one shipped gets that chapter's gift now
  if (grantChapterGifts(p, c).length > 0) t.changed = true;
  const want = [...c.starterUnitIds];
  for (const heroId of Object.keys(p.heroes)) want.push(...(c.heroes[heroId]?.uniqueUnitIds ?? []));
  for (const id of want) {
    if (has(p.units, id) || !has(c.units, id)) continue;
    p.units[id] = { level: LEVEL.min };
    t.changed = true;
  }
}

function fixNextUid(p: Profile, t: Tracker): void {
  let floor = 1;
  for (const g of p.gear) {
    const m = UID_PATTERN.exec(g.uid);
    if (m) floor = Math.max(floor, Number(m[1]) + 1);
  }
  if (p.nextUid < floor) {
    p.nextUid = floor;
    t.changed = true;
  }
}

function build(data: Dict, c: ContentIndex): { profile: Profile; migrated: boolean } {
  const t: Tracker = { changed: false };
  const heroes = levels(data.heroes, (id) => has(c.heroes, id), t);
  const gear = parseGear(data.gear, c, t);
  const profile: Profile = {
    version: CURRENT_VERSION,
    gold: clampInt(data.gold, 0, Number.MAX_SAFE_INTEGER, t),
    heroes,
    units: levels(data.units, (id) => has(c.units, id), t),
    gear,
    loadouts: parseLoadouts(data.loadouts, heroes, gear, t),
    cards: parseCards(data.cards, c, t),
    stages: parseStages(data.stages, c, t),
    settings: parseSettings(data.settings, t),
    nextUid: clampInt(data.nextUid, 0, Number.MAX_SAFE_INTEGER, t),
  };
  ensureGifts(profile, c, t);
  fixNextUid(profile, t);
  return { profile, migrated: t.changed };
}

/**
 * Reads a stored save. Never throws; always returns a usable profile.
 *
 * - `new`: nothing stored. `ok`: read as is. `migrated`: read, with values repaired or
 *   upgraded from an older version — save it back.
 * - `corrupt`: unreadable, a fresh profile is returned.
 * - `tooNew`: written by a newer game version this build cannot read; a fresh profile is
 *   returned.
 *
 * For `corrupt` and `tooNew` the caller MUST back up the raw string before writing
 * anything to storage, and for `tooNew` should not overwrite the stored save at all —
 * otherwise the player's progress is destroyed.
 */
export function parseSave(
  raw: string | null,
  c: ContentIndex,
): { profile: Profile; status: SaveStatus } {
  if (raw === null) return { profile: newProfile(c), status: "new" };
  try {
    let data: unknown = JSON.parse(raw);
    if (!isDict(data)) throw new Bad("not an object");
    let version = num(data.version);
    if (version > CURRENT_VERSION) return { profile: newProfile(c), status: "tooNew" };
    let upgraded = false;
    while (version < CURRENT_VERSION) {
      const step = MIGRATIONS[version];
      if (!step) throw new Bad("no migration");
      data = step(data);
      if (!isDict(data)) throw new Bad("migration result");
      version = num(data.version);
      upgraded = true;
    }
    if (version !== CURRENT_VERSION) throw new Bad("unknown version");
    const { profile, migrated } = build(data as Dict, c);
    return { profile, status: migrated || upgraded ? "migrated" : "ok" };
  } catch {
    return { profile: newProfile(c), status: "corrupt" };
  }
}
