import vi from "./vi.json";

const table: Record<string, string> = vi;

/** Vietnamese display name for a content id or UI key; returns the key itself when missing. */
export function t(key: string): string {
  return table[key] ?? key;
}
