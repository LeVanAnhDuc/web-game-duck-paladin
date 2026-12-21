import type { ItemDef } from "../../core/types";

export const items: ItemDef[] = [
  {
    // the great sabre: the hero atk line's next step over guom_thuan_thien (0.2)
    id: "dai_dao",
    price: 800,
    mods: [{ target: "hero", stat: "atk", pct: 0.25 }],
    plusPct: 0.03,
  },
  {
    // the military governor's seal (Khuc Thua Du took the title in 905): the skill bar fills
    // faster, a step over ngoc_trai (0.12)
    id: "an_tiet_do",
    price: 850,
    mods: [{ target: "economy", stat: "skillEnergyRegen", pct: 0.15 }],
    plusPct: 0.02,
  },
];
