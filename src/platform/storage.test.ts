import { afterEach, describe, expect, it, vi } from "vitest";
import { content } from "../content";
import { newProfile } from "../core/profile";
import { serialize } from "../core/save";
import { backupBeforeReset, loadProfile, localSaveStorage, RESET_BACKUP_KEY, resetSessionProfile, SAVE_KEY, saveProfile } from "./storage";

function fakeStorage(blocked = false): { data: Map<string, string>; api: Storage } {
  const data = new Map<string, string>();
  const api = {
    getItem(k: string) {
      if (blocked) throw new Error("blocked");
      return data.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      if (blocked) throw new Error("blocked");
      data.set(k, v);
    },
  } as unknown as Storage;
  return { data, api };
}

afterEach(() => {
  resetSessionProfile();
  vi.unstubAllGlobals();
});

describe("localSaveStorage", () => {
  it("round-trips a value", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    const s = localSaveStorage("k");
    s.save("hello");
    expect(s.load()).toBe("hello");
    expect(s.available).toBe(true);
  });

  it("does not throw when localStorage is blocked", () => {
    const f = fakeStorage(true);
    vi.stubGlobal("window", { localStorage: f.api });
    const s = localSaveStorage("k");
    expect(s.available).toBe(false);
    expect(s.load()).toBeNull();
    expect(() => s.save("x")).not.toThrow();
    expect(s.load()).toBe("x");
  });

  it("does not throw when window.localStorage getter itself throws", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("SecurityError");
      },
    });
    const s = localSaveStorage("k");
    expect(s.available).toBe(false);
    expect(s.load()).toBeNull();
    expect(() => s.save("x")).not.toThrow();
  });
});

describe("loadProfile", () => {
  it("backs up a corrupt save before anything is written", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    f.data.set("duck-paladin.save", "{not json");
    const r = loadProfile(content);
    expect(r.status).toBe("corrupt");
    expect(f.data.get("duck-paladin.save.backup")).toBe("{not json");
  });

  it("backs up a too-new save", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    const raw = JSON.stringify({ version: 99 });
    f.data.set("duck-paladin.save", raw);
    expect(loadProfile(content).status).toBe("tooNew");
    expect(f.data.get("duck-paladin.save.backup")).toBe(raw);
  });

  it("keeps the first backup and writes a timestamped one for a different raw string", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    f.data.set("duck-paladin.save.backup", "first");
    f.data.set("duck-paladin.save", "{bad");
    loadProfile(content, undefined, undefined, () => 123);
    expect(f.data.get("duck-paladin.save.backup")).toBe("first");
    expect(f.data.get("duck-paladin.save.backup.123")).toBe("{bad");
  });

  it("does not duplicate a backup that already holds the same string", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    f.data.set("duck-paladin.save.backup", "{bad");
    f.data.set("duck-paladin.save", "{bad");
    loadProfile(content, undefined, undefined, () => 5);
    expect([...f.data.keys()].sort()).toEqual(["duck-paladin.save", "duck-paladin.save.backup"]);
  });

  it("returns a new profile and no backup when nothing is stored", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    expect(loadProfile(content).status).toBe("new");
    expect(f.data.size).toBe(0);
  });

  it("writes a repaired save back at once (a chapter gift for an old save)", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    const old = newProfile(content);
    for (let i = 1; i <= 10; i++) old.stages[`c1s${i}`] = "normal";
    f.data.set("duck-paladin.save", serialize(old));
    const r = loadProfile(content);
    expect(r.status).toBe("migrated");
    expect(JSON.parse(f.data.get("duck-paladin.save") as string).heroes.haibatrung).toBeDefined();
    // the stored save is now current: the next read is plain ok
    expect(loadProfile(content).status).toBe("ok");
  });

  it("saveProfile then loadProfile reads it back as ok", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    const p = newProfile(content);
    saveProfile(p);
    expect(f.data.get("duck-paladin.save")).toBe(serialize(p));
    expect(loadProfile(content).status).toBe("ok");
  });
});

describe("blocked localStorage", () => {
  it("keeps the latest saved profile in memory so a re-read sees it", () => {
    const f = fakeStorage(true);
    vi.stubGlobal("window", { localStorage: f.api });
    const p = { ...newProfile(content), gold: 777 };
    saveProfile(p);
    const r = loadProfile(content);
    expect(r.profile.gold).toBe(777);
    expect(r.status).toBe("ok");
    saveProfile({ ...p, gold: 5 });
    expect(loadProfile(content).profile.gold).toBe(5);
  });

  it("does not shadow a working localStorage", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    saveProfile({ ...newProfile(content), gold: 9 });
    f.data.set("duck-paladin.save", serialize({ ...newProfile(content), gold: 42 }));
    expect(loadProfile(content).profile.gold).toBe(42);
  });
});

describe("backupBeforeReset", () => {
  it("copies the raw save to the reset backup, overwriting only that key", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    f.data.set(SAVE_KEY, "current");
    f.data.set(`${SAVE_KEY}.backup`, "unreadable-old");
    f.data.set(RESET_BACKUP_KEY, "older-reset");
    backupBeforeReset();
    expect(f.data.get(RESET_BACKUP_KEY)).toBe("current");
    expect(f.data.get(`${SAVE_KEY}.backup`)).toBe("unreadable-old");
    expect(f.data.get(SAVE_KEY)).toBe("current");
  });

  it("writes nothing when there is no save", () => {
    const f = fakeStorage();
    vi.stubGlobal("window", { localStorage: f.api });
    backupBeforeReset();
    expect(f.data.has(RESET_BACKUP_KEY)).toBe(false);
  });
});
