import { describe, expect, it } from "vitest";
import { content } from "../../content";
import { buyGear, equip, newProfile, type Profile } from "../../core/profile";
import {
  equipInPrep,
  heroGrid,
  hubTabs,
  nextUnlockedStage,
  prepModel,
  presetProfile,
  presetStageNodes,
  stageNodes,
  stageUnlocked,
} from "./hubModel";

const won = (p: Profile, ...ids: [string, "easy" | "normal" | "hard"][]): Profile => {
  const next = structuredClone(p);
  for (const [id, d] of ids) next.stages[id] = d;
  return next;
};

/** A fresh profile with gold and the given gear bought. */
function withGear(kinds: ["skill" | "item", string][]): Profile {
  let p: Profile = { ...newProfile(content), gold: 100_000 };
  for (const [kind, id] of kinds) {
    const r = buyGear(p, content, kind, id);
    if (!r.ok) throw new Error(`buy ${id}: ${r.reason}`);
    p = r.profile;
  }
  return p;
}

describe("hubTabs", () => {
  it("lists the map, shop, barracks, forge and prep views", () => {
    expect(hubTabs).toEqual(["map", "shop", "barracks", "forge", "settings", "prep"]);
  });
});

describe("stageUnlocked", () => {
  const fresh = newProfile(content);

  it("opens only stage 1 on a fresh profile", () => {
    expect(stageUnlocked(fresh, content, 1)).toBe(true);
    for (let i = 2; i <= 10; i++) expect(stageUnlocked(fresh, content, i)).toBe(false);
  });

  it("opens stage 2 after winning stage 1 on easy, and nothing further", () => {
    const p = won(fresh, ["c1s1", "easy"]);
    expect(stageUnlocked(p, content, 2)).toBe(true);
    expect(stageUnlocked(p, content, 3)).toBe(false);
  });

  it("rejects stages that do not exist", () => {
    expect(stageUnlocked(fresh, content, 0)).toBe(false);
    expect(stageUnlocked(fresh, content, 11)).toBe(false);
  });
});

describe("stageNodes", () => {
  it("reports terrain, lock state and the best difficulty won", () => {
    const p = won(newProfile(content), ["c1s1", "hard"], ["c1s2", "normal"]);
    const nodes = stageNodes(p, content);
    expect(nodes).toHaveLength(10);
    expect(nodes[0]).toMatchObject({ index: 1, id: "c1s1", terrain: "village", unlocked: true, best: "hard" });
    expect(nodes[1]).toMatchObject({ index: 2, unlocked: true, best: "normal" });
    expect(nodes[2]).toMatchObject({ index: 3, unlocked: true, best: null });
    expect(nodes[3]).toMatchObject({ index: 4, unlocked: false, best: null });
    expect(nodes[9]?.boss).toBe(true);
  });
});

describe("nextUnlockedStage", () => {
  it("is the next stage only once the profile has unlocked it", () => {
    const fresh = newProfile(content);
    expect(nextUnlockedStage(fresh, content, 1)).toBeNull();
    expect(nextUnlockedStage(won(fresh, ["c1s1", "easy"]), content, 1)).toBe(2);
    const all = won(fresh, ...Array.from({ length: 10 }, (_, i): [string, "easy"] => [`c1s${i + 1}`, "easy"]));
    // the boss of chapter 1 opens chapter 2: the next stage is 2-1, campaign position 11
    expect(nextUnlockedStage(all, content, 10)).toBe(11);
    expect(nextUnlockedStage(all, content, 11)).toBeNull();
  });
});

describe("presets", () => {
  it("the save preset uses the save; the dev expected preset opens every stage on a stronger profile", () => {
    const saved = newProfile(content);
    expect(presetProfile("save", saved, content, 6)).toBe(saved);
    const expected = presetProfile("expected", saved, content, 6);
    expect(expected).not.toBe(saved);
    expect(expected.heroes.giong?.level).toBeGreaterThan(1);
    expect(presetStageNodes("save", saved, content).filter((n) => n.unlocked)).toHaveLength(1);
    expect(presetStageNodes("expected", saved, content).every((n) => n.unlocked)).toBe(true);
  });
});

describe("prepModel", () => {
  it("lists owned heroes, empty slots and no gear on a fresh profile", () => {
    const m = prepModel(newProfile(content), content, "giong");
    expect(m.heroIds).toEqual(["giong"]);
    expect(m.heroId).toBe("giong");
    expect(m.signatureSkillId).toBe("nho_tre");
    expect(m.skillSlots).toHaveLength(3);
    expect(m.itemSlots).toHaveLength(2);
    expect(m.skillSlots.every((s) => s.gear === null)).toBe(true);
    expect(m.skills).toEqual([]);
    expect(m.items).toEqual([]);
  });

  it("falls back to the first owned hero for an unowned id", () => {
    expect(prepModel(newProfile(content), content, "sontinh").heroId).toBe("giong");
  });

  it("shows equipped gear in its slot and marks it on the owned list", () => {
    let p = withGear([["skill", "hoi_mau"], ["skill", "mua_ten"], ["item", "giap_sat"]]);
    const [s1, s2, i1] = p.gear;
    p = (equip(p, "giong", { kind: "skill", index: 1 }, s1!.uid) as { profile: Profile }).profile;
    p = (equip(p, "giong", { kind: "item", index: 0 }, i1!.uid) as { profile: Profile }).profile;
    const m = prepModel(p, content, "giong");
    expect(m.skillSlots[1]?.gear?.defId).toBe("hoi_mau");
    expect(m.itemSlots[0]?.gear?.defId).toBe("giap_sat");
    expect(m.skills.map((g) => [g.gear.defId, g.equippedBy, g.slot])).toEqual([
      ["hoi_mau", "giong", 1],
      ["mua_ten", null, null],
    ]);
    expect(m.items[0]).toMatchObject({ equippedBy: "giong", slot: 0 });
    expect(s2).toBeDefined();
  });
});

describe("equipInPrep", () => {
  it("equips through core and unequips with null", () => {
    const p = withGear([["skill", "hoi_mau"]]);
    const uid = p.gear[0]!.uid;
    const r = equipInPrep(p, content, "giong", { kind: "skill", index: 0 }, uid);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.profile.loadouts.giong?.skills[0]).toBe(uid);
    const off = equipInPrep(r.profile, content, "giong", { kind: "skill", index: 0 }, null);
    expect(off.ok && off.profile.loadouts.giong?.skills[0]).toBeNull();
  });

  it("rejects a second copy of a skill with a readable reason", () => {
    let p = withGear([["skill", "hoi_mau"], ["skill", "hoi_mau"]]);
    const [a, b] = p.gear;
    p = (equip(p, "giong", { kind: "skill", index: 0 }, a!.uid) as { profile: Profile }).profile;
    const r = equipInPrep(p, content, "giong", { kind: "skill", index: 1 }, b!.uid);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe("invalid");
    expect(r.messageKey).toBe("ui.prep.error.duplicateSkill");
  });

  it("maps other core failures to their own message keys", () => {
    const p = withGear([["item", "giap_sat"]]);
    const r = equipInPrep(p, content, "sontinh", { kind: "item", index: 0 }, p.gear[0]!.uid);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.messageKey).toBe("ui.prep.error.notOwned");
    const wrongKind = equipInPrep(p, content, "giong", { kind: "skill", index: 0 }, p.gear[0]!.uid);
    expect(!wrongKind.ok && wrongKind.messageKey).toBe("ui.prep.error.invalid");
  });
});

describe("heroGrid", () => {
  const card = { w: 128, h: 168, gap: 14 };
  const AVAIL_W = 272; // hero column: from its left edge to 16 px before the loadout column
  const AVAIL_H = 376; // about what the panel leaves between the hero label and the difficulty row

  it("keeps every card inside the column and clear of the others for 1 to 6 heroes", () => {
    for (let n = 1; n <= 6; n++) {
      const g = heroGrid(n, AVAIL_W, AVAIL_H, card);
      const boxes = Array.from({ length: n }, (_, i) => ({ ...g.at(i), w: g.w, h: g.h }));
      for (const b of boxes) {
        expect(b.x + b.w, `n=${n} right edge`).toBeLessThanOrEqual(AVAIL_W);
        expect(b.y + b.h, `n=${n} bottom edge`).toBeLessThanOrEqual(AVAIL_H);
      }
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const a = boxes[i]!;
          const b = boxes[j]!;
          const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
          expect(apart, `n=${n} cards ${i} and ${j}`).toBe(true);
        }
    }
  });

  it("keeps the full card for one or two heroes and wraps from the third", () => {
    expect(heroGrid(2, AVAIL_W, AVAIL_H, card)).toMatchObject({ cols: 2, rows: 1, h: 168 });
    expect(heroGrid(3, AVAIL_W, AVAIL_H, card)).toMatchObject({ cols: 2, rows: 2, h: 168 });
  });
});
