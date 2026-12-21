import type { ItemDef } from "../../core/types";

export const items: ItemDef[] = [
  {
    // a bronze crossbow trigger: every archer hits harder (cung dai's chapter 3 step)
    id: "lay_no_dong",
    price: 550,
    mods: [{ target: { unitClass: "archer" }, stat: "atk", pct: 0.15 }],
    plusPct: 0.03,
  },
  {
    // lamellar armour for the hero
    id: "giap_la",
    price: 450,
    mods: [{ target: "hero", stat: "hp", pct: 0.2 }],
    plusPct: 0.03,
  },
];
