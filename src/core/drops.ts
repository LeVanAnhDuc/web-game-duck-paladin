import { chapterList } from "./campaign";
import { DROPS, ENHANCE } from "./balance";
import type { GearInstance } from "./profile";
import type { ContentIndex, Difficulty, StageDef } from "./types";

export interface DropOdds {
  kind: GearInstance["kind"];
  defId: string;
  plus: [number, number];
  /** Share of the weight, 0..1. */
  chance: number;
  /** The chapter whose `dropIds` listed this piece. */
  chapter: number;
}

/** What winning a stage can drop (FR-60), read from the same data `applyStageResult` rolls. */
export interface DropTable {
  /** Chance a won stage drops at all: 1 on a boss stage, else by difficulty. */
  chance: number;
  entries: DropOdds[];
  /** Lowest and highest plus over every entry. */
  plus: [number, number];
  skills: number;
  items: number;
}

/** Plus range of a drop in chapter `chapter` (ADR-0016): normal [N-1, N], boss [N, N+1], capped. */
export function dropPlusRange(chapter: number, boss: boolean): [number, number] {
  const lo = boss ? chapter : chapter - 1;
  const clamp = (n: number) => Math.min(ENHANCE.maxPlus, Math.max(0, n));
  return [clamp(lo), clamp(lo + 1)];
}

/** The stage's drop odds; null only when the pool is empty. Chapters <= the stage's feed it, the newest weighted up. */
export function dropTable(c: ContentIndex, stage: StageDef, d: Difficulty): DropTable | null {
  const weighted: { kind: GearInstance["kind"]; defId: string; weight: number; chapter: number }[] = [];
  for (const ch of chapterList(c)) {
    if (ch.id > stage.chapter) continue;
    const weight = ch.id === stage.chapter ? DROPS.newestWeight : DROPS.olderWeight;
    for (const defId of ch.dropIds) {
      const kind = c.skills[defId] ? "skill" : c.items[defId] ? "item" : null;
      if (kind) weighted.push({ kind, defId, weight, chapter: ch.id });
    }
  }
  if (weighted.length === 0) return null;
  const total = weighted.reduce((s, e) => s + e.weight, 0);
  const plus = dropPlusRange(stage.chapter, stage.boss);
  return {
    chance: stage.boss ? 1 : DROPS.chance[d],
    entries: weighted.map((e): DropOdds => ({ kind: e.kind, defId: e.defId, plus: [plus[0], plus[1]], chance: e.weight / total, chapter: e.chapter })),
    plus,
    skills: weighted.filter((e) => e.kind === "skill").length,
    items: weighted.filter((e) => e.kind === "item").length,
  };
}

/** True when `drop` is the only piece of its kind and def in `gear` (the result screen's "Mới!"). */
export function isNewDrop(gear: readonly GearInstance[], drop: GearInstance): boolean {
  return !gear.some((g) => g.uid !== drop.uid && g.kind === drop.kind && g.defId === drop.defId);
}
