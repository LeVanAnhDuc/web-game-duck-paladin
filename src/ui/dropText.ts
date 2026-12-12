import { dropTable } from "../core/drops";
import type { GearInstance } from "../core/profile";
import type { StageDef } from "../core/types";
import { t, tf } from "../i18n";

/** The prep panel's boss-drop line, from core's drop table; null when the stage drops nothing. */
export function describeDropPool(stage: StageDef): string | null {
  const table = dropTable(stage);
  if (!table) return null;
  return tf("ui.drops.pool", { total: table.entries.length, skills: table.skills, items: table.items, from: table.plus[0], to: table.plus[1] });
}

/** "Sấm sét +2": the plus is always shown, +0 included, so the roll reads as a roll. */
export function dropName(drop: GearInstance): string {
  return `${t(drop.defId)} +${drop.plus}`;
}

export function dropKindLabel(kind: GearInstance["kind"]): string {
  return t(`ui.drops.kind.${kind}`);
}
