import { TERRAIN_BUFF_PCT } from "../core/balance";
import type { ContentIndex, HeroDef, TerrainId } from "../core/types";
import { t, tf } from "../i18n";

/** The terrain buff as a whole percent (hp and atk each), for every label. */
export const TERRAIN_PCT = Math.round(TERRAIN_BUFF_PCT * 100);

/**
 * What the terrain buff does on a stage, read from core data: core's rule (battle/hero.ts,
 * battle/step.ts) adds TERRAIN_BUFF_PCT to the hp and atk of the hero and of that hero's ★
 * units when `hero.affinity === stage.terrain`. Nothing else is buffed.
 */
export interface TerrainBuff {
  terrain: TerrainId;
  heroId: string;
  active: boolean;
  /** Whole percent added to hp and to atk. */
  pct: number;
  /** The hero's ★ units (buffed with the hero when active), in content order. */
  starUnitIds: string[];
}

export function terrainBuff(c: ContentIndex, terrain: TerrainId, heroId: string): TerrainBuff {
  const hero = c.heroes[heroId];
  return {
    terrain,
    heroId,
    active: hero !== undefined && hero.affinity === terrain,
    pct: TERRAIN_PCT,
    starUnitIds: hero ? [...hero.uniqueUnitIds] : [],
  };
}

/** Heroes whose affinity is `terrain`, in content order. */
export function terrainHeroIds(c: ContentIndex, terrain: TerrainId): string[] {
  return Object.values(c.heroes)
    .filter((h) => h.affinity === terrain)
    .map((h) => h.id);
}

const gain = (pct: number): string => tf("ui.terrain.gain", { pct });

/** A hero's short name for tight labels (`ui.short.<id>`), else the full name. */
export function shortName(id: string): string {
  const key = `ui.short.${id}`;
  const short = t(key);
  return short === key ? t(id) : short;
}

/**
 * The prep panel line: on-terrain, who gets how much; off-terrain, that there is no buff and
 * which hero would get it (an owned one first).
 */
export function describeTerrainBuff(c: ContentIndex, terrain: TerrainId, heroId: string, ownedHeroIds: readonly string[]): string {
  const b = terrainBuff(c, terrain, heroId);
  if (b.active) {
    const head = tf("ui.terrain.hero", { terrain: t(terrain), hero: t(heroId), gain: gain(b.pct) });
    if (b.starUnitIds.length === 0) return head;
    const units = b.starUnitIds.map((id) => t(id)).join(", ");
    return `${head} · ${tf("ui.terrain.units", { units, gain: gain(b.pct) })}`;
  }
  const none = t("ui.terrain.none");
  const matching = terrainHeroIds(c, terrain);
  const owned = matching.find((id) => ownedHeroIds.includes(id));
  if (owned !== undefined) return `${none} · ${tf("ui.terrain.pickHero", { hero: t(owned), gain: gain(b.pct) })}`;
  const other = matching[0];
  if (other !== undefined) return `${none} · ${tf("ui.terrain.lockedHero", { hero: t(other), terrain: t(terrain) })}`;
  return none;
}

/** Who is buffed and by how much, short (battle HUD); null when `hero` is off-terrain. */
export function heroTerrainBuffLabel(hero: HeroDef, terrain: TerrainId): string | null {
  if (hero.affinity !== terrain) return null;
  return tf("ui.terrain.compact", { hero: t(hero.id), pct: TERRAIN_PCT });
}

/**
 * The chapter map's node line: the hero(es) buffed on `terrain` with the stat and amount,
 * e.g. "★ Thánh Gióng +15% máu, công"; null when no hero (of `among`, if given) favours it.
 */
export function mapTerrainBuff(c: ContentIndex, terrain: TerrainId, among?: readonly string[]): string | null {
  const heroIds = terrainHeroIds(c, terrain).filter((id) => among === undefined || among.includes(id));
  if (heroIds.length === 0) return null;
  if (heroIds.length === 1) return tf("ui.terrain.mapHero", { hero: t(heroIds[0] as string), pct: TERRAIN_PCT });
  // several heroes: short names and the percent only, so the +% survives a node column
  return tf("ui.terrain.mapHeroes", { heroes: heroIds.map(shortName).join(", "), pct: TERRAIN_PCT });
}

/** The terrain a hero, or a hero's ★ unit, is buffed on; null for a common unit. */
export function favouredTerrain(c: ContentIndex, id: string): TerrainId | null {
  const heroId = c.heroes[id] ? id : c.units[id]?.heroId;
  return heroId !== undefined ? (c.heroes[heroId]?.affinity ?? null) : null;
}

/** Barracks line for a hero or ★ unit: where it is buffed and by how much; null otherwise. */
export function favouredTerrainLabel(c: ContentIndex, id: string): string | null {
  const terrain = favouredTerrain(c, id);
  return terrain === null ? null : tf("ui.terrain.favoured", { terrain: t(terrain), pct: TERRAIN_PCT });
}
