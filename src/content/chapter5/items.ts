import type { ItemDef } from "../../core/types";

export const items: ItemDef[] = [
  {
    // the Thuan Thien sword: the hero line's +0.05 step over kiem_dong (design §5.6)
    id: "guom_thuan_thien",
    price: 650,
    mods: [{ target: "hero", stat: "atk", pct: 0.2 }],
    plusPct: 0.03,
  },
  {
    // the command flag: the summons come back sooner
    id: "co_lenh",
    price: 700,
    mods: [{ target: "economy", stat: "unitCooldown", pct: -0.1 }],
    plusPct: 0.02,
  },
];
