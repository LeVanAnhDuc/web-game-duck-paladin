import { LEVEL, SKILL_LEVELS } from "./balance";
import type { LevelSkillDef, LevelSkillEffect, SkillPair, UnitAbility, UnitDef, UnitRole } from "./types";

/**
 * Roles and level skills (unit-roles design §1–2), pure: the battle core, the Hub and the
 * popovers all read a unit's skill through `resolveLevelSkill`, so the numbers shown are the
 * numbers fought with.
 */

/** A unit's role: `def.role`, else derived from its ability and class. */
export function roleOf(def: Pick<UnitDef, "role" | "ability" | "unitClass">): UnitRole {
  if (def.role) return def.role;
  if (def.ability?.kind === "heal") return "healer";
  if (def.ability?.kind === "aura") return "drummer";
  if (def.unitClass === "archer") return "ranged";
  if (def.unitClass === "spear") return "reach";
  return "melee";
}

/** Healers and drummers stay behind the front line. */
export const isSupportRole = (r: UnitRole): boolean => r === "healer" || r === "drummer";

/** The front line a support holds behind: melee, reach and guard units. */
export const isFrontRole = (r: UnitRole): boolean => r === "melee" || r === "reach" || r === "guard";

/** 0 below the unlock level, 1 from it, 2 from the strong level. */
export function skillTier(level: number): 0 | 1 | 2 {
  if (level >= SKILL_LEVELS.strong) return 2;
  if (level >= SKILL_LEVELS.unlock) return 1;
  return 0;
}

/** A share or timing at `level`: linear from the unlock level to the strong level, flat outside. */
export function lerpPair(pair: SkillPair, level: number): number {
  const span = SKILL_LEVELS.strong - SKILL_LEVELS.unlock;
  const t = Math.min(1, Math.max(0, (level - SKILL_LEVELS.unlock) / span));
  return pair[0] + t * (pair[1] - pair[0]);
}

/** A count at `level`: the first value until the strong level, then the second. */
export const stepPair = (pair: SkillPair, level: number): number =>
  level >= SKILL_LEVELS.strong ? pair[1] : pair[0];

/** A level skill's numbers at one level. */
export type ResolvedSkill =
  | { kind: "reflect"; pct: number }
  | { kind: "pierce"; extra: number; pct: number; depth: number }
  | { kind: "volley"; every: number; arrows: number; pct: number }
  | { kind: "crowd"; perAlly: number; max: number; radius: number }
  | { kind: "surge"; everyMs: number; mul: number }
  | { kind: "tempo"; pct: number }
  | { kind: "knockback"; distance: number }
  | { kind: "cleave"; targets: number }
  | { kind: "stun"; ms: number }
  | { kind: "stoneskin"; pct: number };

/**
 * The effect at `level`, whether or not the skill is unlocked there. `smooth` (monsters,
 * ADR-0012) interpolates the counts too, so a fractional count ramps from level 8 to 15
 * instead of stepping at 15.
 */
export function skillAt(e: LevelSkillEffect, level: number, smooth = false): ResolvedSkill {
  const count = (pair: SkillPair): number => (smooth ? lerpPair(pair, level) : stepPair(pair, level));
  switch (e.kind) {
    case "reflect":
      return { kind: "reflect", pct: lerpPair(e.pct, level) };
    case "pierce":
      return { kind: "pierce", extra: count(e.extra), pct: e.pct, depth: e.depth };
    case "volley":
      return { kind: "volley", every: count(e.every), arrows: e.arrows, pct: e.pct };
    case "crowd":
      return { kind: "crowd", perAlly: lerpPair(e.perAlly, level), max: lerpPair(e.max, level), radius: e.radius };
    case "surge":
      return { kind: "surge", everyMs: lerpPair(e.everyMs, level), mul: e.mul };
    case "tempo":
      return { kind: "tempo", pct: lerpPair(e.pct, level) };
    case "knockback":
      return { kind: "knockback", distance: lerpPair(e.distance, level) };
    case "cleave":
      return { kind: "cleave", targets: count(e.targets) };
    case "stun":
      return { kind: "stun", ms: lerpPair(e.ms, level) };
    case "stoneskin":
      return { kind: "stoneskin", pct: lerpPair(e.pct, level) };
  }
}

/** The skill as it fights at `level`, or null while it is still locked (or there is none). */
export function resolveLevelSkill(skill: LevelSkillDef | undefined, level: number, smooth = false): ResolvedSkill | null {
  if (!skill || skillTier(level) === 0) return null;
  return skillAt(skill.effect, level, smooth);
}

/**
 * How much a unit's ability grows with its level: the players' level curve, uncapped so a
 * level 22 monster keeps growing. Heals multiply by it.
 */
export function abilityScale(level: number): number {
  return 1 + (Math.max(LEVEL.min, Math.floor(level)) - 1) * LEVEL.statPctPerLevel;
}

/** An aura's atk/speed share and damage-reduction share at the source's level. */
export function auraAt(a: Extract<UnitAbility, { kind: "aura" }>, level: number): { pct: number; defPct: number } {
  const grow = (a.perLevel ?? 0) * (Math.max(LEVEL.min, Math.floor(level)) - 1);
  return { pct: a.pct + grow, defPct: a.defPct === undefined ? 0 : a.defPct + grow };
}

/** A heal ability's amount at the healer's level. */
export const healAt = (a: Extract<UnitAbility, { kind: "heal" }>, level: number): number => a.amount * abilityScale(level);
