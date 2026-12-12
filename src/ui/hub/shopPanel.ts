import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import { t, tf } from "../../i18n";
import { iconImage } from "../cardPick";
import { describeGear } from "../gearInfo";
import { gearTier, unitTier } from "../tiers";
import { clampText, compactLayout, paperPlate, textStyleFor } from "../hud/draw";
import { drawButton } from "../launcher";
import type { HubContext } from "./panel";
import { entryLine, SHOP_SECTIONS, shopBuy, shopModel, type ShopEntry, type ShopSection } from "./shopModel";
import { LIST_BAR, LIST_PAD, ScrollList } from "./scrollList";
import { priceTag, tap, tierPlate } from "./widgets";

const { css } = TOKENS;

/** A line under a panel after a transaction: what happened, or why it was refused. */
export interface PanelMessage {
  text: string;
  ok: boolean;
}

/** Shop choices that outlive a re-render; owned by the Hub scene. */
export interface ShopUiState {
  section: ShopSection;
  /** Card grid scroll offset (FR-43). */
  scroll: number;
  message: PanelMessage | null;
  /** True between a tap and the re-render it causes: a second tap is ignored. */
  busy: boolean;
}

export const newShopUiState = (): ShopUiState => ({ section: "heroes", scroll: 0, message: null, busy: false });

const GAP = 16;
const PIC = 88;

/** The transaction message line at the bottom of a Hub panel, cut to one line. */
export function drawMessage(ctx: HubContext, x: number, y: number, maxWidth: number, message: PanelMessage | null): void {
  if (!message) return;
  const { scene: s, layer } = ctx;
  const text = s.add.text(x, y, message.text, textStyleFor(s, "body", 18, message.ok ? css.lucLo : css.son, "700")).setOrigin(0.5);
  layer.add(clampText(text, maxWidth, 1));
}

function buttonLabel(e: ShopEntry): string {
  switch (e.state) {
    case "buy":
      return t("ui.shop.buy");
    case "owned":
      return t("ui.shop.owned");
    case "locked":
      return e.chapter !== undefined ? tf("ui.shop.chapterLocked", { n: e.chapter }) : t("ui.shop.locked");
    case "poor":
      return tf("ui.shop.short", { n: e.shortBy ?? 0 });
  }
}

/**
 * The shop: section tabs (Anh hùng · Lính · Kỹ năng · Vật phẩm) over a scrolling grid of
 * cards — picture, name, a short line, price, and Mua / Đã có / Thiếu X vàng. Every buy
 * goes through core, then `ctx.commit` saves and re-renders the gold. Read-only under
 * the dev expected preset. On a phone the grid drops to 2×2 so the text can stay at the
 * 12 CSS px floor, and price, count and button share the card's bottom row.
 */
export function drawShopPanel(ctx: HubContext, state: ShopUiState): void {
  const { scene: s, layer, area, mt } = ctx;
  state.busy = false;
  const readonly = ctx.preset !== "save";
  const compact = compactLayout(s);
  const cols = compact ? 2 : 4;
  const rows = 2;
  const model = shopModel(ctx.profile, content);

  const plate = s.add.graphics();
  paperPlate(plate, area.x, area.y, area.w, area.h);
  layer.add(plate);

  // section tabs
  const tabH = Math.max(52, mt);
  const tabY = area.y + 16 + tabH / 2;
  const tabW = 176;
  SHOP_SECTIONS.forEach((sec, i) => {
    const selected = sec === state.section;
    drawButton(s, layer, {
      x: area.x + 24 + tabW / 2 + i * (tabW + 10),
      y: tabY,
      w: tabW,
      h: tabH,
      minTouch: mt,
      label: t(`ui.shop.section.${sec}`),
      selected,
      fontSize: 22,
      onClick: () => {
        if (selected) return;
        state.section = sec;
        state.scroll = 0;
        state.message = null;
        ctx.refresh();
      },
    });
  });

  const top = tabY + tabH / 2 + 22;
  const msgH = 40;
  const cardW = (area.w - 48 - (cols - 1) * GAP) / cols;
  const cardH = (area.y + area.h - msgH - top - (rows - 1) * GAP - 6) / rows;
  // two rows of cards in view, the rest scrolls (FR-43)
  const items = model[state.section];
  const view = { x: area.x + 24 - LIST_PAD, y: top - LIST_PAD, w: area.w - 48 + 2 * LIST_PAD + LIST_BAR, h: area.y + area.h - msgH + 2 - (top - LIST_PAD) };
  const scroller = new ScrollList(ctx, view, state);
  scroller.setContentHeight(LIST_PAD + Math.ceil(items.length / cols) * (cardH + GAP) - GAP + LIST_PAD);

  const buy = (e: ShopEntry): void => {
    if (state.busy || readonly) return;
    state.busy = true;
    const r = shopBuy(ctx.profile, content, e);
    if (r.ok) {
      state.message = { ok: true, text: tf("ui.shop.bought", { name: t(e.id) }) };
      ctx.commit(r.profile);
    } else {
      state.message = { ok: false, text: t(r.messageKey) };
      ctx.refresh();
    }
  };

  const buyTap = scroller.guard(buy);
  items.forEach((e, i) => {
    const layer = scroller.layer;
    const x = area.x + 24 + (i % cols) * (cardW + GAP);
    const y = top + Math.floor(i / cols) * (cardH + GAP);
    const g = s.add.graphics();
    const tier =
      e.kind === "hero"
        ? unitTier(ctx.profile.heroes[e.id]?.level ?? 1)
        : e.kind === "unit"
          ? unitTier(ctx.profile.units[e.id]?.level ?? 1)
          : gearTier(e.bestPlus ?? 0);
    tierPlate(g, x, y, cardW, cardH, tier, e.kind === "hero" || e.kind === "unit" ? "unit" : "gear", null);
    layer.add(g);

    // bottom up: the button, then (desktop) the price row above it, then the picture in
    // what is left; on a phone price and count sit beside the button instead
    const btnH = Math.max(48, mt);
    const btnY = y + cardH - 12 - btnH / 2;
    const btnW = compact ? Math.min(280, cardW * 0.45) : cardW - 24;
    const btnX = compact ? x + cardW - 12 - btnW / 2 : x + cardW / 2;
    const priceY = compact ? btnY : Math.min(y + 12 + PIC + 16, btnY - btnH / 2 - 16);
    const picRoom = (compact ? btnY - btnH / 2 - 8 : priceY - 14) - (y + 12);
    const picSize = Math.max(48, Math.min(PIC, picRoom));
    const pic = iconImage(s, e.kind === "hero" || e.kind === "unit" ? { kind: "unit", id: e.id } : { kind: "icon", id: e.id }, x + 12 + picSize / 2, y + 12 + picSize / 2, picSize);
    if (pic) layer.add(pic);

    const textX = x + 12 + Math.max(picSize, compact ? 0 : PIC) + 12;
    const textW = x + cardW - 10 - textX;
    const name = s.add.text(textX, y + 10, t(e.id), textStyleFor(s, "display", 22, css.ink)).setOrigin(0, 0);
    layer.add(clampText(name, textW, 1));
    const lineTop = y + 10 + name.height + 2;
    const lineBottom = compact ? btnY - btnH / 2 - 4 : priceY - 14;
    const line = s.add.text(textX, lineTop, entryLine(content, e), { ...textStyleFor(s, "body", 13, css.goLo, "500"), lineSpacing: 1 }).setOrigin(0, 0);
    const lineH = Math.max(1, line.height);
    clampText(line, textW, Math.max(1, Math.floor((lineBottom - lineTop) / lineH)));
    layer.add(line);

    // the price (a gift hero says so instead; a locked or free owned unit shows none)
    let priceRight = x + 14;
    if (e.price > 0) {
      priceRight += priceTag(s, layer, x + 14, priceY, e.price, 20, e.state === "poor" ? css.son : css.goLo, "left", 12);
    } else if (e.kind === "hero") {
      const free = s.add.text(x + 14, priceY, t("ui.shop.free"), textStyleFor(s, "display", 20, css.goLo)).setOrigin(0, 0.5);
      layer.add(free);
      priceRight += free.width;
    }
    if (e.owned !== undefined) {
      const count = e.bestPlus ? tf("ui.shop.ownedPlus", { n: e.owned, plus: e.bestPlus }) : tf("ui.shop.ownedCount", { n: e.owned });
      const style = textStyleFor(s, "body", 14, css.goLo, "700");
      const ox = compact ? priceRight + 14 : x + cardW - 12;
      const owned = s.add.text(ox, priceY, count, style).setOrigin(compact ? 0 : 1, 0.5);
      layer.add(compact ? clampText(owned, btnX - btnW / 2 - 8 - ox, 1) : owned);
    }
    // skills and items: hover / hold the card above its button for the full numbers
    if (e.kind === "skill" || e.kind === "item") {
      const kind = e.kind;
      const infoH = (compact ? btnY - btnH / 2 - 4 : priceY - 14) - y;
      tap(s, layer, x, y, cardW, infoH, 0, null, () => describeGear(content, { kind, defId: e.id, plus: 0 }));
    }
    drawButton(s, layer, {
      x: btnX,
      y: btnY,
      w: btnW,
      h: btnH,
      minTouch: mt,
      label: buttonLabel(e),
      selected: e.state === "buy" && !readonly,
      enabled: e.state === "buy" && !readonly,
      fontSize: e.state === "poor" ? 20 : 24,
      onClick: () => buyTap(e),
    });
  });

  const msgY = area.y + area.h - msgH / 2 - 4;
  const msg = readonly ? { ok: false, text: t("ui.shop.readonly") } : state.message;
  drawMessage(ctx, area.x + area.w / 2, msgY, area.w - 48, msg);
}
