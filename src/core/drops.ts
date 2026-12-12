import type { GearInstance } from "./profile";
import type { DropEntry, StageDef } from "./types";

export interface DropOdds {
  kind: DropEntry["kind"];
  defId: string;
  plus: [number, number];
  /** Share of the weight, 0..1. */
  chance: number;
}

/** What a won boss stage can drop (spec 5.11), read from the same data `applyStageResult` rolls. */
export interface DropTable {
  entries: DropOdds[];
  /** Lowest and highest plus over every entry. */
  plus: [number, number];
  skills: number;
  items: number;
}

/** The stage's drop odds; null when winning it never drops anything (not a boss, or no table). */
export function dropTable(stage: StageDef): DropTable | null {
  const drops = stage.drops;
  if (!stage.boss || !drops || drops.length === 0) return null;
  const total = drops.reduce((s, d) => s + d.weight, 0);
  const entries = drops.map(
    (d): DropOdds => ({ kind: d.kind, defId: d.defId, plus: [d.plus[0], d.plus[1]], chance: total > 0 ? d.weight / total : 0 }),
  );
  return {
    entries,
    plus: [Math.min(...drops.map((d) => d.plus[0])), Math.max(...drops.map((d) => d.plus[1]))],
    skills: drops.filter((d) => d.kind === "skill").length,
    items: drops.filter((d) => d.kind === "item").length,
  };
}

/** True when `drop` is the only piece of its kind and def in `gear` (the result screen's "Mới!"). */
export function isNewDrop(gear: readonly GearInstance[], drop: GearInstance): boolean {
  return !gear.some((g) => g.uid !== drop.uid && g.kind === drop.kind && g.defId === drop.defId);
}
