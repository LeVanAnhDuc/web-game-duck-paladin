import type { ItemDef } from "../../core/types";

export const items: ItemDef[] = [
  {
    // scale armour: the hero hp line's next step over giap_la (0.2)
    id: "giap_vay",
    price: 700,
    mods: [{ target: "hero", stat: "hp", pct: 0.25 }],
    plusPct: 0.03,
  },
  {
    // provisions for the long hold at Nhu Nguyet: the unit bar fills faster, a step over bao_gao
    id: "luong_thao",
    price: 750,
    mods: [{ target: "economy", stat: "unitEnergyRegen", pct: 0.15 }],
    plusPct: 0.02,
  },
];
