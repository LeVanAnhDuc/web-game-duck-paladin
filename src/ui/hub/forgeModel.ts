import { ENHANCE } from "../../core/balance";
import { enhance, enhanceCost, previewEnhance } from "../../core/forge";
import { isEquipped, type Fail, type GearInstance, type Profile } from "../../core/profile";
import type { Rng } from "../../core/rng";
import type { ContentIndex, SkillEffect } from "../../core/types";
import { t, tf } from "../../i18n";
import { fxCount } from "../../scenes/battle/fx/pool";
import { effectName } from "../cardText";

/** What the forge has picked: the piece to enhance and up to 5 materials, by uid. */
export interface ForgeSelection {
  targetUid: string | null;
  materialUids: string[];
}

export const emptySelection = (): ForgeSelection => ({ targetUid: null, materialUids: [] });

/** One piece in the forge's inventory list. */
export interface ForgeGear {
  gear: GearInstance;
  /** Hero wearing it, or null. Worn gear can be enhanced but never used up. */
  equippedBy: string | null;
  role: "target" | "material" | null;
}

/** Why a piece cannot go into a material slot (core would refuse it as `invalid`). */
export type MaterialRefusal = "noTarget" | "self" | "equipped" | "duplicate" | "full";

/**
 * Gear the forge can work with: common skills and items, in purchase order. ★ skills
 * never enter the inventory (core refuses them), and are filtered here all the same.
 */
export function forgeInventory(p: Profile, c: ContentIndex, sel: ForgeSelection): ForgeGear[] {
  return p.gear
    .filter((g) => (g.kind === "skill" ? c.skills[g.defId] !== undefined && !c.skills[g.defId]?.signature : c.items[g.defId] !== undefined))
    .map((gear) => {
      let equippedBy: string | null = null;
      for (const [heroId, l] of Object.entries(p.loadouts)) {
        if (l.items.includes(gear.uid) || l.skills.includes(gear.uid)) {
          equippedBy = heroId;
          break;
        }
      }
      const role = gear.uid === sel.targetUid ? "target" : sel.materialUids.includes(gear.uid) ? "material" : null;
      return { gear, equippedBy, role };
    });
}

/** The same rules core's `plan` applies to a material, named one by one for the player. */
export function materialRefusal(p: Profile, sel: ForgeSelection, uid: string): MaterialRefusal | null {
  if (sel.targetUid === null) return "noTarget";
  if (uid === sel.targetUid) return "self";
  if (sel.materialUids.includes(uid)) return "duplicate";
  if (isEquipped(p, uid)) return "equipped";
  if (sel.materialUids.length >= ENHANCE.maxMaterials) return "full";
  return null;
}

export const refusalText = (r: MaterialRefusal): string =>
  r === "full" ? tf("ui.forge.error.full", { max: ENHANCE.maxMaterials }) : t(`ui.forge.error.${r}`);

/** Drops uids that no longer exist or can no longer be used (after a forge, a sale, an equip). */
export function cleanSelection(p: Profile, sel: ForgeSelection): ForgeSelection {
  const has = (uid: string): boolean => p.gear.some((g) => g.uid === uid);
  const targetUid = sel.targetUid !== null && has(sel.targetUid) ? sel.targetUid : null;
  if (targetUid === null) return emptySelection();
  const materialUids = sel.materialUids
    .filter((uid, i, all) => has(uid) && uid !== targetUid && !isEquipped(p, uid) && all.indexOf(uid) === i)
    .slice(0, ENHANCE.maxMaterials);
  return { targetUid, materialUids };
}

/**
 * A tap on a piece of the inventory. With no target it becomes the target; tapping the
 * target again clears everything; tapping a material takes it out; any other piece is
 * added as a material when the rules allow it, else the reason is returned.
 */
export function tapInventory(
  p: Profile,
  sel: ForgeSelection,
  uid: string,
): { selection: ForgeSelection; refusal: MaterialRefusal | null } {
  if (sel.targetUid === null) return { selection: { targetUid: uid, materialUids: [] }, refusal: null };
  if (uid === sel.targetUid) return { selection: emptySelection(), refusal: null };
  if (sel.materialUids.includes(uid)) {
    return { selection: { ...sel, materialUids: sel.materialUids.filter((m) => m !== uid) }, refusal: null };
  }
  const refusal = materialRefusal(p, sel, uid);
  if (refusal) return { selection: sel, refusal };
  return { selection: { ...sel, materialUids: [...sel.materialUids, uid] }, refusal: null };
}

/** What the right-hand column shows for the current selection. */
export interface ForgePreview {
  target: GearInstance | null;
  /** Success chance 0…1 (core's maxRate × fill). */
  rate: number;
  /** How full the bar is, 0…1. */
  fill: number;
  /** Chance with a full bar at this level. */
  maxRate: number;
  /** Gold the attempt costs; shown even when the attempt is not possible. */
  gold: number;
  /** Gold still missing, 0 when affordable. */
  shortBy: number;
  canForge: boolean;
  /** Why "Rèn" is disabled, in Vietnamese; null when it is enabled. */
  blocker: string | null;
  /** "+5 → +6: sát thương 180 → 192 (+60%)", or the max-level note. */
  nextLine: string;
}

const failText = (reason: Fail["reason"]): string => t(`ui.forge.error.${reason}`);

export function forgePreview(p: Profile, c: ContentIndex, sel: ForgeSelection): ForgePreview {
  const target = sel.targetUid === null ? undefined : p.gear.find((g) => g.uid === sel.targetUid);
  if (!target) {
    return { target: null, rate: 0, fill: 0, maxRate: 0, gold: 0, shortBy: 0, canForge: false, blocker: t("ui.forge.pickTarget"), nextLine: "" };
  }
  const maxed = target.plus >= ENHANCE.maxPlus;
  const maxRate = maxed ? 0 : (ENHANCE.maxRate[target.plus] ?? 0);
  const gold = maxed ? 0 : enhanceCost(c, target);
  const shortBy = Math.max(0, gold - p.gold);
  const base = { target, maxRate, gold, shortBy, nextLine: nextLevelLine(c, target) };
  if (maxed) return { ...base, rate: 0, fill: 0, canForge: false, blocker: failText("maxLevel") };
  if (sel.materialUids.length === 0) return { ...base, rate: 0, fill: 0, canForge: false, blocker: t("ui.forge.error.noMaterial") };
  const r = previewEnhance(p, c, target.uid, sel.materialUids);
  if (!r.ok) return { ...base, rate: 0, fill: 0, canForge: false, blocker: failText(r.reason) };
  const blocker = shortBy > 0 ? tf("ui.forge.short", { n: shortBy }) : null;
  return { ...base, rate: r.rate, fill: r.fill, canForge: blocker === null, blocker };
}

/** "35", "8", "2.4": a chance as a percent, one decimal below 10%. */
export function ratePct(rate: number): string {
  const pct = rate * 100;
  return String(pct >= 10 ? Math.round(pct) : Math.round(pct * 10) / 10);
}

const pctNum = (x: number): string => String(Math.round(x * 1000) / 10);

/** The main number a skill effect scales with its power, and its unit. */
function skillValue(e: SkillEffect): { value: number; pct: boolean } {
  switch (e.kind) {
    case "damage":
    case "heal":
    case "shield":
    case "unitEnergy":
    case "trample":
      return { value: e.amount, pct: false };
    case "haste":
    case "rally":
      return { value: e.pct, pct: true };
    case "wall":
      return { value: e.hp, pct: false };
    case "summon":
      // power scales only how long the summoned units stay
      return { value: e.lifeMs / 1000, pct: false };
    case "inspire":
      // power scales only the heal share, not the borrowed max hp
      return { value: e.healPct, pct: true };
    case "weaken":
      // only ★ skills weaken, and ★ skills are never forged (power scales nothing here)
      return { value: e.pct, pct: true };
  }
}

/**
 * The effect of the next level, from the same scaling core uses in battle (skills: power
 * 1 + plus × plusPct; items: each pct × (1 + plus × plusPct)).
 */
export function nextLevelLine(c: ContentIndex, g: GearInstance): string {
  if (g.plus >= ENHANCE.maxPlus) return tf("ui.forge.maxed", { n: g.plus });
  const to = g.plus + 1;
  if (g.kind === "skill") {
    const def = c.skills[g.defId];
    if (!def) return "";
    const { value, pct } = skillValue(def.effect);
    const at = (plus: number): string => {
      const v = value * (1 + plus * def.plusPct);
      return pct ? `${pctNum(v)}%` : String(Math.round(v));
    };
    const effect = tf("ui.forge.skillEffect", {
      stat: t(`ui.forge.stat.${def.effect.kind}`),
      now: at(g.plus),
      next: at(to),
      bonus: pctNum(to * def.plusPct),
    });
    return tf("ui.forge.next", { from: g.plus, to, effect });
  }
  const def = c.items[g.defId];
  if (!def) return "";
  const effect = def.mods
    .map((m) => {
      const at = (plus: number): string => {
        const v = m.pct * (1 + plus * def.plusPct);
        return `${v < 0 ? "" : "+"}${pctNum(v)}%`;
      };
      return tf("ui.forge.itemEffect", { now: at(g.plus), next: at(to), effect: effectName(m) });
    })
    .join(" · ");
  return tf("ui.forge.next", { from: g.plus, to, effect });
}

export type ForgeRun =
  | { ok: true; profile: Profile; success: boolean; /** The target's level after the roll. */ plus: number; defId: string }
  | { ok: false; reason: Fail["reason"]; message: string };

/** One attempt through core `enhance`; the roll comes from `rng` (the UI's, never saved). */
export function forgeRun(p: Profile, c: ContentIndex, sel: ForgeSelection, rng: Rng): ForgeRun {
  if (sel.targetUid === null) return { ok: false, reason: "invalid", message: t("ui.forge.pickTarget") };
  const r = enhance(p, c, sel.targetUid, sel.materialUids, rng);
  if (!r.ok) return { ok: false, reason: r.reason, message: failText(r.reason) };
  const g = r.profile.gear.find((x) => x.uid === sel.targetUid) as GearInstance;
  return { ok: true, profile: r.profile, success: r.success, plus: g.plus, defId: g.defId };
}

/** The failure line: at +0 there is no level to keep, so it says "keeps its level". */
export const failLine = (plus: number): string => (plus > 0 ? tf("ui.forge.fail", { n: plus }) : t("ui.forge.failZero"));

/** Timeline of the forge's result effect, ms from the tap. */
export const FORGE_FX = {
  /** The hammer lands. */
  strike: 260,
  /** Everything is gone; the forge takes taps again. */
  end: 1900,
} as const;

/** Particles per result burst: full normally, 30% under reduced motion (MASTER §7). */
export function forgeBurst(success: boolean, reduced: boolean): { sparks: number; smoke: number; perMaterial: number } {
  return {
    sparks: fxCount(success ? 26 : 6, reduced),
    smoke: success ? 0 : fxCount(10, reduced),
    perMaterial: fxCount(5, reduced),
  };
}

/** Sideways shake (px) of a failed piece `ms` after the blow; none under reduced motion. */
export function failShake(ms: number, reduced: boolean): number {
  if (reduced || ms < 0 || ms > 420) return 0;
  return Math.sin(ms / 22) * 7 * (1 - ms / 420);
}
