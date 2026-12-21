import Phaser from "phaser";
import { svgDataUrl } from "../../art/loadArt";
import { TERRAINS, terrainLayers } from "../../art/terrain";
import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import type { Difficulty, TerrainId } from "../../core/types";
import { t, tf } from "../../i18n";
import { clampText, compactLayout, fontPx, paperPlate, textStyleFor } from "../hud/draw";
import { mapTerrainBuff } from "../terrainBuff";
import { heroChapter } from "../../core/campaign";
import { drawButton, drawPanelTitle } from "../launcher";
import { chapterHeaderLayout, TITLE_INSET, type ChapterHeader, type ChapterTab, type StageNode } from "./hubModel";
import type { HubContext } from "./panel";

const { color, css, stroke, radius } = TOKENS;

const thumbKey = (terrain: TerrainId): string => `hub:thumb:${terrain}`;
const THUMB_FRAME = "thumb";
/** The code far layer rasterised small: 512 × 128, of which the left 170 × 128 is the thumbnail. */
const THUMB_RASTER = { width: 512, height: 128 };
const THUMB_CROP = { w: 170, h: 128 };

/** Map paper over the Hub painting: high enough for the gold buff lines, low enough to see the courtyard. */
export const MAP_PAPER_ALPHA = 0.9;

const NODE_W = 108;
const NODE_H = 82;
const SPACING = 118;
const ZIG = 130;

/** Difficulty accents: luc easy, cham normal, son hard. */
export const DIFFICULTY_COLOR: Record<Difficulty, number> = {
  easy: color.luc,
  normal: color.cham,
  hard: color.son,
};
export const DIFFICULTY_CSS: Record<Difficulty, string> = {
  easy: css.luc,
  normal: css.cham,
  hard: css.son,
};

/**
 * Terrain thumbnails come from the code far layer (src/art/terrain), not the AI far art:
 * those SVGs are ~1 MB each and the map needs only a stamp. Call from the Hub's preload.
 */
export function queueStageMapArt(scene: Phaser.Scene): void {
  for (const terrain of TERRAINS) {
    const key = thumbKey(terrain);
    if (!scene.textures.exists(key)) scene.load.svg(key, svgDataUrl(terrainLayers(terrain).far), THUMB_RASTER);
  }
}

function thumbFrame(scene: Phaser.Scene, terrain: TerrainId): string | undefined {
  const key = thumbKey(terrain);
  if (!scene.textures.exists(key)) return undefined;
  const tex = scene.textures.get(key);
  if (!tex.has(THUMB_FRAME)) tex.add(THUMB_FRAME, 0, 0, 0, THUMB_CROP.w, THUMB_CROP.h);
  return THUMB_FRAME;
}

/** A padlock drawn in code (no emoji icons), centred on (x, y). */
function padlock(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  g.lineStyle(9, color.ink, 1);
  g.beginPath();
  g.arc(x, y - 6, 11, Math.PI, 0);
  g.strokePath();
  g.lineStyle(4, color.thep, 1);
  g.beginPath();
  g.arc(x, y - 6, 11, Math.PI, 0);
  g.strokePath();
  g.fillStyle(color.nghe, 1);
  g.fillRoundedRect(x - 17, y - 6, 34, 26, 5);
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokeRoundedRect(x - 17, y - 6, 34, 26, 5);
  g.fillStyle(color.ink, 1);
  g.fillCircle(x, y + 4, 4);
  g.fillRect(x - 2, y + 4, 4, 9);
}

/** A round nghe badge with an ink check mark, centred on (x, y). */
function checkBadge(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  g.fillStyle(color.nghe, 1);
  g.fillCircle(x, y, 15);
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokeCircle(x, y, 15);
  g.lineStyle(4, color.ink, 1);
  g.beginPath();
  g.moveTo(x - 7, y);
  g.lineTo(x - 2, y + 6);
  g.lineTo(x + 8, y - 6);
  g.strokePath();
}

/** A dashed segment (the signature 8/6 dash of MASTER §4). */
function dashed(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  for (let d = 0; d < len; d += 14) {
    const e = Math.min(d + 8, len);
    g.lineBetween(x1 + ux * d, y1 + uy * d, x1 + ux * e, y1 + uy * e);
  }
}

/**
 * Map tab: ten stage nodes on a zig-zag path, each a terrain thumbnail with its stage
 * number. A won stage carries a check badge and its best difficulty; the stage to play
 * next has a son ring; a locked stage is veiled, padlocked and not tappable.
 */
export function drawStageMap(
  ctx: HubContext,
  nodes: readonly StageNode[],
  chapters: readonly ChapterTab[] = [],
  chapter = 1,
  onChapter: (id: number) => void = () => {},
): void {
  const { scene: s, layer, area, mt } = ctx;
  const plate = s.add.graphics();
  // a see-through plate, so the Hub's backdrop shows behind the map: the painted frame over
  // paper at 90% on the courtyard painting (FR-55; the gold buff lines must read over the busy
  // picture), else an inked outline over paper at 72% (paperPlate's full ink shadow would
  // grey the paper, so only its bottom edge is drawn)
  if (!paperPlate(plate, area.x, area.y, area.w, area.h, radius.panel, { paperAlpha: MAP_PAPER_ALPHA, shadow: false })) {
    plate.fillStyle(color.ink, 1);
    plate.fillRect(area.x + radius.panel, area.y + area.h, area.w - radius.panel * 2, 3);
    plate.fillStyle(color.paper, 0.72);
    plate.fillRoundedRect(area.x, area.y, area.w, area.h, radius.panel);
    plate.lineStyle(stroke.main, color.ink, 1);
    plate.strokeRoundedRect(area.x, area.y, area.w, area.h, radius.panel);
  }
  layer.add(plate);
  // the controls are laid out first: the title is the full "Chương N · …" only if it clears them
  const header = chapterHeaderLayout(chapters.length, area.x, area.w, mt, {
    full: t(`ui.chapter.${chapter}`),
    short: t(`ui.chapterShort.${chapter}`),
    widestShort: chapters.map((ch) => t(`ui.chapterShort.${ch.id}`)).reduce((a, b) => (b.length > a.length ? b : a), ""),
  });
  const title = drawPanelTitle(s, layer, area.x + TITLE_INSET, area.y + 30, t(header.title === "full" ? `ui.chapter.${chapter}` : `ui.chapterShort.${chapter}`));
  clampText(title, header.left - title.x - 24, 1);
  drawChapterTabs(ctx, chapters, chapter, onChapter, header);

  const midY = area.y + area.h / 2 + 4;
  const left = area.x + (area.w - (nodes.length - 1) * SPACING) / 2;
  const pos = nodes.map((_, i) => ({ x: left + i * SPACING, y: midY + (i % 2 === 0 ? ZIG / 2 : -ZIG / 2) }));
  const nextUp = nodes.find((n) => n.unlocked && n.best === null);
  const compact = compactLayout(s);
  // only the heroes a player can have by this chapter: chapter 1's map never names a later hero
  const mapHeroes = Object.keys(content.heroes).filter((id) => heroChapter(content, id) <= chapter);

  const path = s.add.graphics();
  for (let i = 1; i < pos.length; i++) {
    const a = pos[i - 1] as { x: number; y: number };
    const b = pos[i] as { x: number; y: number };
    const open = nodes[i]?.unlocked ?? false;
    path.lineStyle(10, color.ink, open ? 1 : 0.35);
    path.lineBetween(a.x, a.y, b.x, b.y);
    path.lineStyle(5, open ? color.nghe : color.paperDot, 1);
    dashed(path, a.x, a.y, b.x, b.y);
  }
  layer.add(path);

  nodes.forEach((n, i) => {
    const { x, y } = pos[i] as { x: number; y: number };
    const g = s.add.graphics();
    const bx = x - NODE_W / 2;
    const by = y - NODE_H / 2;
    if (n === nextUp) {
      g.fillStyle(color.son, 1);
      g.fillRoundedRect(bx - 7, by - 7, NODE_W + 14, NODE_H + 14, radius.cell + 4);
    }
    g.fillStyle(color.ink, 1);
    g.fillRoundedRect(bx, by + 4, NODE_W, NODE_H, radius.cell);
    layer.add(g);

    const frame = thumbFrame(s, n.terrain);
    if (frame) {
      const img = s.add.image(x, y, thumbKey(n.terrain), frame).setDisplaySize(NODE_W, NODE_H);
      layer.add(img);
    }
    const top = s.add.graphics();
    if (!n.unlocked) {
      top.fillStyle(color.paper, 0.62);
      top.fillRect(bx, by, NODE_W, NODE_H);
    }
    top.lineStyle(stroke.main, n.boss ? color.sonLo : color.ink, 1);
    top.strokeRoundedRect(bx, by, NODE_W, NODE_H, radius.cell);
    if (!n.unlocked) padlock(top, x, y);
    if (n.best !== null) checkBadge(top, bx + NODE_W - 4, by + 2);
    layer.add(top);
    // the terrain, named on an ink strip along the thumbnail's foot
    const terrainName = s.add
      .text(x, by + NODE_H - 3, t(n.terrain), { ...textStyleFor(s, "body", 12, css.paper, "700"), backgroundColor: css.ink, padding: { x: 6, y: 1 } })
      .setOrigin(0.5, 1);
    layer.add(clampText(terrainName, NODE_W - 6, 1));

    let aboveY = by - 6;
    if (n.boss) {
      const bossTag = s.add
        .text(x, by - 4, t("ui.hub.boss"), { ...textStyleFor(s, "display", 16, css.paper), backgroundColor: css.son, padding: { x: 8, y: 0 } })
        .setOrigin(0.5, 1);
      layer.add(bossTag);
      aboveY = bossTag.y - bossTag.height - 2;
    }
    const labelY = by + NODE_H + 20;
    layer.add(s.add.text(x, labelY, `${n.chapter}-${n.index}`, textStyleFor(s, "display", 24, n.unlocked ? css.ink : css.goLo)).setOrigin(0.5));
    // the hero buffed on this terrain with the stat and amount, if any (see ui/terrainBuff).
    // At the phone font floor one node column is too narrow, so the line takes the free
    // space a zig-zag leaves: above a raised node, below a lowered one, two columns wide.
    let pillY = labelY + 14 + fontPx(s, 14) / 2 + 4;
    const buffLine = mapTerrainBuff(content, n.terrain, mapHeroes);
    if (buffLine !== null) {
      const style = { ...textStyleFor(s, "body", 13, css.ngheLo, "700"), align: "center" };
      if (compact && i % 2 === 1) {
        const heroLine = s.add.text(x, aboveY, buffLine, style).setOrigin(0.5, 1);
        layer.add(clampText(heroLine, 2 * SPACING - 20, 2));
      } else {
        const heroLine = s.add.text(x, labelY + 14, buffLine, style).setOrigin(0.5, 0);
        layer.add(clampText(heroLine, compact ? 2 * SPACING - 20 : SPACING - 6, 2));
        pillY = heroLine.y + heroLine.height + fontPx(s, 14) / 2 + 6;
      }
    }
    if (n.best !== null) {
      const pill = s.add
        .text(x, pillY, t(`ui.difficulty.${n.best}`), {
          ...textStyleFor(s, "body", 14, css.paper, "700"),
          backgroundColor: DIFFICULTY_CSS[n.best],
          padding: { x: 8, y: 2 },
        })
        .setOrigin(0.5);
      layer.add(pill);
    }

    if (n.unlocked) {
      const hw = Math.max(NODE_W + 12, mt);
      const hh = Math.max(NODE_H + 48, mt);
      const zone = s.add.zone(x, by + hh / 2 - 6, hw, hh).setInteractive({ useHandCursor: true });
      zone.on("pointerup", () => ctx.openStage(n.order));
      layer.add(zone);
    }
  });

  const nextLocked = chapters.find((c) => !c.unlocked);
  const hint = nextLocked
    ? `${t("ui.hub.mapHint")} · ${tf("ui.chapter.locked", { n: nextLocked.id - 1, next: nextLocked.id })}`
    : nodes.some((n) => !n.unlocked)
      ? `${t("ui.hub.mapHint")} · ${t("ui.hub.locked")}`
      : t("ui.hub.mapHint");
  const hintText = s.add.text(area.x + area.w / 2, area.y + area.h - 30, hint, textStyleFor(s, "body", 16, css.goLo, "500")).setOrigin(0.5);
  layer.add(clampText(hintText, area.w - 48, 1));
}

/**
 * One tab per chapter on the map plate's top-right, or (when ten tabs cannot fit beside the title)
 * a "‹ n ›" stepper. A locked chapter's tab is veiled and names what opens it; the shown
 * chapter's tab is selected. The stepper's buttons carry the zone hints "Chương N-1" / "Chương N+1".
 */
function drawChapterTabs(
  ctx: HubContext,
  chapters: readonly ChapterTab[],
  shown: number,
  onChapter: (id: number) => void,
  header: ChapterHeader,
): void {
  if (chapters.length < 2) return;
  const { scene: s, layer, area, mt } = ctx;
  const h = Math.max(48, mt);
  const y = area.y + 12 + h / 2;
  const lockUnder = (x: number): void => {
    // the control is already veiled by drawButton; a small padlock under it marks each locked chapter.
    // The sentence that says what opens it lives in the map footer (drawStageMap).
    const lock = s.add.graphics().setPosition(x, area.y + 12 + h + 12).setScale(0.5);
    padlock(lock, 0, 0);
    layer.add(lock);
  };
  if (header.stepper) {
    const { prev, label, next } = header.stepper;
    const at = chapters.findIndex((ch) => ch.id === shown);
    const before = chapters[at - 1];
    const after = chapters[at + 1];
    const step = (x: number, w: number, glyph: string, target: ChapterTab | undefined): void => {
      drawButton(s, layer, {
        x,
        y,
        w,
        h,
        minTouch: mt,
        label: glyph,
        hint: target ? tf("ui.chapter.tab", { n: target.id }) : undefined,
        fontSize: 26,
        enabled: target !== undefined && target.unlocked,
        onClick: () => {
          if (target) onChapter(target.id);
        },
      });
      if (target && !target.unlocked) lockUnder(x);
    };
    step(prev.x, prev.w, t("ui.chapter.prev"), before);
    layer.add(
      s.add.text(label.x, y, tf("ui.chapter.tabShort", { n: shown }), textStyleFor(s, "display", 26, css.goLo)).setOrigin(0.5),
    );
    step(next.x, next.w, t("ui.chapter.next"), after);
    return;
  }
  chapters.forEach((ch, i) => {
    const rect = header.tabs[i];
    if (!rect) return;
    const { x, w } = rect;
    drawButton(s, layer, {
      x,
      y,
      w,
      h,
      minTouch: mt,
      label: tf("ui.chapter.tabShort", { n: ch.id }),
      hint: tf("ui.chapter.tab", { n: ch.id }),
      fontSize: 22,
      selected: ch.id === shown,
      enabled: ch.unlocked,
      onClick: () => {
        if (ch.id !== shown) onChapter(ch.id);
      },
    });
    if (!ch.unlocked) lockUnder(x);
  });
}
