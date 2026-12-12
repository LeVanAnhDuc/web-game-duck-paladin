import { SKILL_SLOTS } from "../balance";
import { cardModifiers } from "../cards";
import { rosterFor, type Profile } from "../profile";
import { sumPct } from "../stats";
import type { ContentIndex, Difficulty, Modifier, SkillDef, StageDef } from "../types";
import type { BattleConfig } from "./state";

/** The gear instance behind a loadout uid, if it still exists and has the expected kind. */
function gearOf(p: Profile, uid: string | null, kind: "skill" | "item") {
  if (uid === null) return undefined;
  return p.gear.find((g) => g.uid === uid && g.kind === kind);
}

/**
 * Everything a battle needs, derived from the profile: the hero at its level, the roster
 * from `rosterFor`, the signature plus the equipped skill slots, and the modifiers of the
 * owned cards and of the equipped items (each item pct scaled by 1 + plus * plusPct).
 */
export function buildBattleConfig(
  p: Profile,
  c: ContentIndex,
  stage: StageDef,
  d: Difficulty,
  heroId: string,
  seed: number,
): BattleConfig {
  const heroDef = c.heroes[heroId];
  const owned = p.heroes[heroId];
  if (!heroDef || !owned) throw new Error(`hero not owned: ${heroId}`);
  const signature = c.skills[heroDef.signatureSkillId];
  if (!signature) throw new Error(`unknown signature skill: ${heroDef.signatureSkillId}`);
  const loadout = p.loadouts[heroId] ?? { items: [], skills: [] };

  const slots = Array.from({ length: SKILL_SLOTS }, (_, i): { def: SkillDef; plus: number } | null => {
    const g = gearOf(p, loadout.skills[i] ?? null, "skill");
    const def = g ? c.skills[g.defId] : undefined;
    return g && def ? { def, plus: g.plus } : null;
  });

  const itemMods: Modifier[] = [];
  for (const uid of loadout.items) {
    const g = gearOf(p, uid, "item");
    const def = g ? c.items[g.defId] : undefined;
    if (!g || !def) continue;
    const scale = 1 + g.plus * def.plusPct;
    for (const m of def.mods) itemMods.push({ ...m, pct: m.pct * scale });
  }

  const cards = cardModifiers(c, p.cards);
  return {
    content: c,
    stage,
    difficulty: d,
    hero: { def: heroDef, level: owned.level },
    roster: rosterFor(p, c, heroId),
    skills: { signature, slots },
    mods: [...cards.mods, ...itemMods],
    specials: cards.specials,
    seed,
  };
}

/** Total `goldGain` bonus on the economy target, for `applyStageResult` / `stageReward`. */
export function goldGainPct(mods: Modifier[]): number {
  return sumPct(mods, "goldGain", (t) => t === "economy");
}
