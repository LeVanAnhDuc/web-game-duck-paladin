import { ENHANCE, ENHANCE_COST_PCT, GEAR_PLUS_PRICE_STEP } from "./balance";
import { isEquipped, type Fail, type GearInstance, type Profile } from "./profile";
import type { Rng } from "./rng";
import type { ContentIndex } from "./types";

const fail = (reason: Fail["reason"]): Fail => ({ ok: false, reason });

function basePrice(c: ContentIndex, g: GearInstance): number {
  const def = g.kind === "skill" ? c.skills[g.defId] : c.items[g.defId];
  return def?.price ?? 0;
}

/** How much a piece fills the forge bar when used as a material. */
export function materialValue(c: ContentIndex, g: GearInstance): number {
  return basePrice(c, g) * (1 + g.plus * GEAR_PLUS_PRICE_STEP);
}

/** Material value needed to fill the bar for the next level. */
export function requiredValue(c: ContentIndex, target: GearInstance): number {
  return basePrice(c, target) * (target.plus + 1);
}

export function enhanceCost(c: ContentIndex, target: GearInstance): number {
  return Math.round(basePrice(c, target) * ENHANCE_COST_PCT * (target.plus + 1));
}

type Plan = { target: GearInstance; materials: GearInstance[]; rate: number; fill: number; gold: number };

function plan(p: Profile, c: ContentIndex, targetUid: string, materialUids: string[]): Plan | Fail {
  const target = p.gear.find((g) => g.uid === targetUid);
  if (!target) return fail("invalid");
  const targetDef = target.kind === "skill" ? c.skills[target.defId] : c.items[target.defId];
  if (!targetDef) return fail("invalid");
  if (target.kind === "skill" && c.skills[target.defId]?.signature) return fail("invalid");
  if (target.plus >= ENHANCE.maxPlus) return fail("maxLevel");
  if (materialUids.length < 1 || materialUids.length > ENHANCE.maxMaterials) return fail("invalid");
  if (new Set(materialUids).size !== materialUids.length) return fail("invalid");
  const materials: GearInstance[] = [];
  for (const uid of materialUids) {
    const m = p.gear.find((g) => g.uid === uid);
    if (!m || m.uid === target.uid || isEquipped(p, m.uid)) return fail("invalid");
    materials.push(m);
  }
  const required = requiredValue(c, target);
  const total = materials.reduce((s, m) => s + materialValue(c, m), 0);
  const fill = required > 0 ? Math.min(1, total / required) : 1;
  const rate = (ENHANCE.maxRate[target.plus] ?? 0) * fill;
  return { target, materials, rate, fill, gold: enhanceCost(c, target) };
}

export function previewEnhance(
  p: Profile,
  c: ContentIndex,
  targetUid: string,
  materialUids: string[],
): { ok: true; rate: number; fill: number; gold: number } | Fail {
  const r = plan(p, c, targetUid, materialUids);
  if ("ok" in r) return r;
  return { ok: true, rate: r.rate, fill: r.fill, gold: r.gold };
}

export function enhance(
  p: Profile,
  c: ContentIndex,
  targetUid: string,
  materialUids: string[],
  rng: Rng,
): { ok: true; profile: Profile; success: boolean } | Fail {
  const r = plan(p, c, targetUid, materialUids);
  if ("ok" in r) return r;
  if (p.gold < r.gold) return fail("insufficientGold");
  const success = rng.next() < r.rate;
  const next = structuredClone(p);
  next.gold -= r.gold;
  next.gear = next.gear.filter((g) => !materialUids.includes(g.uid));
  if (success) (next.gear.find((g) => g.uid === targetUid) as GearInstance).plus += 1;
  return { ok: true, profile: next, success };
}
