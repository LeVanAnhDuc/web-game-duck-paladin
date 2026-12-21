import {
  DIFFICULTY,
  GEAR_PLUS_PRICE_STEP,
  ITEM_SLOTS,
  LEVEL,
  LOSS_GOLD_PCT,
  SKILL_SLOTS,
} from "./balance";
import type { RosterEntry } from "./battle/state";
import { giftLevel, grantChapterGifts, heroAvailable } from "./campaign";
import { type DropOdds, dropTable } from "./drops";
import type { Rng } from "./rng";
import { levelPrice } from "./stats";
import type { Settings } from "./settings";
import type { ContentIndex, Difficulty, StageDef } from "./types";

export interface GearInstance {
  uid: string;
  kind: "skill" | "item";
  defId: string;
  plus: number;
}

/** 2 item slots, 3 skill slots */
export interface HeroLoadout {
  items: (string | null)[];
  skills: (string | null)[];
}

/** Save schema version; raise it together with a `MIGRATIONS` step in save.ts. */
export const SAVE_VERSION = 3;

export interface Profile {
  version: typeof SAVE_VERSION;
  gold: number;
  heroes: Record<string, { level: number }>;
  units: Record<string, { level: number }>;
  gear: GearInstance[];
  loadouts: Record<string, HeroLoadout>;
  cards: Record<string, number>;
  stages: Record<string, Difficulty>;
  settings: Settings;
  nextUid: number;
}

export type Fail = {
  ok: false;
  reason: "insufficientGold" | "notOwned" | "alreadyOwned" | "maxLevel" | "invalid";
};
export type Result<T = Profile> = { ok: true; profile: T } | Fail;

const DIFFICULTY_ORDER: Record<Difficulty, number> = { easy: 0, normal: 1, hard: 2 };

const fail = (reason: Fail["reason"]): Fail => ({ ok: false, reason });
const succeed = (profile: Profile): Result => ({ ok: true, profile });

function emptyLoadout(): HeroLoadout {
  return {
    items: Array.from({ length: ITEM_SLOTS }, () => null),
    skills: Array.from({ length: SKILL_SLOTS }, () => null),
  };
}

/** Adds a hero, its empty loadout and its ★ units, all at `giftLevel` (1 for chapter 1). */
function grantHero(p: Profile, c: ContentIndex, heroId: string): void {
  const hero = c.heroes[heroId];
  if (!hero) return;
  const level = giftLevel(p, c, heroId);
  p.heroes[heroId] = { level };
  p.loadouts[heroId] = emptyLoadout();
  for (const unitId of hero.uniqueUnitIds) if (!p.units[unitId]) p.units[unitId] = { level };
}

export function newProfile(content: ContentIndex): Profile {
  const p: Profile = {
    version: SAVE_VERSION,
    gold: 0,
    heroes: {},
    units: {},
    gear: [],
    loadouts: {},
    cards: {},
    stages: {},
    // the same values as defaultSettings() (settings.ts imports this module)
    settings: { volume: 1, reducedMotion: "auto" },
    nextUid: 1,
  };
  for (const id of content.giftHeroIds) grantHero(p, content, id);
  for (const id of content.starterUnitIds) p.units[id] = { level: LEVEL.min };
  return p;
}

export function buyHero(p: Profile, c: ContentIndex, heroId: string): Result {
  const hero = c.heroes[heroId];
  if (!hero) return fail("invalid");
  if (p.heroes[heroId]) return fail("alreadyOwned");
  // a later chapter's hero is not on sale before that chapter opens
  if (!heroAvailable(p, c, heroId)) return fail("invalid");
  if (p.gold < hero.price) return fail("insufficientGold");
  const next = structuredClone(p);
  next.gold -= hero.price;
  grantHero(next, c, heroId);
  return succeed(next);
}

export function levelHero(p: Profile, c: ContentIndex, heroId: string): Result {
  const hero = c.heroes[heroId];
  if (!hero) return fail("invalid");
  const owned = p.heroes[heroId];
  if (!owned) return fail("notOwned");
  if (owned.level >= LEVEL.max) return fail("maxLevel");
  const price = levelPrice(hero.levelPriceBase, owned.level);
  if (p.gold < price) return fail("insufficientGold");
  const next = structuredClone(p);
  next.gold -= price;
  (next.heroes[heroId] as { level: number }).level += 1;
  return succeed(next);
}

export function unlockUnit(p: Profile, c: ContentIndex, unitId: string): Result {
  const unit = c.units[unitId];
  if (!unit || unit.side !== "player" || unit.heroId !== undefined || unit.unlockPrice === undefined) {
    return fail("invalid");
  }
  if (p.units[unitId]) return fail("alreadyOwned");
  if (p.gold < unit.unlockPrice) return fail("insufficientGold");
  const next = structuredClone(p);
  next.gold -= unit.unlockPrice;
  next.units[unitId] = { level: LEVEL.min };
  return succeed(next);
}

export function levelUnit(p: Profile, c: ContentIndex, unitId: string): Result {
  const unit = c.units[unitId];
  if (!unit || unit.levelPriceBase === undefined) return fail("invalid");
  const owned = p.units[unitId];
  if (!owned) return fail("notOwned");
  if (owned.level >= LEVEL.max) return fail("maxLevel");
  const price = levelPrice(unit.levelPriceBase, owned.level);
  if (p.gold < price) return fail("insufficientGold");
  const next = structuredClone(p);
  next.gold -= price;
  (next.units[unitId] as { level: number }).level += 1;
  return succeed(next);
}

export function buyGear(
  p: Profile,
  c: ContentIndex,
  kind: "skill" | "item",
  defId: string,
  plus = 0,
): Result {
  const def = kind === "skill" ? c.skills[defId] : c.items[defId];
  if (!def || !Number.isInteger(plus) || plus < 0) return fail("invalid");
  if (kind === "skill" && c.skills[defId]?.signature) return fail("invalid");
  const price = Math.round(def.price * (1 + plus * GEAR_PLUS_PRICE_STEP));
  if (p.gold < price) return fail("insufficientGold");
  const next = structuredClone(p);
  next.gold -= price;
  next.gear.push({ uid: `g${next.nextUid}`, kind, defId, plus });
  next.nextUid += 1;
  return succeed(next);
}

export function equip(
  p: Profile,
  heroId: string,
  slot: { kind: "skill" | "item"; index: number },
  uid: string | null,
): Result {
  const loadout = p.loadouts[heroId];
  if (!p.heroes[heroId] || !loadout) return fail("notOwned");
  const size = slot.kind === "item" ? ITEM_SLOTS : SKILL_SLOTS;
  if (!Number.isInteger(slot.index) || slot.index < 0 || slot.index >= size) return fail("invalid");
  if (uid !== null) {
    const gear = p.gear.find((g) => g.uid === uid);
    if (!gear || gear.kind !== slot.kind) return fail("invalid");
    // skill cooldowns are keyed by def id, so two copies of one skill would share one
    if (slot.kind === "skill") {
      const dup = loadout.skills.some((other, i) => {
        if (i === slot.index || other === null || other === uid) return false;
        return p.gear.find((g) => g.uid === other)?.defId === gear.defId;
      });
      if (dup) return fail("invalid");
    }
  }
  const next = structuredClone(p);
  if (uid !== null) {
    for (const l of Object.values(next.loadouts)) {
      const list = slot.kind === "item" ? l.items : l.skills;
      list.forEach((v, i) => {
        if (v === uid) list[i] = null;
      });
    }
  }
  const target = next.loadouts[heroId] as HeroLoadout;
  (slot.kind === "item" ? target.items : target.skills)[slot.index] = uid;
  return succeed(next);
}

export function isEquipped(p: Profile, uid: string): boolean {
  return Object.values(p.loadouts).some((l) => l.items.includes(uid) || l.skills.includes(uid));
}

export function stageReward(
  _c: ContentIndex,
  stage: StageDef,
  d: Difficulty,
  won: boolean,
  goldGainPct: number,
): number {
  return Math.floor(
    stage.goldReward * DIFFICULTY[d].gold * (won ? 1 : LOSS_GOLD_PCT) * (1 + goldGainPct),
  );
}

/** Draws, in order: the chance (non-boss only), the weighted entry, the plus. Invariant #1. */
function rollDrop(c: ContentIndex, stage: StageDef, d: Difficulty, rng: Rng): Omit<GearInstance, "uid"> | null {
  const table = dropTable(c, stage, d);
  if (!table) return null;
  if (!stage.boss && !(rng.next() < table.chance)) return null;
  let roll = rng.next();
  const entry = table.entries.find((e) => (roll -= e.chance) < 0) ?? (table.entries[table.entries.length - 1] as DropOdds);
  return { kind: entry.kind, defId: entry.defId, plus: rng.int(entry.plus[0], entry.plus[1]) };
}

export function applyStageResult(
  p: Profile,
  c: ContentIndex,
  stage: StageDef,
  d: Difficulty,
  won: boolean,
  rng: Rng,
  goldGainPct: number,
): { profile: Profile; gold: number; drop: GearInstance | null; gifts: string[] } {
  const profile = structuredClone(p);
  const gold = stageReward(c, stage, d, won, goldGainPct);
  profile.gold += gold;
  let drop: GearInstance | null = null;
  let gifts: string[] = [];
  if (won) {
    const best = profile.stages[stage.id];
    if (best === undefined || DIFFICULTY_ORDER[d] > DIFFICULTY_ORDER[best]) profile.stages[stage.id] = d;
    const rolled = rollDrop(c, stage, d, rng);
    if (rolled) {
      drop = { uid: `g${profile.nextUid}`, ...rolled };
      profile.nextUid += 1;
      profile.gear.push(drop);
    }
    // a chapter boss win opens the next chapter, whose gift hero joins at once
    gifts = grantChapterGifts(profile, c);
  }
  return { profile, gold, drop, gifts };
}

export function chooseCard(p: Profile, c: ContentIndex, cardId: string): Result {
  const card = c.cards[cardId];
  if (!card) return fail("invalid");
  const level = p.cards[cardId] ?? 0;
  if (level >= card.maxLevel) return fail("maxLevel");
  const next = structuredClone(p);
  next.cards[cardId] = level + 1;
  return succeed(next);
}

/** Unlocked common units plus the hero's star units, cheapest first, ties by unit id. */
export function rosterFor(p: Profile, c: ContentIndex, heroId: string): RosterEntry[] {
  const roster: RosterEntry[] = [];
  for (const [id, owned] of Object.entries(p.units)) {
    const def = c.units[id];
    if (!def || def.side !== "player") continue;
    if (def.heroId !== undefined && def.heroId !== heroId) continue;
    roster.push({ def, level: owned.level });
  }
  // a stable order keeps hotkeys stable (spec 5.13)
  return roster.sort(
    (a, b) => a.def.cost - b.def.cost || (a.def.id < b.def.id ? -1 : a.def.id > b.def.id ? 1 : 0),
  );
}
