import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import type { CombatStats } from "../../core/types";
import { t, tf } from "../../i18n";
import { iconImage } from "../cardPick";
import { paperPlate, textStyle } from "../hud/draw";
import { drawButton } from "../launcher";
import type { HubContext } from "./panel";
import { barracksLevel, barracksModel, paginate, type BarracksEntry } from "./shopModel";
import { drawMessage, type PanelMessage } from "./shopPanel";
import { cellPlate, drawPager, priceTag, tap } from "./widgets";

const { color, css } = TOKENS;

/** Barracks choices that outlive a re-render; owned by the Hub scene. */
export interface BarracksUiState {
  selected: { kind: "hero" | "unit"; id: string } | null;
  page: number;
  message: PanelMessage | null;
  /** True between a tap and the re-render it causes: a second tap is ignored. */
  busy: boolean;
}

export const newBarracksUiState = (): BarracksUiState => ({ selected: null, page: 0, message: null, busy: false });

const COLS = 5;
const ROWS = 3;
const CELL_W = 124;
const CELL_H = 132;
const GAP = 14;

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
 * The barracks: owned heroes and units (★ included) in a paged grid; the selected one
 * shows its level, stats now → next and the price of the next level, with "Nâng cấp"
 * (core levelHero / levelUnit, then `ctx.commit`). Level 20 shows "Tối đa".
 */
export function drawBarracksPanel(ctx: HubContext, state: BarracksUiState): void {
  const { scene: s, layer, area, mt } = ctx;
  state.busy = false;
  const readonly = ctx.preset !== "save";
  const model = barracksModel(ctx.profile, content);
  const all: BarracksEntry[] = [...model.heroes, ...model.units];
  const sel =
    all.find((e) => state.selected && e.kind === state.selected.kind && e.id === state.selected.id) ?? all[0] ?? null;
  if (sel) state.selected = { kind: sel.kind, id: sel.id };

  const plate = s.add.graphics();
  paperPlate(plate, area.x, area.y, area.w, area.h);
  layer.add(plate);

  // -- left: the grid
  const left = area.x + 24;
  const gridW = COLS * CELL_W + (COLS - 1) * GAP;
  const headH = Math.max(48, mt);
  const headY = area.y + 16 + headH / 2;
  layer.add(s.add.text(left, headY, t("ui.barracks.pick"), textStyle("body", 18, css.goLo, "700")).setOrigin(0, 0.5));
  const paged = paginate(all, state.page, COLS * ROWS);
  state.page = paged.page;
  drawPager(ctx, left + gridW, headY, paged.page, paged.pages, (page) => {
    state.page = page;
    ctx.refresh();
  });
  const top = headY + headH / 2 + 18;
  paged.items.forEach((e, i) => {
    const x = left + (i % COLS) * (CELL_W + GAP);
    const y = top + Math.floor(i / COLS) * (CELL_H + GAP);
    const selected = sel !== null && e.kind === sel.kind && e.id === sel.id;
    const g = s.add.graphics();
    cellPlate(g, x, y, CELL_W, CELL_H, selected ? color.ngheHi : color.da, selected ? color.son : null);
    layer.add(g);
    const pic = iconImage(s, { kind: "unit", id: e.id }, x + CELL_W / 2, y + 44, 76);
    if (pic) layer.add(pic);
    layer.add(s.add.text(x + CELL_W / 2, y + 96, t(e.id), { ...textStyle("body", 14, css.ink, "700"), fixedWidth: CELL_W - 6, align: "center" }).setOrigin(0.5));
    layer.add(
      s.add.text(x + CELL_W / 2, y + 116, e.maxed ? t("ui.barracks.max") : tf("ui.barracks.level", { n: e.level }), textStyle("display", 16, css.goLo)).setOrigin(0.5),
    );
    const tag = e.kind === "hero" ? t("ui.barracks.heroes") : e.heroId !== undefined ? "★" : null;
    if (tag) {
      layer.add(
        s.add.text(x + 5, y + 5, tag, { ...textStyle("body", 11, css.paper, "700"), backgroundColor: e.kind === "hero" ? css.cham : css.son, padding: { x: 4, y: 1 } }),
      );
    }
    if (!selected) {
      tap(s, layer, x, y, CELL_W, CELL_H, mt, () => {
        state.selected = { kind: e.kind, id: e.id };
        state.message = null;
        ctx.refresh();
      });
    }
  });

  // -- right: the selected entry
  const dx = left + gridW + 28;
  const dw = area.x + area.w - 24 - dx;
  const dy = area.y + 16;
  const dh = area.h - 32 - 44;
  const g = s.add.graphics();
  cellPlate(g, dx, dy, dw, dh, color.da, null);
  layer.add(g);
  if (!sel) return;

  const pic = iconImage(s, { kind: "unit", id: sel.id }, dx + 16 + 60, dy + 16 + 60, 120);
  if (pic) layer.add(pic);
  const tx = dx + 16 + 120 + 16;
  layer.add(s.add.text(tx, dy + 20, t(sel.id), textStyle("display", 30, css.ink)).setOrigin(0, 0));
  const unit = sel.kind === "unit" ? content.units[sel.id] : undefined;
  const sub =
    sel.kind === "hero"
      ? t("ui.barracks.heroes")
      : sel.heroId !== undefined
        ? tf("ui.barracks.starOf", { hero: t(sel.heroId) })
        : unit
          ? t(`ui.shop.role.${unit.unitClass}`)
          : "";
  layer.add(s.add.text(tx, dy + 62, sub, { ...textStyle("body", 15, css.goLo, "700"), wordWrap: { width: dw - (tx - dx) - 12 } }).setOrigin(0, 0));
  const levelText = sel.maxed ? tf("ui.barracks.maxHint", { n: sel.level }) : tf("ui.barracks.levelUp", { from: sel.level, to: sel.level + 1 });
  layer.add(s.add.text(tx, dy + 102, levelText, textStyle("display", sel.maxed ? 18 : 26, sel.maxed ? css.lucLo : css.son)).setOrigin(0, 0.5));

  // stats table: label · now · → next
  const rowsTop = dy + 160;
  const rowH = 34;
  const colNow = dx + dw - 150;
  const colNext = dx + dw - 20;
  statRows(sel.statsNow, sel.statsNext).forEach((r, i) => {
    const y = rowsTop + i * rowH;
    if (i % 2 === 0) {
      const band = s.add.graphics();
      band.fillStyle(color.daLo, 0.45);
      band.fillRect(dx + 10, y - rowH / 2, dw - 20, rowH);
      layer.add(band);
    }
    layer.add(s.add.text(dx + 20, y, r.label, textStyle("body", 16, css.ink, "700")).setOrigin(0, 0.5));
    layer.add(s.add.text(colNow, y, r.now, textStyle("display", 20, css.ink)).setOrigin(1, 0.5));
    if (r.next !== null) {
      layer.add(s.add.text(colNext, y, `→ ${r.next}`, textStyle("display", 20, css.lucLo)).setOrigin(1, 0.5));
    }
  });

  // price and the button
  const btnH = Math.max(60, mt);
  const btnY = dy + dh - 16 - btnH / 2;
  const priceY = btnY - btnH / 2 - 24;
  if (sel.nextPrice !== null) {
    layer.add(s.add.text(dx + 20, priceY, t("ui.barracks.price"), textStyle("body", 16, css.goLo, "700")).setOrigin(0, 0.5));
    priceTag(s, layer, dx + dw - 20, priceY, sel.nextPrice, 24, sel.affordable ? css.goLo : css.son, "right");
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

  const msgY = area.y + area.h - 30;
  if (readonly) drawMessage(ctx, area.x + area.w / 2, msgY, { ok: false, text: t("ui.shop.readonly") });
  else drawMessage(ctx, area.x + area.w / 2, msgY, state.message);
}
