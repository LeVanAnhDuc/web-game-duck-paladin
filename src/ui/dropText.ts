import { dropTable, type DropOdds } from "../core/drops";
import type { GearInstance } from "../core/profile";
import type { ContentIndex, Difficulty, StageDef } from "../core/types";
import { t, tf } from "../i18n";

/** The prep panel's drop line for the picked difficulty, from core's drop table; null on an empty pool. */
export function describeDropPool(c: ContentIndex, stage: StageDef, d: Difficulty): string | null {
  const table = dropTable(c, stage, d);
  if (!table) return null;
  return tf(stage.boss ? "ui.drops.poolBoss" : "ui.drops.pool", { pct: Math.round(table.chance * 100), total: table.entries.length, skills: table.skills, items: table.items, from: table.plus[0], to: table.plus[1] });
}

/** "Sấm sét +2": the plus is always shown, +0 included, so the roll reads as a roll. */
export function dropName(drop: GearInstance): string {
  return `${t(drop.defId)} +${drop.plus}`;
}

export function dropKindLabel(kind: GearInstance["kind"]): string {
  return t(`ui.drops.kind.${kind}`);
}

/** Width one icon takes in the prep panel's "Có thể rơi" row, gap included. */
export const DROP_ICON_SLOT = 26;

/**
 * The icons that fit a row `width` wide, the stage's own chapter first (table order otherwise).
 * k = floor(width / slot): all fit -> all, more 0; else k-1 icons, the last slot holds "+more".
 */
export function dropIconRow(entries: readonly DropOdds[], width: number, chapter: number): { shown: DropOdds[]; more: number } {
  const ordered = [...entries.filter((e) => e.chapter === chapter), ...entries.filter((e) => e.chapter !== chapter)];
  const k = Math.floor(width / DROP_ICON_SLOT);
  if (ordered.length <= k) return { shown: ordered, more: 0 };
  const shown = ordered.slice(0, Math.max(0, k - 1));
  return { shown, more: ordered.length - shown.length };
}
