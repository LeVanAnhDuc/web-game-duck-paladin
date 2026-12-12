import { parseSave, serialize, type SaveStatus, type SaveStorage } from "../core/save";
import type { Profile } from "../core/profile";
import type { ContentIndex } from "../core/types";
import { content } from "../content";

export const SAVE_KEY = "duck-paladin.save";

export interface LocalSaveStorage extends SaveStorage {
  /** False once localStorage proved unusable (blocked, private mode, quota). */
  available: boolean;
}

/**
 * In-memory copy per key, used only once localStorage proved unusable, so the session
 * keeps its progress (the hub re-reads the save after every battle).
 */
const sessionMemory = new Map<string, string>();

/** Forgets the in-memory fallback saves (tests). */
export function resetSessionProfile(): void {
  sessionMemory.clear();
}

/** localStorage-backed save. Never throws: when storage is blocked it falls back to this session's memory. */
export function localSaveStorage(key: string = SAVE_KEY): LocalSaveStorage {
  const self: LocalSaveStorage = {
    available: true,
    load(): string | null {
      if (!self.available) return sessionMemory.get(key) ?? null;
      try {
        return window.localStorage.getItem(key);
      } catch {
        self.available = false;
        return sessionMemory.get(key) ?? null;
      }
    },
    save(data: string): void {
      if (self.available) {
        try {
          window.localStorage.setItem(key, data);
          return;
        } catch {
          self.available = false;
        }
      }
      sessionMemory.set(key, data);
    },
  };
  try {
    window.localStorage.getItem(key);
  } catch {
    self.available = false;
  }
  return self;
}

export interface LoadedProfile {
  profile: Profile;
  status: SaveStatus;
}

/**
 * Reads the profile. A `migrated` profile (upgraded or repaired, e.g. a chapter gift granted
 * to an old save) is written back at once, so what the game shows is what is stored. For
 * `corrupt` / `tooNew` the raw string is copied to `<key>.backup` before anything else can
 * overwrite it. An existing backup is never overwritten: the
 * first one is kept, and a different raw string goes to `<key>.backup.<timestamp>`.
 */
export function loadProfile(
  c: ContentIndex = content,
  storage: SaveStorage = localSaveStorage(),
  openBackup: (key: string) => SaveStorage = (key) => localSaveStorage(key),
  now: () => number = Date.now,
): LoadedProfile {
  const raw = storage.load();
  const result = parseSave(raw, c);
  if ((result.status === "corrupt" || result.status === "tooNew") && raw !== null) {
    const first = openBackup(`${SAVE_KEY}.backup`);
    const existing = first.load();
    if (existing === null) first.save(raw);
    else if (existing !== raw) openBackup(`${SAVE_KEY}.backup.${now()}`).save(raw);
  }
  if (result.status === "migrated") storage.save(serialize(result.profile));
  return result;
}
export function saveProfile(p: Profile, storage: SaveStorage = localSaveStorage()): void {
  storage.save(serialize(p));
}

/** Where "Xóa dữ liệu" keeps the last save, apart from the corrupt / tooNew backups. */
export const RESET_BACKUP_KEY = `${SAVE_KEY}.backup.reset`;

/**
 * Copies the raw stored save to RESET_BACKUP_KEY before a reset overwrites it (that key
 * only: the `.backup` of an unreadable save is never touched). Nothing stored, nothing copied.
 */
export function backupBeforeReset(
  storage: SaveStorage = localSaveStorage(),
  backup: SaveStorage = localSaveStorage(RESET_BACKUP_KEY),
): void {
  const raw = storage.load();
  if (raw !== null) backup.save(raw);
}
