import type { ItemDef } from "../../core/types";

export const items: ItemDef[] = [
  {
    id: "giap_sat",
    price: 300,
    mods: [{ target: "hero", stat: "hp", pct: 0.15 }],
    plusPct: 0.03,
  },
  {
    id: "kiem_dong",
    price: 350,
    mods: [{ target: "hero", stat: "atk", pct: 0.15 }],
    plusPct: 0.03,
  },
  {
    id: "ngoc_trai",
    price: 450,
    mods: [{ target: "economy", stat: "skillEnergyRegen", pct: 0.12 }],
    plusPct: 0.02,
  },
  {
    id: "bao_gao",
    price: 400,
    mods: [{ target: "economy", stat: "unitEnergyRegen", pct: 0.12 }],
    plusPct: 0.02,
  },
  {
    id: "bua_ho_menh",
    price: 600,
    mods: [{ target: "base", stat: "baseHp", pct: 0.2 }],
    plusPct: 0.04,
  },
  {
    id: "cung_dai",
    price: 150,
    mods: [{ target: { unitClass: "archer" }, stat: "atk", pct: 0.12 }],
    plusPct: 0.03,
  },
];
