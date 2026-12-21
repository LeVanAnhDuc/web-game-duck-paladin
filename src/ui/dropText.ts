import { dropTable } from "../core/drops";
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
