import type { ItemDef } from "../../core/types";

export const items: ItemDef[] = [
  {
    id: "khien_lim",
    price: 350,
    mods: [{ target: { unitClass: "shield" }, stat: "hp", pct: 0.15 }],
    plusPct: 0.03,
  },
  {
    id: "vong_ngoc",
    price: 500,
    mods: [{ target: "hero", stat: "respawnMs", pct: -0.2 }],
    plusPct: 0.03,
  },
];
