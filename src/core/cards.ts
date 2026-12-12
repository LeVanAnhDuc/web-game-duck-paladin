import { sumPct } from "./stats";
import type { Rng } from "./rng";
import { heroStats } from "./battle/hero";
import {
  playerBaseMaxHp,
  skillRegenPerSec,
  unitRegenPerSec,
  type BattleState,
} from "./battle/state";
import type { Profile } from "./profile";
import type { CardDef, ContentIndex, Modifier, SpecialBonus, UnitClass } from "./types";

/** What the step onto `level` (1-based) adds: `perLevel.pct`, or the curve's pct past its knee. */
function stepPct(def: CardDef, level: number): number {
  return def.curve && level > def.curve.kneeLevel ? def.curve.pctAfterKnee : def.perLevel.pct;
}

/**
 * The card's total `perLevel` pct at `level` (clamped to 0..maxLevel), following its
 * diminishing curve when it has one (ADR-0008). The max bonus is not included.
 */
export function cardLevelPct(def: CardDef, level: number): number {
  const lv = Math.max(0, Math.min(level, def.maxLevel));
  if (!def.curve) return def.perLevel.pct * lv;
  const knee = Math.min(lv, def.curve.kneeLevel);
  return def.perLevel.pct * knee + def.curve.pctAfterKnee * (lv - knee);
}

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
    mods.push({ ...def.perLevel, pct: cardLevelPct(def, lv) });
    if (lv >= def.maxLevel) {
      if ("kind" in def.maxBonus) specials.push(def.maxBonus);
      else mods.push(def.maxBonus);
    }
  }
  return { mods, specials };
}

/** What the player has, as far as card offers care (spec 5.10). */
export interface CardOwnership {
  cards: Record<string, number>;
  heroes: string[];
  units: string[];
  /** Skill def ids: owned skill gear plus the owned heroes' signature skills. */
  skills: string[];
  /** Classes of the owned player units, ★ units included. */
  unitClasses: UnitClass[];
}

/** The ownership a profile gives for card offers. `cards` is the profile's own record. */
export function cardOwnership(p: Profile, content: ContentIndex): CardOwnership {
  const heroes = Object.keys(p.heroes);
  const units = Object.keys(p.units);
  const skills = new Set<string>();
  for (const g of p.gear) if (g.kind === "skill") skills.add(g.defId);
  for (const id of heroes) {
    const sig = content.heroes[id]?.signatureSkillId;
    if (sig) skills.add(sig);
  }
  const unitClasses = new Set<UnitClass>();
  for (const id of units) {
    const def = content.units[id];
    if (def && def.side === "player") unitClasses.add(def.unitClass);
  }
  return { cards: p.cards, heroes, units, skills: [...skills], unitClasses: [...unitClasses] };
}

/** True when every `requires` field of the card is met (maxed cards are not checked here). */
export function meetsCardRequires(card: CardDef, owned: Omit<CardOwnership, "cards">): boolean {
  const req = card.requires;
  if (!req) return true;
  if (req.heroId !== undefined && !owned.heroes.includes(req.heroId)) return false;
  if (req.unitId !== undefined && !owned.units.includes(req.unitId)) return false;
  if (req.skillId !== undefined && !owned.skills.includes(req.skillId)) return false;
  if (req.unitClass !== undefined && !owned.unitClasses.includes(req.unitClass)) return false;
  return true;
}

/**
 * Up to `count` distinct cards the player may be offered: not maxed, and every `requires`
 * field owned. Fewer than `count` when fewer qualify; [] means "gold instead"
 * (`CARD_FALLBACK_GOLD`).
 */
export function rollCardOffer(
  rng: Rng,
  content: ContentIndex,
  owned: CardOwnership,
  count = 3,
): string[] {
  const pool = Object.values(content.cards).filter(
    (c) => (owned.cards[c.id] ?? 0) < c.maxLevel && meetsCardRequires(c, owned),
  );
  const out: string[] = [];
  while (out.length < count && pool.length > 0) {
    const card = pool.splice(rng.int(0, pool.length - 1), 1)[0];
    if (card) out.push(card.id);
  }
  return out;
}

/**
 * What raising `cardId` from `fromLevel` to `fromLevel + 1` adds: one `perLevel` step (the
 * curve's smaller step past its knee), plus
 * the max bonus when the new level reaches `maxLevel`. Empty for an unknown or maxed card.
 * Summed over every step it equals `cardModifiers` at the final level, so this — not
 * `cardModifiers` of the new level — is what to hand to `applyCardMidBattle`.
 */
export function cardLevelDelta(
  c: ContentIndex,
  cardId: string,
  fromLevel: number,
): { mods: Modifier[]; specials: SpecialBonus[] } {
  const def = c.cards[cardId];
  const mods: Modifier[] = [];
  const specials: SpecialBonus[] = [];
  if (!def || fromLevel < 0 || fromLevel >= def.maxLevel) return { mods, specials };
  mods.push({ ...def.perLevel, pct: stepPct(def, fromLevel + 1) });
  if (fromLevel + 1 >= def.maxLevel) {
    if ("kind" in def.maxBonus) specials.push(def.maxBonus);
    else mods.push({ ...def.maxBonus });
  }
  return { mods, specials };
}

/**
 * Adds a mid-battle card's effects — pass the `cardLevelDelta`, not the full card. Config
 * arrays are replaced, never mutated. The live hero and the player base max hp are
 * re-derived (hp keeps its ratio) and energy regen is recomputed; units already on the
 * field keep their stats, later summons use the new ones.
 */
export function applyCardMidBattle(
  s: BattleState,
  mods: Modifier[],
  specials: SpecialBonus[],
): void {
  s.cfg = { ...s.cfg, mods: [...s.cfg.mods, ...mods], specials: [...s.cfg.specials, ...specials] };
  s.energy.unit.regenPerSec = unitRegenPerSec(s.cfg.mods);
  s.energy.skill.regenPerSec = skillRegenPerSec(s.cfg.mods);
  const base = s.bases.player;
  const baseRatio = base.maxHp > 0 ? base.hp / base.maxHp : 1;
  base.maxHp = playerBaseMaxHp(s.cfg.mods);
  base.hp = base.maxHp * baseRatio;
  const hero = s.units.find((u) => u.id === s.hero.combatantId);
  if (!hero) return;
  const ratio = hero.maxHp > 0 ? hero.hp / hero.maxHp : 1;
  const stats = heroStats(s);
  hero.stats = stats;
  hero.maxHp = stats.hp;
  hero.hp = stats.hp * ratio;
}
