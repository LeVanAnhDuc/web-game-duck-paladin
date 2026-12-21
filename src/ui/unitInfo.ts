import { SKILL_LEVELS } from "../core/balance";
import { enemyStats } from "../core/battle/state";
import { roleOf, skillAt, skillTier, type ResolvedSkill } from "../core/levelSkills";
import { enemyLevelFor, enemyPowerFor, resolveStats } from "../core/stats";
import type { CombatStats, ContentIndex, Difficulty, StageDef, UnitDef } from "../core/types";
import { t, tf } from "../i18n";
import type { GearInfo } from "./gearInfo";
import { unitTier } from "./tiers";

const pct = (v: number): number => Math.round(v * 100);
const secs = (ms: number): string => String(Math.round(ms / 100) / 10);
/** A count, whole or (monsters ramp smoothly, ADR-0012) with one decimal, Vietnamese comma. */
const cnt = (v: number): string => String(Math.round(v * 10) / 10).replace(".", ",");

/** One level skill's effect in a sentence, at the numbers it fights with. */
export function skillEffectLine(k: ResolvedSkill): string {
  switch (k.kind) {
    case "reflect":
      return tf("ui.unitSkill.reflect", { pct: pct(k.pct) });
    case "pierce":
      return tf("ui.unitSkill.pierce", { n: cnt(k.extra), pct: pct(k.pct) });
    case "volley":
      return tf("ui.unitSkill.volley", { n: cnt(k.every), arrows: k.arrows, pct: pct(k.pct) });
    case "crowd":
      return tf("ui.unitSkill.crowd", { pct: pct(k.perAlly), max: pct(k.max) });
    case "surge":
      return tf("ui.unitSkill.surge", { s: secs(k.everyMs), mul: k.mul });
    case "tempo":
      return tf("ui.unitSkill.tempo", { pct: pct(k.pct) });
    case "knockback":
      return tf("ui.unitSkill.knockback", { n: Math.round(k.distance) });
    case "cleave":
      return tf("ui.unitSkill.cleave", { n: cnt(k.targets) });
    case "stun":
      return tf("ui.unitSkill.stun", { s: secs(k.ms) });
    case "stoneskin":
      return tf("ui.unitSkill.stoneskin", { pct: pct(k.pct) });
  }
}

/** Where a unit's level skill stands at `level`. */
export interface SkillState {
  /** i18n key = display name ("Khiên chông"). */
  id: string;
  name: string;
  tier: 0 | 1 | 2;
  unlocked: boolean;
  /** "Mở ở cấp 8" while locked, "Cấp 8 · mạnh hơn ở cấp 15", "Cấp 15 · tối đa". */
  status: string;
  /** The effect now (locked: as it will be at the unlock level). */
  effect: string;
  /** The effect at the strong level, while below it; null from it on. */
  strong: string | null;
}

/** `smooth`: a monster's skill, whose counts ramp between the unlock and strong levels. */
export function skillState(def: Pick<UnitDef, "levelSkill">, level: number, smooth = false): SkillState | null {
  const s = def.levelSkill;
  if (!s) return null;
  const tier = skillTier(level);
  const shown = tier === 0 ? SKILL_LEVELS.unlock : level;
  const status =
    tier === 0
      ? tf("ui.unitSkill.locked", { n: SKILL_LEVELS.unlock })
      : tier === 1
        ? tf("ui.unitSkill.tier1", { n: SKILL_LEVELS.strong })
        : t("ui.unitSkill.tier2");
  return {
    id: s.id,
    name: t(s.id),
    tier,
    unlocked: tier > 0,
    status,
    effect: skillEffectLine(skillAt(s.effect, shown, smooth)),
    strong: tier === 2 ? null : skillEffectLine(skillAt(s.effect, SKILL_LEVELS.strong, smooth)),
  };
}

/** "Cận chiến · tầm 30". */
export function roleLine(def: UnitDef, range = def.stats.range): string {
  return tf("ui.role.line", { role: t(`ui.role.${roleOf(def)}`), range: Math.round(range) });
}

/** What the role itself does, for supports and guards (heal, aura, shield); null for fighters. */
export function abilityLine(def: UnitDef): string | null {
  const a = def.ability;
  if (a?.kind === "heal") return tf("ui.shop.ability.heal", { n: a.amount });
  if (a?.kind === "aura") {
    const base = tf("ui.shop.ability.aura", { pct: pct(a.pct), stat: t(`ui.card.stat.${a.stat}`) });
    return a.defPct !== undefined ? `${base} · ${tf("ui.unitInfo.auraDef", { pct: pct(a.defPct) })}` : base;
  }
  if (def.block !== undefined) return tf("ui.unitInfo.block", { pct: pct((def.defense ?? 0) + def.block) });
  return null;
}

const statsLine = (s: CombatStats): string =>
  tf("ui.unitInfo.stats", { hp: Math.round(s.hp), atk: Math.round(s.atk * 10) / 10 });

/**
 * The popover for a unit or monster at `level` (FR-40's card, reused): title with the level,
 * role and range, the level skill now, the next step (unlock or strong level), and the stats.
 * `stats` defaults to the unit's at that level with no gear (enemies: pass enemyStats).
 */
export function describeUnit(def: UnitDef, level: number, stats?: CombatStats, skill?: SkillState | null): GearInfo {
  const st = stats ?? resolveStats(def.stats, { level, buffed: false, mods: [], match: () => false });
  const sk = skill === undefined ? skillState(def, level) : skill;
  const ability = abilityLine(def);
  const skillText = sk ? `${sk.name}: ${sk.effect}` : null;
  const effect = [ability, skillText].filter((x): x is string => x !== null).join(" · ") || statsLine(st);
  const next = sk === null ? null : sk.unlocked ? (sk.strong === null ? sk.status : `${sk.status}: ${sk.strong}`) : sk.status;
  return {
    title: tf("ui.unitInfo.title", { name: t(def.id), n: level }),
    plus: 0,
    tier: unitTier(level),
    tierKind: "unit",
    type: roleLine(def, st.range),
    effect,
    next,
    cost: statsLine(st),
    maxed: sk?.tier === 2,
  };
}

/** One monster kind on a stage, as the prep "Quân địch" step shows it. */
export interface RosterEntry {
  id: string;
  def: UnitDef;
  level: number;
  /** "elite" / "boss" for the final-round monster, else its share of the pool (0..1). */
  kind: "pool" | "elite" | "boss";
  share: number;
  stats: CombatStats;
  skill: SkillState | null;
}

/**
 * The stage's monsters at a difficulty: every pool id once in pool order (with its share of
 * the picks), then the elite, then the boss. Stats at the battle's enemy level and the stage's
 * enemy power (ADR-0018), skills at the stage's Normal level: difficulty moves stats only (ADR-0012).
 */
export function enemyRoster(c: ContentIndex, stage: StageDef, d: Difficulty): RosterEntry[] {
  const level = enemyLevelFor(stage, d);
  const skillLevel = enemyLevelFor(stage, "normal");
  const power = enemyPowerFor(stage);
  const out: RosterEntry[] = [];
  const entry = (id: string, kind: RosterEntry["kind"], share: number): void => {
    const def = c.units[id];
    if (!def) return;
    out.push({ id, def, level, kind, share, stats: enemyStats(def, level, power), skill: skillState(def, skillLevel, true) });
  };
  const counts = new Map<string, number>();
  for (const id of stage.enemyPool) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [id, n] of counts) entry(id, "pool", n / stage.enemyPool.length);
  if (stage.boss && stage.bossId) entry(stage.bossId, "boss", 0);
  else entry(stage.eliteId, "elite", 0);
  return out;
}
