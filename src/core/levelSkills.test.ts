import { describe, expect, it } from "vitest";
import { content } from "../content";
import { SKILL_LEVELS } from "./balance";
import { abilityScale, auraAt, healAt, isFrontRole, isSupportRole, lerpPair, resolveLevelSkill, roleOf, skillTier, stepPair } from "./levelSkills";
import type { LevelSkillDef, UnitDef } from "./types";

const reflect: LevelSkillDef = { id: "khien_chong", effect: { kind: "reflect", pct: [0.2, 0.35] } };

describe("level skill tiers", () => {
  it("unlock at level 8 and grow strong at level 15", () => {
    expect(SKILL_LEVELS).toEqual({ unlock: 8, strong: 15 });
    expect(skillTier(7)).toBe(0);
    expect(skillTier(8)).toBe(1);
    expect(skillTier(14)).toBe(1);
    expect(skillTier(15)).toBe(2);
    expect(skillTier(20)).toBe(2);
  });

  it("is locked below level 8", () => {
    expect(resolveLevelSkill(reflect, 7)).toBeNull();
    expect(resolveLevelSkill(undefined, 20)).toBeNull();
  });

  it("interpolates shares from the unlock to the strong level, flat outside", () => {
    expect(lerpPair([0.2, 0.35], 8)).toBeCloseTo(0.2);
    expect(lerpPair([0.2, 0.35], 15)).toBeCloseTo(0.35);
    expect(lerpPair([0.2, 0.35], 20)).toBeCloseTo(0.35);
    expect(lerpPair([0.2, 0.35], 11.5)).toBeCloseTo(0.275);
    expect(resolveLevelSkill(reflect, 8)).toEqual({ kind: "reflect", pct: 0.2 });
    expect(resolveLevelSkill(reflect, 15)).toEqual({ kind: "reflect", pct: expect.closeTo(0.35) });
  });

  it("steps counts up only at the strong level", () => {
    expect(stepPair([1, 2], 8)).toBe(1);
    expect(stepPair([1, 2], 14)).toBe(1);
    expect(stepPair([1, 2], 15)).toBe(2);
  });
});

describe("chapter 1 level skills match the owner brief", () => {
  const at = (id: string, level: number) => resolveLevelSkill(content.units[id]?.levelSkill, level);

  it("khiên mây reflects 20% then 35% of melee damage", () => {
    expect(at("khienmay", 8)).toEqual({ kind: "reflect", pct: 0.2 });
    expect(at("khienmay", 15)).toMatchObject({ kind: "reflect", pct: expect.closeTo(0.35) });
  });

  it("giáo binh pierces 1 foe behind at 60%, 2 from level 15", () => {
    expect(at("giaobinh", 8)).toMatchObject({ kind: "pierce", extra: 1, pct: 0.6 });
    expect(at("giaobinh", 15)).toMatchObject({ kind: "pierce", extra: 2, pct: 0.6 });
  });

  it("cung thủ looses 3 arrows at 50% every 5th shot", () => {
    expect(at("cungthu", 8)).toMatchObject({ kind: "volley", every: 5, arrows: 3, pct: 0.5 });
  });

  it("dân binh gains 3% per nearby dân binh, at most 15%", () => {
    expect(at("danbinh", 8)).toMatchObject({ kind: "crowd", perAlly: 0.03, max: 0.15 });
  });

  it("thầy lang doubles a heal every 6 s", () => {
    expect(at("thaylang", 8)).toMatchObject({ kind: "surge", everyMs: 6000, mul: 2 });
  });

  it("trống đồng adds 10% attack speed to its aura", () => {
    expect(at("trongdong", 8)).toMatchObject({ kind: "tempo", pct: 0.1 });
  });

  it("ngựa sắt knocks back, đội tre hits 2, voi chín ngà stuns 1 s, lính đá takes 15% less", () => {
    expect(at("ngua_sat", 8)?.kind).toBe("knockback");
    expect(at("doi_tre", 8)).toEqual({ kind: "cleave", targets: 2 });
    expect(at("voi_chin_nga", 8)).toEqual({ kind: "stun", ms: 1000 });
    expect(at("son_binh", 8)).toEqual({ kind: "stoneskin", pct: 0.15 });
  });

  it("every unit and every monster has a level skill", () => {
    for (const u of Object.values(content.units)) expect(u.levelSkill, u.id).toBeDefined();
  });
});

describe("roles", () => {
  const base: Pick<UnitDef, "unitClass"> = { unitClass: "infantry" };
  it("derive from ability and class when not set", () => {
    expect(roleOf({ ...base, ability: { kind: "heal", amount: 1, radius: 1 } })).toBe("healer");
    expect(roleOf({ ...base, ability: { kind: "aura", stat: "atk", pct: 0.1, radius: 1 } })).toBe("drummer");
    expect(roleOf({ unitClass: "archer" })).toBe("ranged");
    expect(roleOf({ unitClass: "spear" })).toBe("reach");
    expect(roleOf(base)).toBe("melee");
    expect(roleOf({ ...base, role: "guard" })).toBe("guard");
  });

  it("supports are healers and drummers; the front line is melee, reach and guard", () => {
    expect(isSupportRole("healer") && isSupportRole("drummer")).toBe(true);
    expect(isSupportRole("ranged")).toBe(false);
    expect(["melee", "reach", "guard"].every((r) => isFrontRole(r as never))).toBe(true);
    expect(isFrontRole("ranged") || isFrontRole("healer")).toBe(false);
  });

  it("chapter 1 ranges: melee 30, reach 70, healer 170, drummer 150, archer 220", () => {
    const range = (id: string): number | undefined => content.units[id]?.stats.range;
    expect(range("danbinh")).toBe(30);
    expect(range("khienmay")).toBe(30);
    expect(range("son_binh")).toBe(30);
    expect(range("giaobinh")).toBe(70);
    expect(range("doi_tre")).toBe(70);
    expect(range("thaylang")).toBe(170);
    expect(range("trongdong")).toBe(150);
    expect(range("cungthu")).toBe(220);
    expect(content.units.thaylang?.stats.atk).toBe(0);
    expect(content.units.khienmay?.stats.atk).toBe(0);
    expect(content.units.khienmay?.role).toBe("guard");
  });

  it("chapter 2 units map by analogy: spears reach 70, crossbows 220, nữ binh (the cheap ★ stream, like đội tre) reach 70", () => {
    expect(content.units.nghia_binh_cuu_chan?.stats.range).toBe(70);
    expect(content.units.cung_no_nui?.stats.range).toBe(220);
    expect(content.units.nu_binh?.stats.range).toBe(70);
  });
});

describe("ability growth", () => {
  it("heals scale on the level curve", () => {
    const h = { kind: "heal", amount: 10, radius: 100 } as const;
    expect(healAt(h, 1)).toBe(10);
    expect(healAt(h, 11)).toBeCloseTo(10 * abilityScale(11));
    expect(abilityScale(11)).toBeCloseTo(1.6);
  });

  it("auras grow perLevel per level for both atk and def", () => {
    const a = { kind: "aura", stat: "atk", pct: 0.1, defPct: 0.05, perLevel: 0.01, radius: 100 } as const;
    expect(auraAt(a, 1)).toEqual({ pct: 0.1, defPct: 0.05 });
    expect(auraAt(a, 11).pct).toBeCloseTo(0.2);
    expect(auraAt(a, 11).defPct).toBeCloseTo(0.15);
    // no defPct: no def share at any level
    expect(auraAt({ kind: "aura", stat: "atk", pct: 0.1, radius: 1, perLevel: 0.01 }, 11).defPct).toBe(0);
  });
});
