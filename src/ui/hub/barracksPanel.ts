import type Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import type { CombatStats } from "../../core/types";
import { t, tf } from "../../i18n";
import { iconImage } from "../cardPick";
import { clampText, compactLayout, fontPx, paperPlate, textStyleFor } from "../hud/draw";
import { drawButton } from "../launcher";
import { favouredTerrainLabel } from "../terrainBuff";
import { abilityLine, describeUnit, roleLine, skillState } from "../unitInfo";
import { skillBadge } from "./enemyPanel";
import type { HubContext } from "./panel";
import { unitTier } from "../tiers";
import {
  BARRACKS_FILTERS,
  barracksLevel,
  barracksModel,
  filterBarracks,
  pickInList,
  type BarracksEntry,
  type BarracksFilter,
} from "./shopModel";
import { drawMessage, type PanelMessage } from "./shopPanel";
import { LIST_BAR, LIST_PAD, ScrollList } from "./scrollList";
import { captionRoom, cellPlate, priceTag, slotInset, tap, tierPlate } from "./widgets";

const { color, css, stroke } = TOKENS;

/** Barracks choices that outlive a re-render; owned by the Hub scene. */
export interface BarracksUiState {
  selected: { kind: "hero" | "unit"; id: string } | null;
  /** Tất cả / Anh hùng / Lính (FR-42); kept across tab changes while the Hub is open. */
  filter: BarracksFilter;
  /** Grid scroll offset (FR-43). */
  scroll: number;
  message: PanelMessage | null;
  /** True between a tap and the re-render it causes: a second tap is ignored. */
  busy: boolean;
}

export const newBarracksUiState = (): BarracksUiState => ({ selected: null, filter: "all", scroll: 0, message: null, busy: false });

/** Grid shape per layout: the phone grid has fewer, larger cells for the 12 px text floor. */
const GRID = {
  wide: { cols: 5, rows: 3, w: 124, h: 132, gap: 14, pic: 76 },
  compact: { cols: 4, rows: 2, w: 140, h: 150, gap: 12, pic: 70 },
} as const;

const one = (n: number): string => String(Math.round(n * 10) / 10);
const dps = (s: CombatStats): number => (s.atk * 1000) / s.atkIntervalMs;

/** The stat rows a card shows: what a level changes, plus the range for orientation. */
function statRows(now: CombatStats, next: CombatStats | null): { label: string; now: string; next: string | null }[] {
  return [
    { label: t("ui.barracks.stat.hp"), now: String(Math.round(now.hp)), next: next ? String(Math.round(next.hp)) : null },
    { label: t("ui.barracks.stat.atk"), now: one(now.atk), next: next ? one(next.atk) : null },
    { label: t("ui.barracks.stat.dps"), now: one(dps(now)), next: next ? one(dps(next)) : null },
    { label: t("ui.barracks.stat.range"), now: String(Math.round(now.range)), next: null },
  ];
}

/**
 * A code-drawn corner badge instead of a text tag: a crown on chàm for a hero, a ★ on
 * son for a hero's own unit. Centred on (x, y).
 */
function kindBadge(s: Phaser.Scene, layer: Phaser.GameObjects.Container, x: number, y: number, e: BarracksEntry): void {
  if (e.kind === "unit" && e.heroId === undefined) return;
  const r = 13;
  const g = s.add.graphics();
  g.fillStyle(e.kind === "hero" ? color.cham : color.son, 1);
  g.fillCircle(x, y, r);
  g.lineStyle(stroke.small, color.ink, 1);
  g.strokeCircle(x, y, r);
  g.fillStyle(color.paper, 1);
  if (e.kind === "hero") {
    // crown: a band and three points
    g.fillRect(x - 7, y + 1, 14, 4);
    g.fillTriangle(x - 7, y + 1, x - 7, y - 6, x - 3, y + 1);
    g.fillTriangle(x - 3, y + 1, x, y - 7, x + 3, y + 1);
    g.fillTriangle(x + 3, y + 1, x + 7, y - 6, x + 7, y + 1);
  } else {
    // ★: five points around the centre
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? 8 : 3.4;
      pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
    }
    g.fillPoints(pts as Phaser.Math.Vector2[], true);
  }
  layer.add(g);
}

/**
 * The barracks: owned heroes and units (★ included) in a scrolling grid (FR-43) under a Tất cả / Anh hùng / Lính filter (FR-42); the selected one
 * shows its level, stats now → next and the price of the next level, with "Nâng cấp"
 * (core levelHero / levelUnit, then `ctx.commit`). LEVEL.max shows "Tối đa". Every size
 * below is a floor-raised font size, so rows grow with the text on a phone.
 */
export function drawBarracksPanel(ctx: HubContext, state: BarracksUiState): void {
  const { scene: s, layer, area, mt } = ctx;
  state.busy = false;
  const readonly = ctx.preset !== "save";
  const grid = compactLayout(s) ? GRID.compact : GRID.wide;
  const model = barracksModel(ctx.profile, content);
  const all: BarracksEntry[] = filterBarracks(model, state.filter);
  const sel = pickInList(all, state.selected);
  if (sel) state.selected = { kind: sel.kind, id: sel.id };

  const plate = s.add.graphics();
  paperPlate(plate, area.x, area.y, area.w, area.h);
  layer.add(plate);

  // -- left: the grid
  const left = area.x + 24;
  const gridW = grid.cols * grid.w + (grid.cols - 1) * grid.gap;
  const headH = Math.max(48, mt);
  const headY = area.y + 16 + headH / 2;
  // Tất cả · Anh hùng · Lính: a segmented control, each segment a full touch target
  const segH = Math.max(48, mt);
  const segW = Math.max(mt, Math.min(132, fontPx(s, 20) * 5.2));
  BARRACKS_FILTERS.forEach((f, i) => {
    const on = state.filter === f;
    drawButton(s, layer, {
      x: left + segW / 2 + i * (segW + 6),
      y: headY,
      w: segW,
      h: segH,
      minTouch: mt,
      label: t(`ui.barracks.filter.${f}`),
      selected: on,
      fontSize: 20,
      onClick: () => {
        if (on) return;
        state.filter = f;
        state.scroll = 0;
        state.message = null;
        ctx.refresh();
      },
    });
  });
  const top = headY + headH / 2 + 18;
  // the grid scrolls down to the message line (FR-43)
  const msgRoom = Math.max(44, fontPx(s, 18) + 16) + 8;
  const view = { x: left - LIST_PAD, y: top - LIST_PAD, w: gridW + 2 * LIST_PAD + LIST_BAR, h: area.y + area.h - msgRoom - (top - LIST_PAD) };
  const scroller = new ScrollList(ctx, view, state);
  // captions clear the painted slot frame (0 when cells are drawn in code)
  const inset = slotInset(s);
  scroller.setContentHeight(LIST_PAD + Math.ceil(all.length / grid.cols) * (grid.h + grid.gap) - grid.gap + LIST_PAD);
  all.forEach((e, i) => {
    const layer = scroller.layer;
    const x = left + (i % grid.cols) * (grid.w + grid.gap);
    const y = top + Math.floor(i / grid.cols) * (grid.h + grid.gap);
    const selected = sel !== null && e.kind === sel.kind && e.id === sel.id;
    const g = s.add.graphics();
    tierPlate(g, x, y, grid.w, grid.h, unitTier(e.level), "unit", selected ? color.son : null);
    layer.add(g);
    const pic = iconImage(s, { kind: "unit", id: e.id }, x + grid.w / 2, y + 8 + grid.pic / 2, grid.pic);
    if (pic) layer.add(pic);
    const levelText = s.add
      .text(x + grid.w / 2, y + grid.h - 6 - inset, e.maxed ? t("ui.barracks.max") : tf("ui.barracks.level", { n: e.level }), textStyleFor(s, "display", 16, css.goLo))
      .setOrigin(0.5, 1);
    layer.add(levelText);
    const name = s.add
      .text(x + grid.w / 2, levelText.y - levelText.height, t(e.id), textStyleFor(s, "body", 14, css.ink, "700"))
      .setOrigin(0.5, 1);
    layer.add(clampText(name, grid.w - captionRoom(s), 1));
    kindBadge(s, layer, x + 14, y + 14, e);
    const def = e.kind === "unit" ? content.units[e.id] : undefined;
    const sk = def ? skillState(def, e.level) : null;
    // the level skill's seal once it is unlocked (FR-47)
    if (sk?.unlocked) skillBadge(s, layer, x + grid.w - 15, y + 15, sk.tier === 2, 11);
    const info = def ? () => describeUnit(def, e.level) : undefined;
    if (!selected || info) {
      tap(
        s,
        layer,
        x,
        y,
        grid.w,
        grid.h,
        mt,
        selected
          ? null
          : scroller.guard(() => {
              state.selected = { kind: e.kind, id: e.id };
              state.message = null;
              ctx.refresh();
            }),
        info,
      );
    }
  });

  // -- right: the selected entry, stacked top to bottom
  const msgH = Math.max(44, fontPx(s, 18) + 16);
  const dx = left + gridW + 28;
  const dw = area.x + area.w - 24 - dx;
  const dy = area.y + 16;
  const dh = area.h - 32 - msgH;
  const g = s.add.graphics();
  if (sel) tierPlate(g, dx, dy, dw, dh, unitTier(sel.level), "unit", null);
  else cellPlate(g, dx, dy, dw, dh, color.da, null);
  layer.add(g);
  if (sel) {
    const picSize = grid === GRID.compact ? 100 : 120;
    const pic = iconImage(s, { kind: "unit", id: sel.id }, dx + 16 + picSize / 2, dy + 16 + picSize / 2, picSize);
    if (pic) layer.add(pic);
    const tx = dx + 16 + picSize + 16;
    const tw = dx + dw - 12 - tx;
    const name = s.add.text(tx, dy + 14, t(sel.id), textStyleFor(s, "display", 30, css.ink)).setOrigin(0, 0);
    layer.add(clampText(name, tw, 1));
    const unit = sel.kind === "unit" ? content.units[sel.id] : undefined;
    const subText =
      sel.kind === "hero"
        ? t("ui.barracks.heroes")
        : sel.heroId !== undefined
          ? tf("ui.barracks.starOf", { hero: t(sel.heroId) })
          : unit
            ? t(`ui.shop.role.${unit.unitClass}`)
            : "";
    const sub = s.add.text(tx, name.y + name.height, subText, textStyleFor(s, "body", 15, css.goLo, "700")).setOrigin(0, 0);
    layer.add(clampText(sub, tw, 1));
    // a hero and its ★ units are buffed on the hero's affinity terrain
    let underSub = sub.y + sub.height;
    const favoured = favouredTerrainLabel(content, sel.id);
    if (favoured !== null) {
      const fav = s.add
        .text(tx, underSub + 2, favoured, textStyleFor(s, "body", 14, css.lucLo, "700"))
        .setOrigin(0, 0);
      layer.add(clampText(fav, tw, 1));
      underSub = fav.y + fav.height;
    }
    const levelText = sel.maxed ? tf("ui.barracks.maxHint", { n: sel.level }) : tf("ui.barracks.levelUp", { from: sel.level, to: sel.level + 1 });
    const lv = s.add
      .text(tx, underSub + 4, levelText, textStyleFor(s, "display", sel.maxed ? 18 : 26, sel.maxed ? css.lucLo : css.son))
      .setOrigin(0, 0);
    layer.add(clampText(lv, tw, 2));

    // stats table: label · now · → next
    const rowH = fontPx(s, 20) + 14;
    const rowsTop = Math.max(dy + 16 + picSize, lv.y + lv.height) + 12 + rowH / 2;
    const colNext = dx + dw - 20;
    const colNow = colNext - Math.max(130, fontPx(s, 20) * 5);
    statRows(sel.statsNow, sel.statsNext).forEach((r, i) => {
      const y = rowsTop + i * rowH;
      if (i % 2 === 0) {
        const band = s.add.graphics();
        band.fillStyle(color.daLo, 0.45);
        band.fillRect(dx + 10, y - rowH / 2, dw - 20, rowH);
        layer.add(band);
      }
      const label = s.add.text(dx + 20, y, r.label, textStyleFor(s, "body", 16, css.ink, "700")).setOrigin(0, 0.5);
      layer.add(clampText(label, colNow - 70 - (dx + 20), 1));
      layer.add(s.add.text(colNow, y, r.now, textStyleFor(s, "display", 20, css.ink)).setOrigin(1, 0.5));
      if (r.next !== null) {
        layer.add(s.add.text(colNext, y, `→ ${r.next}`, textStyleFor(s, "display", 20, css.lucLo)).setOrigin(1, 0.5));
      }
    });

    // the level skill (FR-47): name and where it stands, then what it does at this level
    const skill = unit ? skillState(unit, sel.level) : null;
    if (unit && skill) {
      const sy = rowsTop + 3.5 * rowH + 10;
      skillBadge(s, layer, dx + 32, sy + 14, skill.tier === 2, 13);
      const head = s.add
        .text(dx + 54, sy, `${t("ui.unitSkill.label")}: ${skill.name} · ${skill.status}`, textStyleFor(s, "body", 16, skill.unlocked ? css.lucLo : css.goLo, "700"))
        .setOrigin(0, 0);
      layer.add(clampText(head, dw - 74, 1));
      const body = s.add
        .text(dx + 54, head.y + head.height + 2, skill.unlocked && skill.strong !== null ? `${skill.effect} → ${skill.strong}` : skill.effect, textStyleFor(s, "body", 14, css.ink, "500"))
        .setOrigin(0, 0);
      layer.add(clampText(body, dw - 74, 2));
      const role = s.add.text(dx + 54, body.y + body.height + 2, abilityLine(unit) ?? roleLine(unit), textStyleFor(s, "body", 14, css.goLo, "700")).setOrigin(0, 0);
      layer.add(clampText(role, dw - 74, 1));
    }

    // price and the button
    const btnH = Math.max(60, mt);
    const btnY = dy + dh - 16 - btnH / 2;
    const priceY = btnY - btnH / 2 - Math.max(24, fontPx(s, 16) / 2 + 10);
    if (sel.nextPrice !== null) {
      layer.add(s.add.text(dx + 20, priceY, t("ui.barracks.price"), textStyleFor(s, "body", 16, css.goLo, "700")).setOrigin(0, 0.5));
      priceTag(s, layer, dx + dw - 20, priceY, sel.nextPrice, 24, sel.affordable ? css.goLo : css.son, "right", 12);
    }
    const label = sel.maxed
      ? t("ui.barracks.max")
      : sel.affordable
        ? t("ui.barracks.upgrade")
        : tf("ui.shop.short", { n: sel.shortBy ?? 0 });
    const can = !sel.maxed && sel.affordable && !readonly;
    drawButton(s, layer, {
      x: dx + dw / 2,
      y: btnY,
      w: dw - 32,
      h: btnH,
      minTouch: mt,
      label,
      selected: can,
      enabled: can,
      fontSize: 26,
      onClick: () => {
        if (state.busy || !can) return;
        state.busy = true;
        const r = barracksLevel(ctx.profile, content, sel.kind, sel.id);
        if (r.ok) {
          state.message = { ok: true, text: tf("ui.barracks.leveled", { name: t(sel.id), n: sel.level + 1 }) };
          ctx.commit(r.profile);
        } else {
          state.message = { ok: false, text: t(r.messageKey) };
          ctx.refresh();
        }
      },
    });
  }

  const msgY = area.y + area.h - msgH / 2 - 4;
  const msg = readonly ? { ok: false, text: t("ui.shop.readonly") } : state.message;
  drawMessage(ctx, area.x + area.w / 2, msgY, area.w - 48, msg);
}
