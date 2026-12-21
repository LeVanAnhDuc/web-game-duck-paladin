import { BOSS_SKILL_ROUT_SHARE, BOSS_SKILL_STUN_SHARE, ENHANCE } from "../core/balance";
import { skillPower } from "../core/battle/skills";
import { skillCooldownMs } from "../core/battle/state";
import type { ContentIndex, Modifier, SkillEffect } from "../core/types";
import { t, tf } from "../i18n";
import { modifierText } from "./cardText";
import { gearTier, type Tier } from "./tiers";

/** A skill or item as the popover shows it, all text already in Vietnamese. */
export interface GearInfo {
  /** "Mưa tên +3" ("Mưa tên" at +0). */
  title: string;
  plus: number;
  tier: Tier;
  /** Units and monsters use the unit tier style (no rose glow); absent = gear. */
  tierKind?: "gear" | "unit";
  /** "Kỹ năng", "Kỹ năng ★" or "Vật phẩm". */
  type: string;
  /** What it does at the current level. */
  effect: string;
  /** "+4: …" at the next level; null at the max level and for ★ skills (never forged). */
  next: string | null;
  /** Skills: "35 năng lượng · hồi chiêu 8 giây"; items: null. */
  cost: string | null;
  maxed: boolean;
}

export interface GearRef {
  kind: "skill" | "item";
  defId: string;
  plus: number;
}

const seconds = (ms: number): string => String(Math.round(ms / 100) / 10);

/** A skill effect in one sentence, its main number scaled by `power` (core skills.ts applyEffect). */
export function skillEffectText(e: SkillEffect, power = 1): string {
  const n = (v: number): number => Math.round(v * power);
  switch (e.kind) {
    case "damage": {
      // power scales the damage, never the slow, the stun or the rout (core damageFoes)
      const hit = e.slow
        ? tf("ui.shop.effect.damageSlow", {
            n: n(e.amount),
            pct: Math.round(e.slow.pct * 100),
            s: seconds(e.slow.durationMs),
          })
        : tf("ui.shop.effect.damage", { n: n(e.amount) });
      const stunned = e.stun
        ? tf("ui.shop.effect.stun", {
            effect: hit,
            s: seconds(e.stun.ms),
            boss: seconds(e.stun.ms * BOSS_SKILL_STUN_SHARE),
          })
        : hit;
      return e.rout
        ? tf("ui.shop.effect.rout", {
            effect: stunned,
            s: seconds(e.rout.ms),
            b: seconds(e.rout.ms * BOSS_SKILL_ROUT_SHARE),
          })
        : stunned;
    }
    case "weaken":
      // power scales nothing: the pct and the time are the skill's own (core applyEffect)
      return tf("ui.shop.effect.weaken", { pct: Math.round(e.pct * 100), s: seconds(e.durationMs) });
    case "heal":
      return tf("ui.shop.effect.heal", { n: n(e.amount) });
    case "shield":
      return tf("ui.shop.effect.shield", { n: n(e.amount), s: seconds(e.durationMs) });
    case "unitEnergy":
      return tf("ui.shop.effect.unitEnergy", { n: n(e.amount) });
    case "haste": {
      const pct = Math.round(e.pct * power * 100);
      // power scales the speed, never the faster summon cooldown (core applyEffect)
      return e.summonCdPct === undefined
        ? tf("ui.shop.effect.haste", { pct, s: seconds(e.durationMs) })
        : tf("ui.shop.effect.hasteRush", { pct, s: seconds(e.durationMs), cd: Math.round(e.summonCdPct * 100) });
    }
    case "wall":
      return e.baseHeal
        ? tf("ui.shop.effect.wallHeal", { n: n(e.hp), heal: n(e.baseHeal) })
        : tf("ui.shop.effect.wall", { n: n(e.hp) });
    case "summon":
      return tf(e.offset !== undefined ? "ui.shop.effect.summonAhead" : "ui.shop.effect.summon", {
        count: e.count,
        unit: t(e.unitId),
        s: seconds(e.lifeMs * power),
      });
    case "rally":
      return tf("ui.shop.effect.rally", { pct: Math.round(e.pct * power * 100), s: seconds(e.durationMs) });
    case "trample":
      return tf("ui.shop.effect.trample", { n: n(e.amount) });
    case "inspire":
      // power scales the heal only; the borrowed max hp and the time stay
      return tf("ui.shop.effect.inspire", {
        hp: Math.round(e.hpPct * 100),
        heal: Math.round(e.healPct * power * 100),
        s: seconds(e.durationMs),
      });
  }
}

/**
 * The popover text for a skill or item at `ref.plus`, from the same scaling core uses in
 * battle: skills by skillPower (plus × plusPct and any `power` card), items by
 * pct × (1 + plus × plusPct). `mods` are the battle's modifiers (empty in the Hub).
 */
export function describeGear(c: ContentIndex, ref: GearRef, mods: Modifier[] = []): GearInfo | null {
  const plus = Math.max(0, Math.floor(ref.plus));
  const title = plus > 0 ? `${t(ref.defId)} +${plus}` : t(ref.defId);
  const maxed = plus >= ENHANCE.maxPlus;
  const nextLine = (effect: string): string => tf("ui.gear.next", { to: plus + 1, effect });
  if (ref.kind === "skill") {
    const def = c.skills[ref.defId];
    if (!def) return null;
    const effect = skillEffectText(def.effect, skillPower(def, plus, mods));
    const next = def.signature || maxed ? null : nextLine(skillEffectText(def.effect, skillPower(def, plus + 1, mods)));
    return {
      title,
      plus,
      tier: gearTier(plus),
      type: t(def.signature ? "ui.gear.type.signature" : "ui.gear.type.skill"),
      effect,
      next,
      cost: tf("ui.gear.cost", { n: def.cost, s: seconds(skillCooldownMs(def, mods)) }),
      maxed,
    };
  }
  const def = c.items[ref.defId];
  if (!def) return null;
  const at = (p: number): string => def.mods.map((m) => modifierText({ ...m, pct: m.pct * (1 + p * def.plusPct) })).join(" · ");
  return {
    title,
    plus,
    tier: gearTier(plus),
    type: t("ui.gear.type.item"),
    effect: at(plus),
    next: maxed ? null : nextLine(at(plus + 1)),
    cost: null,
    maxed,
  };
}
