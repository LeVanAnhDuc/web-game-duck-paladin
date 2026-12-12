import type Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import { ENHANCE } from "../../core/balance";
import type { GearInstance } from "../../core/profile";
import { createRng, type Rng } from "../../core/rng";
import { t, tf } from "../../i18n";
import { iconImage } from "../cardPick";
import { describeGear } from "../gearInfo";
import { clampText, compactLayout, fontPx, NUMBER_CSS_MIN, paperPlate, textStyleFor } from "../hud/draw";
import { drawButton } from "../launcher";
import { gearTier } from "../tiers";
import type { ForgeFx, ForgeFxAnchor } from "./forgeFx";
import {
  cleanSelection,
  emptySelection,
  FORGE_FX,
  forgeInventory,
  forgePreview,
  failLine,
  forgeRun,
  ratePct,
  refusalText,
  tapInventory,
  type ForgeSelection,
} from "./forgeModel";
import type { HubContext } from "./panel";
import type { PanelMessage } from "./shopPanel";
import { LIST_BAR, LIST_PAD, ScrollList } from "./scrollList";
import { captionRoom, cellPlate, plusBadge, priceTag, slotInset, tap, tierPlate } from "./widgets";

const { color, css, stroke, radius } = TOKENS;

declare global {
  interface Window {
    /** DEV only: the next forge roll (0 succeeds, 0.999 fails); unset rolls for real. */
    __duckForgeRoll?: number;
  }
}

/** Forge choices that outlive a re-render; owned by the Hub scene. */
export interface ForgeUiState {
  sel: ForgeSelection;
  /** Inventory scroll offset (FR-43), kept across re-renders, reset on tab change. */
  scroll: number;
  message: PanelMessage | null;
  /** Scene time from which `message` shows (a result waits for the hammer). */
  messageAt: number;
  /** True between a tap and the re-render it causes: a second tap is ignored. */
  busy: boolean;
}

export const newForgeUiState = (): ForgeUiState => ({ sel: emptySelection(), scroll: 0, message: null, messageAt: 0, busy: false });

/** Inventory grid per layout: on a phone fewer, larger cells keep names at the 12 px floor. */
const GRID = {
  wide: { cell: 92, gap: 10, cols: 4, rows: 4 },
  compact: { cell: 130, gap: 10, cols: 3, rows: 3 },
} as const;
const TARGET = 128;
const MAT = 66;
const RIGHT_W = 330;

/** The UI's roll: a fresh seed per attempt, never stored. DEV may pin it for screenshots. */
function forgeRng(): Rng {
  const rng = createRng(Date.now());
  if (import.meta.env.DEV && typeof window !== "undefined" && typeof window.__duckForgeRoll === "number") {
    const v = window.__duckForgeRoll;
    return { ...rng, next: () => v };
  }
  return rng;
}


/** An anvil drawn in code under the target cell: the forge's signature shape. */
function anvil(g: Phaser.GameObjects.Graphics, cx: number, top: number, w: number): void {
  const h = 34;
  g.beginPath();
  // horn on the left, flat face, step down to the waist and the foot
  g.moveTo(cx - w / 2 - 26, top + 4);
  g.lineTo(cx + w / 2, top);
  g.lineTo(cx + w / 2, top + 12);
  g.lineTo(cx + w * 0.22, top + 16);
  g.lineTo(cx + w * 0.16, top + h - 8);
  g.lineTo(cx + w * 0.34, top + h);
  g.lineTo(cx - w * 0.34, top + h);
  g.lineTo(cx - w * 0.16, top + h - 8);
  g.lineTo(cx - w * 0.22, top + 16);
  g.lineTo(cx - w / 2, top + 12);
  g.closePath();
  g.fillStyle(color.chamLo, 1);
  g.fillPath();
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokePath();
  g.lineStyle(stroke.small, color.chamHi, 1);
  g.lineBetween(cx - w / 2 + 4, top + 4, cx + w / 2 - 4, top + 2);
}

/**
 * The forge (FR-21, spec 5.11a): the owned skills and items on the left; the piece to
 * enhance on an anvil with five material slots in the middle; the success chance as a bar
 * and a percent, the gold cost, what the next level does and "Rèn" on the right. Every
 * rule and roll is core's (`previewEnhance` / `enhance`); the roll comes from a fresh UI
 * RNG, the result is saved through `ctx.commit`, and `fx` plays the hammer blow.
 */
export function drawForgePanel(ctx: HubContext, state: ForgeUiState, fx: ForgeFx): void {
  const { scene: s, layer, area, mt } = ctx;
  state.busy = false;
  const now = s.time.now;
  const readonly = ctx.preset !== "save";
  const profile = ctx.profile;
  const compact = compactLayout(s);
  const grid = compact ? GRID.compact : GRID.wide;
  state.sel = cleanSelection(profile, state.sel);
  const list = forgeInventory(profile, content, state.sel);
  const pv = forgePreview(profile, content, state.sel);

  const plate = s.add.graphics();
  paperPlate(plate, area.x, area.y, area.w, area.h);
  layer.add(plate);
  const label = (x: number, y: number, text: string, origin = 0): Phaser.GameObjects.Text => {
    const tx = s.add.text(x, y, text, textStyleFor(s, "body", 18, css.goLo, "700")).setOrigin(origin, 0.5);
    layer.add(tx);
    return tx;
  };
  const pick = (uid: string): void => {
    if (state.busy || fx.playing(s.time.now)) return;
    const r = tapInventory(profile, state.sel, uid);
    state.sel = r.selection;
    state.message = r.refusal ? { ok: false, text: refusalText(r.refusal) } : null;
    state.messageAt = 0;
    ctx.refresh();
  };

  // -- left: the inventory
  const colA = area.x + 28;
  const gridW = grid.cols * grid.cell + (grid.cols - 1) * grid.gap;
  const y0 = area.y + 34;
  label(colA, y0, t("ui.forge.inventory"));
  const gridTop = y0 + Math.max(34, mt / 2 + 8);
  if (list.length === 0) {
    const empty = s.add.text(colA, gridTop, t("ui.forge.empty"), { ...textStyleFor(s, "body", 16, css.ink, "500"), wordWrap: { width: gridW } }).setOrigin(0, 0);
    layer.add(empty);
  }
  // the whole inventory scrolls in a viewport down to the panel's bottom (FR-43)
  const view = { x: colA - LIST_PAD, y: gridTop - LIST_PAD, w: gridW + 2 * LIST_PAD + LIST_BAR, h: area.y + area.h - 16 - (gridTop - LIST_PAD) };
  const scroller = new ScrollList(ctx, view, state);
  const rowsN = Math.ceil(list.length / grid.cols);
  scroller.setContentHeight(LIST_PAD + rowsN * (grid.cell + grid.gap) - grid.gap + LIST_PAD);
  const pickTap = scroller.guard(pick);
  list.forEach((o, i) => {
    const layer = scroller.layer;
    const x = colA + (i % grid.cols) * (grid.cell + grid.gap);
    const y = gridTop + Math.floor(i / grid.cols) * (grid.cell + grid.gap);
    const c = grid.cell;
    const g = s.add.graphics();
    tierPlate(g, x, y, c, c, gearTier(o.gear.plus), "gear", o.role === "target" ? color.son : o.role === "material" ? color.cham : null);
    layer.add(g);
    const img = iconImage(s, { kind: "icon", id: o.gear.defId }, x + c / 2, y + c * 0.41, c * 0.6);
    if (img) layer.add(img);
    const name = s.add.text(x + c / 2, y + c - 4 - slotInset(s), t(o.gear.defId), textStyleFor(s, "body", 12, css.ink, "700")).setOrigin(0.5, 1);
    layer.add(clampText(name, c - captionRoom(s), 1));
    plusBadge(s, layer, x + 5, y + 4, o.gear.plus, 14);
    // a material is marked by its chàm ring (and sits in a slot); the target and worn gear get a tag
    const tag = o.role === "target" ? t("ui.forge.tagTarget") : o.equippedBy !== null && o.role === null ? t("ui.forge.equipped") : null;
    if (tag !== null) {
      const onSon = o.role === "target";
      // a sticker on the icon's lower right: the top-left corner is the +N badge's
      const tagText = s.add
        .text(x + c - 4, y + c * 0.7, tag, { ...textStyleFor(s, "body", 11, onSon ? css.paper : css.ink, "700"), backgroundColor: onSon ? css.son : css.daLo, padding: { x: 4, y: 1 } })
        .setOrigin(1, 1);
      layer.add(clampText(tagText, c - 8, 1));
    }
    tap(s, layer, x, y, c, c, mt, () => pickTap(o.gear.uid), () => describeGear(content, o.gear));
  });

  // -- centre: the piece on the anvil, the five material slots
  const colR = area.x + area.w - 28 - RIGHT_W;
  const cL = colA + gridW + 40;
  const cR = colR - 40;
  const cx = (cL + cR) / 2;
  label(cx, y0, t("ui.forge.target"), 0.5);
  const target = pv.target;
  const tTop = gridTop;
  const targetAnchor: ForgeFxAnchor = { x: cx, y: tTop + TARGET / 2, size: TARGET };
  const tg = s.add.graphics();
  anvil(tg, cx, tTop + TARGET + 6, TARGET + 40);
  if (target) tierPlate(tg, cx - TARGET / 2, tTop, TARGET, TARGET, gearTier(target.plus), "gear", color.son);
  else cellPlate(tg, cx - TARGET / 2, tTop, TARGET, TARGET, color.paperDot, null);
  layer.add(tg);
  if (target) {
    const img = iconImage(s, { kind: "icon", id: target.defId }, cx, tTop + TARGET / 2, TARGET * 0.8);
    if (img) layer.add(img);
    plusBadge(s, layer, cx - TARGET / 2 + 5, tTop + 4, target.plus, 18);
    tap(s, layer, cx - TARGET / 2, tTop, TARGET, TARGET, mt, () => pick(target.uid), () => describeGear(content, target));
  } else {
    const hint = s.add.text(cx, tTop + TARGET / 2, t("ui.prep.empty"), textStyleFor(s, "body", 14, css.goLo, "500")).setOrigin(0.5);
    layer.add(hint);
  }
  const nameY = tTop + TARGET + 6 + 34 + 8 + fontPx(s, 20) / 2;
  if (target) {
    const nm = s.add.text(cx, nameY, target.plus > 0 ? `${t(target.defId)} +${target.plus}` : t(target.defId), textStyleFor(s, "display", 22, css.ink)).setOrigin(0.5);
    layer.add(clampText(nm, cR - cL, 1));
  }

  const matLabelY = nameY + fontPx(s, 20) / 2 + 20;
  label(cx, matLabelY, tf("ui.forge.materials", { n: state.sel.materialUids.length, max: ENHANCE.maxMaterials }), 0.5);
  const matSize = Math.min(MAT, (cR - cL - 4 * 8) / ENHANCE.maxMaterials);
  const matTop = matLabelY + Math.max(20, fontPx(s, 18) / 2 + 10);
  const rowW = ENHANCE.maxMaterials * matSize + (ENHANCE.maxMaterials - 1) * 8;
  const matAnchors: (ForgeFxAnchor & { defId: string })[] = [];
  for (let i = 0; i < ENHANCE.maxMaterials; i++) {
    const x = cx - rowW / 2 + i * (matSize + 8);
    const uid = state.sel.materialUids[i];
    const m: GearInstance | undefined = uid === undefined ? undefined : profile.gear.find((g) => g.uid === uid);
    const g = s.add.graphics();
    if (m) tierPlate(g, x, matTop, matSize, matSize, gearTier(m.plus), "gear", null);
    else cellPlate(g, x, matTop, matSize, matSize, color.paperDot, null);
    layer.add(g);
    if (m) {
      const img = iconImage(s, { kind: "icon", id: m.defId }, x + matSize / 2, matTop + matSize / 2, matSize * 0.78);
      if (img) layer.add(img);
      plusBadge(s, layer, x + 3, matTop + 2, m.plus, 13);
      matAnchors.push({ x: x + matSize / 2, y: matTop + matSize / 2, size: matSize, defId: m.defId });
      tap(s, layer, x, matTop, matSize, matSize, mt, () => pick(m.uid), () => describeGear(content, m));
    }
  }
  const hintY = matTop + matSize + 14;
  const showMessage = state.message !== null && now >= state.messageAt;
  if (!showMessage) {
    const hint = target ? tf("ui.forge.pickMaterials", { max: ENHANCE.maxMaterials }) : t("ui.forge.pickTarget");
    const h = s.add.text(cx, hintY, hint, { ...textStyleFor(s, "body", 15, css.goLo, "500"), align: "center" }).setOrigin(0.5, 0);
    layer.add(clampText(h, cR - cL, 3));
  }

  // -- right: chance, cost, next level, "Rèn"
  const rx = colR;
  label(rx, y0, t("ui.forge.rate"));
  const pct = s.add.text(rx, gridTop - 4, target ? `${ratePct(pv.rate)}%` : "—", textStyleFor(s, "display", 56, pv.rate > 0 ? css.ngheLo : css.goLo)).setOrigin(0, 0);
  layer.add(pct);
  const barY = pct.y + pct.height + 6;
  const barH = 28;
  const bar = s.add.graphics();
  bar.fillStyle(color.ink, 1);
  bar.fillRoundedRect(rx, barY + 3, RIGHT_W, barH, radius.bar);
  bar.fillStyle(color.paperDot, 1);
  bar.fillRoundedRect(rx, barY, RIGHT_W, barH, radius.bar);
  if (pv.fill > 0) {
    bar.fillStyle(color.nghe, 1);
    bar.fillRoundedRect(rx, barY, Math.max(radius.bar * 2, RIGHT_W * pv.fill), barH, radius.bar);
    bar.fillStyle(color.ngheHi, 1);
    bar.fillRect(rx + 4, barY + 4, Math.max(0, RIGHT_W * pv.fill - 8), 5);
  }
  bar.lineStyle(stroke.main, color.ink, 1);
  bar.strokeRoundedRect(rx, barY, RIGHT_W, barH, radius.bar);
  // ticks at each fifth of the bar, to read the fill at a glance
  bar.lineStyle(stroke.small, color.ink, 0.35);
  for (let i = 1; i < 5; i++) bar.lineBetween(rx + (RIGHT_W * i) / 5, barY + 4, rx + (RIGHT_W * i) / 5, barY + barH - 4);
  layer.add(bar);
  let y = barY + barH + 10;
  if (target && pv.maxRate > 0) {
    const mr = s.add.text(rx, y, tf("ui.forge.maxRate", { pct: ratePct(pv.maxRate) }), textStyleFor(s, "body", 14, css.goLo, "700")).setOrigin(0, 0);
    layer.add(mr);
    y = mr.y + mr.height + 10;
  }
  if (target && pv.gold > 0) {
    const costY = y + fontPx(s, 22) / 2 + 4;
    const cl = label(rx, costY, t("ui.forge.cost"));
    priceTag(s, layer, rx + cl.width + 14, costY, pv.gold, 26, pv.shortBy > 0 ? css.son : css.goLo, "left", 12);
    y = costY + fontPx(s, 26) / 2 + 12;
  }
  const btnH = Math.max(76, mt);
  const btnY = area.y + area.h - 24 - btnH / 2;
  if (target) {
    const next = s.add.text(rx, y, pv.nextLine, { ...textStyleFor(s, "body", 15, css.ink, "700"), lineSpacing: 2 }).setOrigin(0, 0);
    const lineH = Math.max(1, next.height);
    const room = btnY - btnH / 2 - 44 - y;
    layer.add(clampText(next, RIGHT_W, Math.max(1, Math.min(3, Math.floor(room / lineH)))));
  }
  const playing = fx.playing(now);
  const blocker = readonly ? t("ui.forge.readonly") : pv.blocker;
  if (blocker !== null && (target || readonly)) {
    const b = s.add.text(rx + RIGHT_W / 2, btnY - btnH / 2 - 18, blocker, { ...textStyleFor(s, "body", 15, pv.shortBy > 0 || readonly ? css.son : css.goLo, "700"), align: "center" }).setOrigin(0.5, 1);
    layer.add(clampText(b, RIGHT_W, 2));
  }

  const forge = (): void => {
    if (state.busy || readonly || fx.playing(s.time.now) || !pv.canForge || !target) return;
    state.busy = true;
    const from = target.plus;
    const materials = matAnchors.slice();
    const r = forgeRun(profile, content, state.sel, forgeRng());
    if (!r.ok) {
      state.message = { ok: false, text: r.message };
      state.messageAt = 0;
      ctx.refresh();
      return;
    }
    const t0 = s.time.now;
    fx.play({ success: r.success, defId: r.defId, from, to: r.plus, target: targetAnchor, materials }, t0);
    state.sel = { targetUid: state.sel.targetUid, materialUids: [] };
    state.message = r.success ? { ok: true, text: tf("ui.forge.success", { name: t(r.defId), n: r.plus }) } : { ok: false, text: failLine(r.plus) };
    // the line waits for the blow; the button wakes when the effect is over
    state.messageAt = t0 + FORGE_FX.strike;
    // a few ms past the strike, so the scene clock has certainly reached the message gate
    s.time.delayedCall(FORGE_FX.strike + 16, () => ctx.refresh());
    s.time.delayedCall(FORGE_FX.end + 20, () => ctx.refresh());
    ctx.commit(r.profile);
  };
  drawButton(s, layer, {
    x: rx + RIGHT_W / 2,
    y: btnY,
    w: RIGHT_W,
    h: btnH,
    minTouch: mt,
    label: t("ui.forge.go"),
    selected: pv.canForge && !readonly && !playing,
    enabled: pv.canForge && !readonly && !playing,
    fontSize: 36,
    onClick: forge,
  });

  if (showMessage && state.message) {
    const m = s.add
      .text(cx, hintY, state.message.text, { ...textStyleFor(s, "body", 18, state.message.ok ? css.lucLo : css.son, "700"), align: "center" })
      .setOrigin(0.5, 0);
    layer.add(clampText(m, cR - cL + 40, 2));
  }
}
