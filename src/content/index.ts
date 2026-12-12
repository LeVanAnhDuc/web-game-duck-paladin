import type { ContentIndex } from "../core/types";
import { cards } from "./chapter1/cards";
import { enemyUnits } from "./chapter1/enemies";
import { heroes } from "./chapter1/heroes";
import { items } from "./chapter1/items";
import { missionTemplates } from "./chapter1/missions";
import { skills } from "./chapter1/skills";
import { stages } from "./chapter1/stages";
import { playerUnits } from "./chapter1/units";

function byId<T extends { id: string }>(list: T[]): Record<string, T> {
  return Object.fromEntries(list.map((x) => [x.id, x]));
}

export const content: ContentIndex = {
  units: byId([...playerUnits, ...enemyUnits]),
  heroes: byId(heroes),
  skills: byId(skills),
  items: byId(items),
  cards: byId(cards),
  stages,
  missionTemplates,
  giftHeroIds: ["giong"],
  starterUnitIds: ["danbinh"],
};
