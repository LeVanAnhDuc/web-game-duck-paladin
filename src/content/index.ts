import type { ChapterDef, ContentIndex } from "../core/types";
import { cards } from "./chapter1/cards";
import { enemyUnits } from "./chapter1/enemies";
import { heroes } from "./chapter1/heroes";
import { items } from "./chapter1/items";
import { missionTemplates } from "./chapter1/missions";
import { skills } from "./chapter1/skills";
import { stages } from "./chapter1/stages";
import { playerUnits } from "./chapter1/units";
import { cards as cards2 } from "./chapter2/cards";
import { enemyUnits as enemyUnits2 } from "./chapter2/enemies";
import { heroes as heroes2 } from "./chapter2/heroes";
import { items as items2 } from "./chapter2/items";
import { skills as skills2 } from "./chapter2/skills";
import { stages as stages2 } from "./chapter2/stages";
import { playerUnits as playerUnits2 } from "./chapter2/units";

function byId<T extends { id: string }>(list: T[]): Record<string, T> {
  return Object.fromEntries(list.map((x) => [x.id, x]));
}

/** Chapter N opens when chapter N-1's boss falls; its gift hero joins then (src/core/campaign). */
const chapters: ChapterDef[] = [
  { id: 1, heroIds: heroes.map((h) => h.id), giftHeroIds: ["giong"],
    dropIds: [
      "hoi_mau", "mua_ten", "khien", "com_nam", "sam_set", "trong_tran",
      "giap_sat", "kiem_dong", "ngoc_trai", "bao_gao", "bua_ho_menh", "cung_dai",
    ],
  },
  // giftLevel: Giong's level in the expected profile on arrival at 2-1 (pnpm sim --chapter 2)
  { id: 2, heroIds: heroes2.map((h) => h.id), giftHeroIds: ["haibatrung"], giftLevel: 17,
    dropIds: ["hoa_cong", "khi_the", "khien_lim", "vong_ngoc"],
  },
];

export const content: ContentIndex = {
  units: byId([...playerUnits, ...playerUnits2, ...enemyUnits, ...enemyUnits2]),
  heroes: byId([...heroes, ...heroes2]),
  skills: byId([...skills, ...skills2]),
  items: byId([...items, ...items2]),
  cards: byId([...cards, ...cards2]),
  stages: [...stages, ...stages2],
  missionTemplates,
  // the start gift is chapter 1's, one source of truth for both lists
  giftHeroIds: chapters[0]!.giftHeroIds,
  starterUnitIds: ["danbinh"],
  chapters,
};
