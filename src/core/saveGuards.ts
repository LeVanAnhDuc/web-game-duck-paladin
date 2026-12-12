/** Hand-written guards for untrusted save data. `Bad` means the shape is unrecoverable. */

export class Bad extends Error {}

export type Dict = Record<string, unknown>;

export function isDict(v: unknown): v is Dict {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function dict(v: unknown): Dict {
  if (!isDict(v)) throw new Bad("expected object");
  return v;
}

export function list(v: unknown): unknown[] {
  if (!Array.isArray(v)) throw new Bad("expected array");
  return v;
}

export function num(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Bad("expected number");
  return v;
}

/** Tracks whether any value had to be changed on the way in. */
export interface Tracker {
  changed: boolean;
}

/** Integer clamped to [min, max]; flags the tracker when the input was altered. */
export function clampInt(v: unknown, min: number, max: number, t: Tracker): number {
  const n = num(v);
  const out = Math.min(max, Math.max(min, Math.floor(n)));
  if (out !== n) t.changed = true;
  return out;
}

export function clampNum(v: unknown, min: number, max: number, t: Tracker): number {
  const n = num(v);
  const out = Math.min(max, Math.max(min, n));
  if (out !== n) t.changed = true;
  return out;
}
