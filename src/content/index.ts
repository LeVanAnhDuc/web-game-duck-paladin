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
import { cards as cards3 } from "./chapter3/cards";
import { enemyUnits as enemyUnits3 } from "./chapter3/enemies";
import { heroes as heroes3 } from "./chapter3/heroes";
import { items as items3 } from "./chapter3/items";
import { skills as skills3 } from "./chapter3/skills";
import { stages as stages3 } from "./chapter3/stages";
import { playerUnits as playerUnits3 } from "./chapter3/units";
import { cards as cards4 } from "./chapter4/cards";
import { enemyUnits as enemyUnits4 } from "./chapter4/enemies";
import { heroes as heroes4 } from "./chapter4/heroes";
import { items as items4 } from "./chapter4/items";
import { skills as skills4 } from "./chapter4/skills";
import { stages as stages4 } from "./chapter4/stages";
import { playerUnits as playerUnits4 } from "./chapter4/units";
import { cards as cards5 } from "./chapter5/cards";
import { enemyUnits as enemyUnits5 } from "./chapter5/enemies";
import { heroes as heroes5 } from "./chapter5/heroes";
import { items as items5 } from "./chapter5/items";
import { skills as skills5 } from "./chapter5/skills";
import { stages as stages5 } from "./chapter5/stages";
import { playerUnits as playerUnits5 } from "./chapter5/units";
import { cards as cards6 } from "./chapter6/cards";
import { enemyUnits as enemyUnits6 } from "./chapter6/enemies";
import { heroes as heroes6 } from "./chapter6/heroes";
import { items as items6 } from "./chapter6/items";
import { skills as skills6 } from "./chapter6/skills";
import { stages as stages6 } from "./chapter6/stages";
import { playerUnits as playerUnits6 } from "./chapter6/units";
import { cards as cards7 } from "./chapter7/cards";
import { enemyUnits as enemyUnits7 } from "./chapter7/enemies";
import { heroes as heroes7 } from "./chapter7/heroes";
import { items as items7 } from "./chapter7/items";
import { skills as skills7 } from "./chapter7/skills";
import { stages as stages7 } from "./chapter7/stages";
import { playerUnits as playerUnits7 } from "./chapter7/units";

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
  // giftLevel: Giong's level in the expected profile on arrival at 3-1 (pnpm sim --chapter 3)
  { id: 3, heroIds: heroes3.map((h) => h.id), giftHeroIds: ["lybi"], giftLevel: 24,
    dropIds: ["da_lan", "phong_hoa_dai", "lay_no_dong", "giap_la"],
  },
  // giftLevel: Giong's level in the expected profile on arrival at 4-1 (pnpm sim --chapter 4)
  { id: 4, heroIds: heroes4.map((h) => h.id), giftHeroIds: ["ngoquyen"], giftLevel: 26,
    dropIds: ["thuyen_moi", "hoi_dien_hong", "mai_cheo", "mui_giao_sat"],
  },
  // giftLevel: Giong's level in the expected profile on arrival at 5-1 (pnpm sim --chapter 5)
  { id: 5, heroIds: heroes5.map((h) => h.id), giftHeroIds: ["quangtrung"], giftLevel: 28,
    dropIds: ["hoa_phao", "an_tet_som", "guom_thuan_thien", "co_lenh"],
  },
  // giftLevel: Giong's level in the expected profile on arrival at 6-1 (pnpm sim --chapter 6),
  // the cap since 5-6
  { id: 6, heroIds: heroes6.map((h) => h.id), giftHeroIds: ["lythuongkiet"], giftLevel: 30,
    dropIds: ["tien_phat_che_nhan", "chien_luy_nhu_nguyet", "giap_vay", "luong_thao"],
  },
  // giftLevel: the cap; chapter 7 plays past the cap, ADR-0018 (enemy power, not level)
  { id: 7, heroIds: heroes7.map((h) => h.id), giftHeroIds: ["phunghung"], giftLevel: 30,
    dropIds: ["trong_hoi_duong_lam", "luy_tre_lang", "dai_dao", "an_tiet_do"],
  },
];

export const content: ContentIndex = {
  units: byId([
    ...playerUnits, ...playerUnits2, ...playerUnits3, ...playerUnits4, ...playerUnits5, ...playerUnits6, ...playerUnits7,
    ...enemyUnits, ...enemyUnits2, ...enemyUnits3, ...enemyUnits4, ...enemyUnits5, ...enemyUnits6, ...enemyUnits7,
  ]),
  heroes: byId([...heroes, ...heroes2, ...heroes3, ...heroes4, ...heroes5, ...heroes6, ...heroes7]),
  skills: byId([...skills, ...skills2, ...skills3, ...skills4, ...skills5, ...skills6, ...skills7]),
  items: byId([...items, ...items2, ...items3, ...items4, ...items5, ...items6, ...items7]),
  cards: byId([...cards, ...cards2, ...cards3, ...cards4, ...cards5, ...cards6, ...cards7]),
  stages: [...stages, ...stages2, ...stages3, ...stages4, ...stages5, ...stages6, ...stages7],
  missionTemplates,
  // the start gift is chapter 1's, one source of truth for both lists
  giftHeroIds: chapters[0]!.giftHeroIds,
  starterUnitIds: ["danbinh"],
  chapters,
};
