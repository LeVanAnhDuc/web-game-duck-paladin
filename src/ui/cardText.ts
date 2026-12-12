import type { CardDef, ContentIndex, ModTarget, Modifier, SpecialBonus } from "../core/types";
import { cardLevelPct } from "../core/cards";
import { t, tf } from "../i18n";

/** What a card pick shows, all text already in Vietnamese. */
export interface CardText {
  name: string;
  /** Current level and the level the pick gives. */
  from: number;
  to: number;
  maxLevel: number;
  /** "+4% công lính giáo mỗi cấp" */
  perLevel: string;
  /** What reaching the max level unlocks, e.g. "+8% máu lính giáo". */
  maxBonus: string;
  /** True when this pick lands on the max level (the max bonus switches on). */
  reachesMax: boolean;
  /**
   * The card's total now and after the pick, "Hồi năng lượng lính +27% → +30%"; at the max
   * level "… +45% (tối đa)". The max bonus is not counted in it (it has its own line).
   */
  value: string;
}

/** "4", "2.5", "-10": a fraction as a percent number without float noise. */
const pctNum = (pct: number): string => String(Math.round(pct * 1000) / 10);
const signed = (pct: number): string => (pct < 0 ? pctNum(pct) : `+${pctNum(pct)}`);
const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** The thing a modifier acts on, as a noun phrase ("" for base / economy: the stat says it). */
function targetName(target: ModTarget): string {
  if (typeof target === "string") return target === "units" || target === "hero" ? t(`ui.card.target.${target}`) : "";
  if ("unitClass" in target) return t(`ui.card.class.${target.unitClass}`);
  if ("unitId" in target) return t(target.unitId);
  return t(target.skillId);
}

/** "công lính giáo", "sức mạnh Nhổ tre", "máu nhà". */
export function effectName(m: Modifier): string {
  return [t(`ui.card.stat.${m.stat}`), targetName(m.target)].filter((s) => s !== "").join(" ");
}

/** "+15% máu anh hùng": one modifier as a line (cards, shop items). */
export function modifierText(m: Modifier): string {
  return tf("ui.card.mod", { pct: signed(m.pct), effect: effectName(m) });
}

function specialText(b: SpecialBonus): string {
  switch (b.kind) {
    case "pierce":
      return tf("ui.card.special.pierce", { pct: pctNum(b.pct) });
    case "repeatSkill":
      return tf("ui.card.special.repeatSkill", { skill: t(b.skillId) });
    case "killEnergy":
      return tf("ui.card.special.killEnergy", { n: b.amount });
  }
}

/**
 * The card's text for a pick from `level` to `level + 1`, generated from its CardDef so
 * the ~30 cards need no hand-written descriptions. Unknown ids give the id as the name.
 */
export function describeCard(content: ContentIndex, cardId: string, level: number): CardText {
  const def: CardDef | undefined = content.cards[cardId];
  if (!def) {
    return { name: t(cardId), from: level, to: level, maxLevel: level, perLevel: "", maxBonus: "", reachesMax: false, value: "" };
  }
  const from = Math.min(Math.max(level, 0), def.maxLevel);
  const to = Math.min(from + 1, def.maxLevel);
  const effect = capitalize(effectName(def.perLevel));
  const value =
    from >= def.maxLevel
      ? tf("ui.card.valueMax", { effect, value: signed(cardLevelPct(def, from)) })
      : tf("ui.card.value", { effect, from: signed(cardLevelPct(def, from)), to: signed(cardLevelPct(def, to)) });
  return {
    name: t(cardId),
    from,
    to,
    maxLevel: def.maxLevel,
    perLevel: tf("ui.card.perLevel", { mod: modifierText(def.perLevel) }),
    maxBonus: "kind" in def.maxBonus ? specialText(def.maxBonus) : modifierText(def.maxBonus),
    reachesMax: from < def.maxLevel && to === def.maxLevel,
    value,
  };
}

/** Code-drawn card icons for the cards no skill, item or unit art fits (art/icons GLYPHS). */
export const CARD_GLYPHS = [
  "speed",
  "gold",
  "respawn",
  "star",
  "unitRegen",
  "skillRegen",
  "unitCooldown",
  "skillCooldown",
] as const;
export type CardGlyph = (typeof CARD_GLYPHS)[number];

/**
 * Cards whose stat an older card already pictures (the level-20 regen cards share their
 * stat with the level-5 energy cards): their own glyph keeps the two apart on an offer.
 */
const CARD_GLYPH: Partial<Record<string, CardGlyph>> = {
  card_unit_regen: "unitRegen",
  card_skill_regen: "skillRegen",
};

export type CardIcon =
  | { kind: "icon"; id: string }
  | { kind: "unit"; id: string }
  | { kind: "glyph"; id: CardGlyph };

/** Hero / base / economy stats drawn with the matching item's icon. */
const STAT_ICON: Partial<Record<Modifier["stat"], string>> = {
  atk: "kiem_dong",
  hp: "giap_sat",
  baseHp: "bua_ho_menh",
  unitEnergyRegen: "bao_gao",
  skillEnergyRegen: "ngoc_trai",
};
const STAT_GLYPH: Partial<Record<Modifier["stat"], CardGlyph>> = {
  speed: "speed",
  goldGain: "gold",
  respawnMs: "respawn",
  unitCooldown: "unitCooldown",
  skillCooldown: "skillCooldown",
};

/**
 * The picture for a card: the skill's icon for skill cards, a unit portrait for unit and
 * ★ cards (a class card shows the first owned unit of that class, else the first in the
 * content), and an item icon or a code glyph for hero and economy cards.
 */
export function cardIcon(content: ContentIndex, cardId: string, ownedUnits: readonly string[] = []): CardIcon {
  const def = content.cards[cardId];
  if (!def) return { kind: "glyph", id: "star" };
  const own = CARD_GLYPH[cardId];
  if (own) return { kind: "glyph", id: own };
  const { target, stat } = def.perLevel;
  if (typeof target === "object") {
    if ("skillId" in target) return { kind: "icon", id: target.skillId };
    if ("unitId" in target) return { kind: "unit", id: target.unitId };
    const ofClass = Object.values(content.units).filter(
      (u) => u.side === "player" && u.unitClass === target.unitClass,
    );
    const owned = ofClass.find((u) => ownedUnits.includes(u.id));
    const common = ofClass.find((u) => u.heroId === undefined);
    const pick = owned ?? common ?? ofClass[0];
    if (pick) return { kind: "unit", id: pick.id };
    return { kind: "glyph", id: "star" };
  }
  const item = STAT_ICON[stat];
  if (item && content.items[item]) return { kind: "icon", id: item };
  return { kind: "glyph", id: STAT_GLYPH[stat] ?? "star" };
}
