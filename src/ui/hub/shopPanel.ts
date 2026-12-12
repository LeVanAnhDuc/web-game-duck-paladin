import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import { t, tf } from "../../i18n";
import { iconImage } from "../cardPick";
import { paperPlate, textStyle } from "../hud/draw";
import { drawButton } from "../launcher";
import type { HubContext } from "./panel";
import { entryLine, paginate, SHOP_SECTIONS, shopBuy, shopModel, type ShopEntry, type ShopSection } from "./shopModel";
import { cellPlate, drawPager, priceTag } from "./widgets";

const { color, css } = TOKENS;

/** A line under a panel after a transaction: what happened, or why it was refused. */
export interface PanelMessage {
  text: string;
  ok: boolean;
}

/** Shop choices that outlive a re-render; owned by the Hub scene. */
export interface ShopUiState {
  section: ShopSection;
  page: number;
  message: PanelMessage | null;
  /** True between a tap and the re-render it causes: a second tap is ignored. */
  busy: boolean;
}

export const newShopUiState = (): ShopUiState => ({ section: "heroes", page: 0, message: null, busy: false });

const COLS = 4;
const ROWS = 2;
const GAP = 16;
const PIC = 88;

/** The transaction message line at the bottom of a Hub panel. */
export function drawMessage(ctx: HubContext, x: number, y: number, message: PanelMessage | null): void {
  if (!message) return;
  const { scene: s, layer } = ctx;
  layer.add(s.add.text(x, y, message.text, textStyle("body", 18, message.ok ? css.lucLo : css.son, "700")).setOrigin(0.5));
}

function buttonLabel(e: ShopEntry): string {
  switch (e.state) {
    case "buy":
      return t("ui.shop.buy");
    case "owned":
      return t("ui.shop.owned");
    case "locked":
      return t("ui.shop.locked");
    case "poor":
      return tf("ui.shop.short", { n: e.shortBy ?? 0 });
  }
}

/**
 * The shop: section tabs (Anh hùng · Lính · Kỹ năng · Vật phẩm) over a paged grid of
 * cards — picture, name, a short line, price, and Mua / Đã có / Thiếu X vàng. Every buy
 * goes through core, then `ctx.commit` saves and re-renders the gold. Read-only under
 * the dev expected preset.
 */
export function drawShopPanel(ctx: HubContext, state: ShopUiState): void {
  const { scene: s, layer, area, mt } = ctx;
  state.busy = false;
  const readonly = ctx.preset !== "save";
  const model = shopModel(ctx.profile, content);

  const plate = s.add.graphics();
  paperPlate(plate, area.x, area.y, area.w, area.h);
  layer.add(plate);

  // section tabs, pager on the right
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
        state.page = 0;
        state.message = null;
        ctx.refresh();
      },
    });
  });

  const top = tabY + tabH / 2 + 22;
  const msgH = 40;
  const cardW = (area.w - 48 - (COLS - 1) * GAP) / COLS;
  const cardH = (area.y + area.h - msgH - top - (ROWS - 1) * GAP - 6) / ROWS;
  const paged = paginate(model[state.section], state.page, COLS * ROWS);
  state.page = paged.page;
  drawPager(ctx, area.x + area.w - 24, tabY, paged.page, paged.pages, (page) => {
    state.page = page;
    state.message = null;
    ctx.refresh();
  });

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

  paged.items.forEach((e, i) => {
    const x = area.x + 24 + (i % COLS) * (cardW + GAP);
    const y = top + Math.floor(i / COLS) * (cardH + GAP);
    const owned = e.state === "owned";
    const g = s.add.graphics();
    cellPlate(g, x, y, cardW, cardH, owned ? color.paperDot : color.da, null);
    layer.add(g);

    // bottom up: the button, the price row above it, the picture in what is left (the
    // touch floor makes the button taller on a phone, so the picture shrinks there)
    const btnH = Math.max(48, mt);
    const btnY = y + cardH - 12 - btnH / 2;
    const priceY = Math.min(y + 12 + PIC + 16, btnY - btnH / 2 - 16);
    const picSize = Math.max(48, Math.min(PIC, priceY - 14 - (y + 12) - 2));
    const pic = iconImage(s, e.kind === "hero" || e.kind === "unit" ? { kind: "unit", id: e.id } : { kind: "icon", id: e.id }, x + 12 + picSize / 2, y + 12 + picSize / 2, picSize);
    if (pic) layer.add(pic);
    const textX = x + 12 + PIC + 12;
    const textW = cardW - (textX - x) - 10;
    layer.add(s.add.text(textX, y + 12, t(e.id), { ...textStyle("display", 22, css.ink), wordWrap: { width: textW } }).setOrigin(0, 0));
    layer.add(
      s.add
        .text(textX, y + 44, entryLine(content, e), { ...textStyle("body", 13, css.goLo, "500"), wordWrap: { width: textW }, lineSpacing: 1 })
        .setOrigin(0, 0),
    );

    if (e.kind === "hero" && e.price === 0) {
      layer.add(s.add.text(x + 14, priceY, t("ui.shop.free"), textStyle("display", 20, css.goLo)).setOrigin(0, 0.5));
    } else if (e.state !== "locked" && !(owned && e.price === 0)) {
      priceTag(s, layer, x + 14, priceY, e.price, 20, e.state === "poor" ? css.son : css.goLo);
    }
    if (e.owned !== undefined) {
      layer.add(
        s.add.text(x + cardW - 12, priceY, tf("ui.shop.ownedCount", { n: e.owned }), textStyle("body", 14, css.goLo, "700")).setOrigin(1, 0.5),
      );
    }
    drawButton(s, layer, {
      x: x + cardW / 2,
      y: btnY,
      w: cardW - 24,
      h: btnH,
      minTouch: mt,
      label: buttonLabel(e),
      selected: e.state === "buy" && !readonly,
      enabled: e.state === "buy" && !readonly,
      fontSize: e.state === "poor" ? 20 : 24,
      onClick: () => buy(e),
    });
  });

  const msgY = area.y + area.h - msgH / 2 - 4;
  if (readonly) drawMessage(ctx, area.x + area.w / 2, msgY, { ok: false, text: t("ui.shop.readonly") });
  else drawMessage(ctx, area.x + area.w / 2, msgY, state.message);
}
