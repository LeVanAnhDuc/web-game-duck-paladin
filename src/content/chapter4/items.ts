import type { ItemDef } from "../../core/types";

export const items: ItemDef[] = [
  {
    // oars: every unit reaches the line sooner
    id: "mai_cheo",
    price: 600,
    mods: [{ target: "units", stat: "speed", pct: 0.1 }],
    plusPct: 0.02,
  },
  {
    // iron spear heads: every spear hits harder
    id: "mui_giao_sat",
    price: 600,
    mods: [{ target: { unitClass: "spear" }, stat: "atk", pct: 0.15 }],
    plusPct: 0.03,
  },
];
