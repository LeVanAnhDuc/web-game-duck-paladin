import type Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import { SKILL_LEVELS } from "../../core/balance";
import { enemyPowerFor } from "../../core/stats";
import type { Difficulty, StageDef } from "../../core/types";
import { t, tf } from "../../i18n";
import { iconImage } from "../cardPick";
import { clampText, compactLayout, textStyleFor } from "../hud/draw";
import { tierStyle, unitTier, type Tier } from "../tiers";
import { describeUnit, enemyRoster, roleLine } from "../unitInfo";
import type { HubContext } from "./panel";
import { LIST_BAR, LIST_PAD, ScrollList } from "./scrollList";
import { tap, tierPlate } from "./widgets";

const { color, css, stroke } = TOKENS;

/** Roster grid per layout: one row of up to 8 on a wide screen, two rows of 4 on a phone. */
const GRID = {
  wide: { cols: 8, w: 142, h: 232, gap: 10, pic: 84 },
  compact: { cols: 4, w: 224, h: 150, gap: 12, pic: 72 },
} as const;

/**
 * The skill badge (FR-47): a gold seal with a four-point spark, ringed twice once the skill is
 * at full strength (level 15). Centred on (x, y).
 */
export function skillBadge(s: Phaser.Scene, layer: Phaser.GameObjects.Container, x: number, y: number, strong: boolean, r = 12): void {
  const g = s.add.graphics();
  if (strong) {
    g.fillStyle(color.ink, 1);
    g.fillCircle(x, y, r + 4);
    g.fillStyle(color.ngheHi, 1);
    g.fillCircle(x, y, r + 2.5);
  }
  g.fillStyle(color.nghe, 1);
  g.fillCircle(x, y, r);
  g.lineStyle(stroke.small, color.ink, 1);
  g.strokeCircle(x, y, r);
  g.fillStyle(color.ink, 1);
  const k = r * 0.72;
  const w = r * 0.24;
  g.fillTriangle(x, y - k, x - w, y, x + w, y);
  g.fillTriangle(x, y + k, x - w, y, x + w, y);
  g.fillTriangle(x - k, y, x, y - w, x, y + w);
  g.fillTriangle(x + k, y, x, y - w, x, y + w);
  layer.add(g);
}

/**
 * The prep "Quân địch" step (FR-46): every monster kind of the stage at the chosen
 * difficulty's enemy level, with portrait, name, level (tier colour, FR-41), role and range,
 * how often it comes, and its level skill (badge once unlocked). Hover or hold a cell for the
 * unit popover (FR-40's card). Drawn between `top` and `bottom`.
 */
export function drawEnemyStep(ctx: HubContext, stage: StageDef, difficulty: Difficulty, top: number, bottom: number, scroll: { scroll: number }): void {
  const { scene: s, layer, area, mt } = ctx;
  const roster = enemyRoster(content, stage, difficulty);
  const level = roster[0]?.level ?? 1;
  const compact = compactLayout(s);
  const grid = compact ? GRID.compact : GRID.wide;
  const left = area.x + 28;

  // past the level cap the stage's enemy power rides beside the level (ADR-0018)
  const power = enemyPowerFor(stage);
  const titleText = tf("ui.prep.enemies.title", { n: level, difficulty: t(`ui.difficulty.${difficulty}`) });
  const powerText = power > 1 ? ` · ${tf("ui.prep.enemies.power", { pct: Math.round((power - 1) * 100) })}` : "";
  const title = s.add
    .text(left, top, titleText + powerText, textStyleFor(s, "display", 22, css.ink))
    .setOrigin(0, 0);
  layer.add(clampText(title, area.w - 56, 1));
  const hint = s.add.text(left, title.y + title.height + 2, t("ui.prep.enemies.hint"), textStyleFor(s, "body", 14, css.goLo, "500")).setOrigin(0, 0);
  layer.add(clampText(hint, area.w - 56, 1));

  // the grid scrolls (FR-43's list) when a stage fields more kinds than fit
  const gridTop = hint.y + hint.height + 12;
  const rowsInView = compact ? 2 : 1;
  const h = Math.max(110, Math.min(grid.h, (bottom - gridTop - (rowsInView - 1) * grid.gap) / rowsInView));
  const gridW = grid.cols * grid.w + (grid.cols - 1) * grid.gap;
  const view = { x: left - LIST_PAD, y: gridTop - LIST_PAD, w: gridW + 2 * LIST_PAD + LIST_BAR, h: rowsInView * (h + grid.gap) - grid.gap + 2 * LIST_PAD };
  const scroller = new ScrollList(ctx, view, scroll);
  const rows = Math.ceil(roster.length / grid.cols);
  scroller.setContentHeight(rows * (h + grid.gap) - grid.gap + 2 * LIST_PAD);
  const list = scroller.layer;
  roster.forEach((e, i) => {
    const x = left + (i % grid.cols) * (grid.w + grid.gap);
    const y = gridTop + Math.floor(i / grid.cols) * (h + grid.gap);
    const tier = unitTier(e.level);
    const g = s.add.graphics();
    tierPlate(g, x, y, grid.w, h, tier, "unit", e.kind === "pool" ? null : e.kind === "boss" ? color.son : color.dich);
    list.add(g);
    const pic = Math.min(grid.pic, h * 0.42);
    const img = iconImage(s, { kind: "unit", id: e.id }, compact ? x + 8 + pic / 2 : x + grid.w / 2, y + 8 + pic / 2, pic);
    if (img) list.add(img);
    // text column: under the portrait (wide) or beside it (phone)
    const tx = compact ? x + 16 + pic : x + 8;
    const tw = compact ? grid.w - pic - 24 : grid.w - 16;
    let ty = compact ? y + 8 : y + 14 + pic;
    const line = (text: string, role: "display" | "body", size: number, fill: string, weight?: "500" | "700", lines = 1): void => {
      const tx2 = s.add
        .text(compact ? tx : x + grid.w / 2, ty, text, { ...textStyleFor(s, role, size, fill, weight), align: compact ? "left" : "center" })
        .setOrigin(compact ? 0 : 0.5, 0);
      clampText(tx2, tw, lines);
      list.add(tx2);
      ty = tx2.y + tx2.height + 1;
    };
    line(t(e.id), "display", 17, css.ink);
    // one level colour everywhere: the edge colour of the level's tier (FR-41)
    line(tf("ui.prep.enemies.level", { n: e.level }), "display", 16, tierCss(tier));
    const unlocked = e.skill?.unlocked === true;
    if (unlocked) skillBadge(s, list, x + grid.w - 16, y + 16, e.skill?.tier === 2, 11);
    if (!compact) {
      line(roleLine(e.def, e.stats.range), "body", 13, css.goLo, "700");
      line(
        e.kind === "boss" ? t("ui.prep.enemies.boss") : e.kind === "elite" ? t("ui.prep.enemies.elite") : tf("ui.prep.enemies.share", { pct: Math.round(e.share * 100) }),
        "body",
        13,
        css.goLo,
        "500",
      );
    }
    // the full skill name, wrapping to a second line rather than cut
    if (e.skill) line(unlocked ? e.skill.name : tf("ui.prep.enemies.noSkill", { n: SKILL_LEVELS.unlock }), "body", 13, unlocked ? css.ink : css.goLo, "700", 2);
    tap(s, list, x, y, grid.w, h, mt, null, () => describeUnit(e.def, e.level, e.stats, e.skill));
  });
}

/** A tier's edge colour as CSS: the text colour of a level in that tier. */
function tierCss(tier: Tier): string {
  return `#${tierStyle(tier, "unit").border.toString(16).padStart(6, "0")}`;
}