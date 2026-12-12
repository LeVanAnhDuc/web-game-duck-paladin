import { sumPct } from "./stats";
import type { Rng } from "./rng";
import { heroStats } from "./battle/hero";
import { skillRegenPerSec, unitRegenPerSec, type BattleState } from "./battle/state";
import type { ContentIndex, Modifier, SpecialBonus } from "./types";

/** Level-scaled modifiers and specials of the owned cards (level 0 and unknown ids are ignored). */
export function cardModifiers(
  content: ContentIndex,
  cards: Record<string, number>,
): { mods: Modifier[]; specials: SpecialBonus[] } {
  const mods: Modifier[] = [];
  const specials: SpecialBonus[] = [];
  for (const [id, level] of Object.entries(cards)) {
    const def = content.cards[id];
    if (!def || level <= 0) continue;
    const lv = Math.min(level, def.maxLevel);
    mods.push({ ...def.perLevel, pct: def.perLevel.pct * lv });
    if (lv >= def.maxLevel) {
      if ("kind" in def.maxBonus) specials.push(def.maxBonus);
      else mods.push(def.maxBonus);
    }
  }
  return { mods, specials };
}

/**
 * Up to `count` distinct cards the player may be offered: not maxed, and any `requires`
 * hero / unit owned. Fewer than `count` when fewer qualify; [] means "gold instead".
 */
export function rollCardOffer(
  rng: Rng,
  content: ContentIndex,
  owned: { cards: Record<string, number>; heroes: string[]; units: string[] },
  count = 3,
): string[] {
  const pool = Object.values(content.cards).filter((c) => {
    if ((owned.cards[c.id] ?? 0) >= c.maxLevel) return false;
    if (c.requires?.heroId && !owned.heroes.includes(c.requires.heroId)) return false;
    if (c.requires?.unitId && !owned.units.includes(c.requires.unitId)) return false;
    return true;
  });
  const out: string[] = [];
  while (out.length < count && pool.length > 0) {
    const card = pool.splice(rng.int(0, pool.length - 1), 1)[0];
    if (card) out.push(card.id);
  }
  return out;
}

/**
 * Adds a mid-battle card's effects. Config arrays are replaced, never mutated. The live
 * hero is re-derived (hp keeps its ratio) and energy regen is recomputed; units already
 * on the field keep their stats, later summons use the new ones.
 */
export function applyCardMidBattle(
  s: BattleState,
  mods: Modifier[],
  specials: SpecialBonus[],
): void {
  s.cfg = { ...s.cfg, mods: [...s.cfg.mods, ...mods], specials: [...s.cfg.specials, ...specials] };
  s.energy.unit.regenPerSec = unitRegenPerSec(s.cfg.mods);
  s.energy.skill.regenPerSec = skillRegenPerSec(s.cfg.mods);
  const hero = s.units.find((u) => u.id === s.hero.combatantId);
  if (!hero) return;
  const ratio = hero.maxHp > 0 ? hero.hp / hero.maxHp : 1;
  const stats = heroStats(s);
  hero.stats = stats;
  hero.maxHp = stats.hp;
  hero.hp = stats.hp * ratio;
}
