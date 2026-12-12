import { describe, expect, it } from "vitest";
import { ENHANCE, ITEM_SLOTS, LEVEL, SKILL_SLOTS } from "./balance";
import { newProfile, type Profile } from "./profile";
import { MIGRATIONS, parseSave, serialize } from "./save";
import { testContent as c } from "./testFixtures";

/** A populated profile that is valid against the fixture content. */
function sample(): Profile {
  const p = newProfile(c);
  p.gold = 123;
  p.heroes.giong = { level: 5 };
  p.units.militia = { level: 7 };
  p.gear.push({ uid: "g1", kind: "item", defId: "bronzeHelm", plus: 2 });
  p.gear.push({ uid: "g2", kind: "skill", defId: "fireRain", plus: 1 });
  p.nextUid = 3;
  (p.loadouts.giong as { items: (string | null)[] }).items[0] = "g1";
  (p.loadouts.giong as { skills: (string | null)[] }).skills[1] = "g2";
  p.cards.drill = 1;
  p.stages.c1s1 = "hard";
  p.settings.volume = 0.4;
  return p;
}

const parseObj = (o: unknown) => parseSave(JSON.stringify(o), c);
const mutated = (fn: (p: Record<string, any>) => void) => {
  const p = structuredClone(sample()) as unknown as Record<string, any>;
  fn(p);
  return parseObj(p);
};

describe("parseSave basics", () => {
  it("round-trips a profile unchanged", () => {
    const p = sample();
    const r = parseSave(serialize(p), c);
    expect(r.status).toBe("ok");
    expect(r.profile).toEqual(p);
  });

  it("round-trips a fresh profile", () => {
    const p = newProfile(c);
    expect(parseSave(serialize(p), c)).toEqual({ profile: p, status: "ok" });
  });

  it("returns a new profile for null", () => {
    expect(parseSave(null, c)).toEqual({ profile: newProfile(c), status: "new" });
  });

  it.each(["{oops", "[]", "null", "42", '"text"', '{"version":0}', "{}", '{"version":1}'])(
    "treats %s as corrupt without throwing",
    (raw) => {
      const r = parseSave(raw, c);
      expect(r.status).toBe("corrupt");
      expect(r.profile).toEqual(newProfile(c));
    },
  );

  it.each([
    ["version 99", '{"version":99}'],
    ["unreadable v3", '{"version":3,"gold":5}'],
    ["v2-shaped v3", JSON.stringify({ ...sample(), version: 3 })],
  ])(
    "reports a save from a newer game version (%s) as tooNew, not corrupt",
    (_name, raw) => {
      const r = parseSave(raw, c);
      expect(r.status).toBe("tooNew");
      expect(r.profile).toEqual(newProfile(c));
    },
  );

  it.each([
    ["gold as string", (p: Record<string, any>) => (p.gold = "9")],
    ["heroes as array", (p: Record<string, any>) => (p.heroes = [])],
    ["gear as object", (p: Record<string, any>) => (p.gear = {})],
    ["settings missing", (p: Record<string, any>) => delete p.settings],
    ["hero level as string", (p: Record<string, any>) => (p.heroes.giong.level = "5")],
    ["loadout items not array", (p: Record<string, any>) => (p.loadouts.giong.items = 5)],
    ["nextUid missing", (p: Record<string, any>) => delete p.nextUid],
  ])("treats a bad shape (%s) as corrupt", (_name, fn) => {
    expect(mutated(fn).status).toBe("corrupt");
  });
});

describe("parseSave malformed gear entries", () => {
  it.each([
    ["not an object", (p: Record<string, any>) => p.gear.push(7)],
    ["uid not a string", (p: Record<string, any>) => p.gear.push({ uid: 3, kind: "item", defId: "bronzeHelm", plus: 0 })],
    ["unknown kind", (p: Record<string, any>) => p.gear.push({ uid: "g3", kind: "rune", defId: "bronzeHelm", plus: 0 })],
    ["plus not a number", (p: Record<string, any>) => p.gear.push({ uid: "g3", kind: "item", defId: "bronzeHelm", plus: "x" })],
  ])("drops one malformed entry (%s) and keeps the rest of the save", (_name, fn) => {
    const r = mutated(fn);
    expect(r.status).toBe("migrated");
    expect(r.profile.gear).toEqual(sample().gear);
    expect(r.profile.gold).toBe(123);
  });

  it("nulls a loadout slot whose gear entry was malformed", () => {
    const r = mutated((p) => (p.gear[0] = { uid: "g1", kind: "item" }));
    expect(r.status).toBe("migrated");
    expect(r.profile.gear.map((g) => g.uid)).toEqual(["g2"]);
    expect(r.profile.loadouts.giong?.items[0]).toBeNull();
  });
});

describe("parseSave unknown ids", () => {
  it("drops unknown cards and marks migrated", () => {
    const r = mutated((p) => (p.cards.ghostCard = 2));
    expect(r.status).toBe("migrated");
    expect(r.profile.cards).toEqual({ drill: 1 });
  });

  it("drops unknown heroes with their loadouts", () => {
    const r = mutated((p) => {
      p.heroes.ghost = { level: 3 };
      p.loadouts.ghost = { items: [null, null], skills: [null, null, null] };
    });
    expect(r.status).toBe("migrated");
    expect(r.profile.heroes.ghost).toBeUndefined();
    expect(r.profile.loadouts.ghost).toBeUndefined();
  });

  it("drops unknown units, gear defIds and stage ids", () => {
    const r = mutated((p) => {
      p.units.ghostUnit = { level: 2 };
      p.gear.push({ uid: "g3", kind: "item", defId: "ghostItem", plus: 0 });
      p.nextUid = 4;
      p.stages.ghostStage = "easy";
    });
    expect(r.status).toBe("migrated");
    expect(r.profile.units.ghostUnit).toBeUndefined();
    expect(r.profile.gear.map((g) => g.uid)).toEqual(["g1", "g2"]);
    expect(r.profile.stages).toEqual({ c1s1: "hard" });
  });

  it("drops gear whose kind does not match its def table", () => {
    const r = mutated((p) => p.gear.push({ uid: "g3", kind: "skill", defId: "bronzeHelm", plus: 0 }));
    expect(r.status).toBe("migrated");
    expect(r.profile.gear).toHaveLength(2);
  });
});

describe("parseSave range checks", () => {
  it("clamps gold to a non-negative integer", () => {
    expect(mutated((p) => (p.gold = -5)).profile.gold).toBe(0);
    const r = mutated((p) => (p.gold = 10.7));
    expect(r.profile.gold).toBe(10);
    expect(r.status).toBe("migrated");
  });

  it("clamps hero and unit levels to LEVEL range", () => {
    const r = mutated((p) => {
      p.heroes.giong.level = 999;
      p.units.militia.level = 0;
    });
    expect(r.status).toBe("migrated");
    expect(r.profile.heroes.giong?.level).toBe(LEVEL.max);
    expect(r.profile.units.militia?.level).toBe(LEVEL.min);
  });

  it("clamps gear plus to 0..maxPlus", () => {
    const r = mutated((p) => {
      p.gear[0].plus = 50;
      p.gear[1].plus = -2;
    });
    expect(r.status).toBe("migrated");
    expect(r.profile.gear[0]?.plus).toBe(ENHANCE.maxPlus);
    expect(r.profile.gear[1]?.plus).toBe(0);
  });

  it("clamps card level to 1..maxLevel", () => {
    const max = c.cards.drill?.maxLevel as number;
    const hi = mutated((p) => (p.cards.drill = max + 5));
    expect(hi.profile.cards.drill).toBe(max);
    expect(hi.status).toBe("migrated");
    expect(mutated((p) => (p.cards.drill = 0)).profile.cards.drill).toBe(1);
  });

  it("drops stage values that are not a difficulty", () => {
    const r = mutated((p) => (p.stages.c1s1 = "nightmare"));
    expect(r.status).toBe("migrated");
    expect(r.profile.stages).toEqual({});
  });

  it("clamps volume to 0..1", () => {
    expect(mutated((p) => (p.settings.volume = 3)).profile.settings.volume).toBe(1);
    const r = mutated((p) => (p.settings.volume = -1));
    expect(r.profile.settings.volume).toBe(0);
    expect(r.status).toBe("migrated");
  });

  it.each([["missing", undefined], ["unknown word", "sometimes"], ["a number", 1]])(
    "repairs a reduced-motion choice that is %s to auto",
    (_name, v) => {
      const r = mutated((p) => {
        if (v === undefined) delete p.settings.reducedMotion;
        else p.settings.reducedMotion = v;
      });
      expect(r.profile.settings.reducedMotion).toBe("auto");
      expect(r.status).toBe("migrated");
    },
  );

  it("keeps a valid reduced-motion choice", () => {
    const r = mutated((p) => (p.settings.reducedMotion = "off"));
    expect(r.status).toBe("ok");
    expect(r.profile.settings.reducedMotion).toBe("off");
  });

  it("clamps negative nextUid", () => {
    const r = mutated((p) => (p.nextUid = -4));
    expect(r.profile.nextUid).toBe(3);
    expect(r.status).toBe("migrated");
  });
});

describe("parseSave loadouts", () => {
  it("nulls uids pointing at missing gear", () => {
    const r = mutated((p) => (p.loadouts.giong.items[1] = "g77"));
    expect(r.status).toBe("migrated");
    expect(r.profile.loadouts.giong?.items[1]).toBeNull();
    expect(r.profile.loadouts.giong?.items[0]).toBe("g1");
  });

  it("nulls a uid whose gear was dropped as unknown", () => {
    const r = mutated((p) => {
      p.gear[0].defId = "ghostItem";
    });
    expect(r.status).toBe("migrated");
    expect(r.profile.loadouts.giong?.items[0]).toBeNull();
  });

  it("adds an empty loadout for an owned hero without one", () => {
    const r = mutated((p) => {
      p.heroes.sonTinh = { level: 1 };
      p.units.waterArcher = { level: 1 };
    });
    expect(r.status).toBe("migrated");
    expect(r.profile.loadouts.sonTinh).toEqual({
      items: Array.from({ length: ITEM_SLOTS }, () => null),
      skills: Array.from({ length: SKILL_SLOTS }, () => null),
    });
  });

  it("fixes loadout arrays of the wrong length", () => {
    const r = mutated((p) => (p.loadouts.giong.skills = ["g2"]));
    expect(r.status).toBe("migrated");
    expect(r.profile.loadouts.giong?.skills).toEqual(["g2", null, null]);
  });
});

describe("parseSave gifts and uids", () => {
  it("re-adds a missing gift hero, its loadout and star units", () => {
    const r = mutated((p) => {
      delete p.heroes.giong;
      delete p.loadouts.giong;
      delete p.units.ironHorse;
    });
    expect(r.status).toBe("migrated");
    expect(r.profile.heroes.giong).toEqual({ level: LEVEL.min });
    expect(r.profile.loadouts.giong).toBeDefined();
    expect(r.profile.units.ironHorse).toEqual({ level: LEVEL.min });
  });

  it("re-adds a missing starter unit", () => {
    const r = mutated((p) => delete p.units.militia);
    expect(r.status).toBe("migrated");
    expect(r.profile.units.militia).toEqual({ level: LEVEL.min });
  });

  it("adds missing star units of an owned non-gift hero", () => {
    const r = mutated((p) => {
      p.heroes.sonTinh = { level: 2 };
      p.loadouts.sonTinh = { items: [null, null], skills: [null, null, null] };
    });
    expect(r.status).toBe("migrated");
    expect(r.profile.units.waterArcher).toEqual({ level: LEVEL.min });
  });

  it("raises nextUid above every existing gear uid", () => {
    const r = mutated((p) => {
      p.gear[1].uid = "g9";
      p.loadouts.giong.skills[1] = "g9";
      p.nextUid = 2;
    });
    expect(r.status).toBe("migrated");
    expect(r.profile.nextUid).toBe(10);
  });

  it("drops duplicate gear uids", () => {
    const r = mutated((p) => (p.gear[1].uid = "g1"));
    expect(r.status).toBe("migrated");
    expect(r.profile.gear).toHaveLength(1);
  });
});

describe("v1 -> v2 migration (settings.reducedMotion)", () => {
  /** A save exactly as version 1 wrote it: settings held only the volume. */
  const v1 = (): Record<string, unknown> => {
    const p = structuredClone(sample()) as unknown as Record<string, any>;
    p.version = 1;
    p.settings = { volume: 0.4 };
    return p;
  };

  it("upgrades a v1 save, keeps all progress and the volume, and follows the device for motion", () => {
    const r = parseObj(v1());
    expect(r.status).toBe("migrated");
    expect(r.profile).toEqual({ ...sample(), settings: { volume: 0.4, reducedMotion: "auto" } });
    expect(r.profile.version).toBe(2);
  });

  it("the upgrade step itself is pure and only touches version and settings", () => {
    const old = v1();
    const copy = structuredClone(old);
    const out = MIGRATIONS[1]!(old) as Record<string, any>;
    expect(old).toEqual(copy);
    expect(out.version).toBe(2);
    expect(out.settings).toEqual({ volume: 0.4, reducedMotion: "auto" });
    expect({ ...out, version: 1, settings: copy.settings }).toEqual(copy);
  });

  it("a migrated save reads back as ok", () => {
    const once = parseObj(v1()).profile;
    expect(parseSave(serialize(once), c).status).toBe("ok");
  });

  it("a v1 save with no settings object stays corrupt", () => {
    const old = v1();
    delete old.settings;
    expect(parseObj(old).status).toBe("corrupt");
  });
});
