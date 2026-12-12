import vi from "./vi.json";

const table: Record<string, string> = vi;

/** Vietnamese display name for a content id or UI key; returns the key itself when missing. */
export function t(key: string): string {
  return table[key] ?? key;
}

/** `t(key)` with `{name}` placeholders filled from `vars`; unknown placeholders stay as written. */
export function tf(key: string, vars: Record<string, string | number>): string {
  return t(key).replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}
