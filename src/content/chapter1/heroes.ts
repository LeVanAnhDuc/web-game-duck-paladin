import type { HeroDef } from "../../core/types";

export const heroes: HeroDef[] = [
  {
    id: "giong",
    affinity: "plain",
    signatureSkillId: "nho_tre",
    uniqueUnitIds: ["ngua_sat", "doi_tre"],
    price: 0,
    levelPriceBase: 80,
    stats: { hp: 600, atk: 30, atkIntervalMs: 800, range: 45, speed: 120, size: 1.3 },
  },
  {
    id: "sontinh",
    affinity: "mountain",
    signatureSkillId: "doi_non",
    uniqueUnitIds: ["voi_chin_nga", "son_binh"],
    price: 1500,
    levelPriceBase: 100,
    stats: { hp: 750, atk: 24, atkIntervalMs: 900, range: 60, speed: 100, size: 1.4 },
  },
];
