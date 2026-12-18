import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import { dropTable } from "../../core/drops";
import type { Profile } from "../../core/profile";
import type { Difficulty } from "../../core/types";
import { t, tf } from "../../i18n";
import { iconImage } from "../cardPick";
import { describeDropPool, DROP_ICON_SLOT, dropIconRow } from "../dropText";
import { clampText, compactLayout, fontPx, NUMBER_CSS_MIN, paperPlate, textStyleFor } from "../hud/draw";
import { drawButton } from "../launcher";
import { describeGear } from "../gearInfo";
import { describeTerrainBuff, terrainBuff } from "../terrainBuff";
import { gearTier, unitTier } from "../tiers";
import { DIFFICULTIES, equipInPrep, heroGrid, prepModel, stageByOrder, type OwnedGear, type PrepSlot } from "./hubModel";
import type { HubContext } from "./panel";
import { drawEnemyStep } from "./enemyPanel";
import { DIFFICULTY_COLOR } from "./stageMap";
import { LIST_BAR, LIST_PAD, ScrollList } from "./scrollList";
import { captionRoom, cellPlate, plusBadge, slotInset, tap, tierPlate } from "./widgets";

const { color, css } = TOKENS;

export type SlotRef = { kind: "skill" | "item"; index: number };

/** Prep choices that outlive a re-render; owned by the Hub scene. */
export interface PrepState {
  stageOrder: number;
  heroId: string;
  difficulty: Difficulty;
  /** The loadout slot the gear list fills. */
  slot: SlotRef;
  /** The last refused equip, already translated; cleared by the next change. */
  error: string | null;
  /** Scroll offset of the owned gear list (FR-43); reset when the slot kind changes. */
  gearScroll: number;
  /** "Quân địch" (the stage's enemy roster, FR-46) or "Trang bị" (hero and loadout). */
  view: PrepView;
  /** Scroll offset of the enemy roster grid (FR-46, FR-43 list). */
  enemyScroll: number;
}

export const PREP_VIEWS = ["enemies", "loadout"] as const;
export type PrepView = (typeof PREP_VIEWS)[number];

/** Right edge of the hero column, from the panel left; the loadout column starts 16 px after it. */
const HERO_COL_END = 300;
const CELL = 88;
const CELL_GAP = 12;
/** Owned-gear grid per layout: on a phone fewer, wider cells keep names at the 12 px floor. */
const GEAR_GRID = {
  wide: { cell: 92, gap: 10, cols: 4, rows: 3 },
  compact: { cell: 120, gap: 10, cols: 3, rows: 2 },
} as const;

/**
 * The battle prep panel: owned heroes, the hero's ★ skill plus 3 skill and 2 item slots,
 * the owned gear for the selected slot (equip / unequip through core `equip`, refusals
 * shown in Vietnamese), the difficulty and "Vào trận". `profile` is the saved profile, or
 * the expected one under the dev preset, where the loadout is read-only.
 */
export function drawPrepPanel(ctx: HubContext, state: PrepState, profile: Profile, readonly: boolean): void {
  const { scene: s, layer, area, mt } = ctx;
  const stage = stageByOrder(content, state.stageOrder);
  if (!stage) return;
  const model = prepModel(profile, content, state.heroId);
  state.heroId = model.heroId;
  const compact = compactLayout(s);
  const gearGrid = compact ? GEAR_GRID.compact : GEAR_GRID.wide;
  const GEAR_CELL = gearGrid.cell;
  const GEAR_GAP = gearGrid.gap;
  const GEAR_COLS = gearGrid.cols;
  const GEAR_ROWS = gearGrid.rows;

  const plate = s.add.graphics();
  paperPlate(plate, area.x, area.y, area.w, area.h);
  layer.add(plate);

  // header: back to the map, and the stage being prepared
  const headH = Math.max(52, mt);
  drawButton(s, layer, {
    x: area.x + 20 + 80,
    y: area.y + 16 + headH / 2,
    w: 160,
    h: headH,
    minTouch: mt,
    label: `‹ ${t("ui.prep.back")}`,
    fontSize: 22,
    onClick: () => ctx.goTab("map"),
  });
  // Quân địch · Trang bị: the two steps of prep, a segmented control at the header's right
  const segW = Math.max(mt, Math.min(150, fontPx(s, 20) * 5.6));
  const segLeft = area.x + area.w - 20 - PREP_VIEWS.length * (segW + 6) + 6;
  PREP_VIEWS.forEach((v, i) => {
    const on = state.view === v;
    drawButton(s, layer, {
      x: segLeft + segW / 2 + i * (segW + 6),
      y: area.y + 16 + headH / 2,
      w: segW,
      h: headH,
      minTouch: mt,
      label: t(`ui.prep.tab.${v}`),
      selected: on,
      fontSize: 20,
      onClick: () => {
        if (on) return;
        state.view = v;
        state.error = null;
        ctx.refresh();
      },
    });
  });
  const titleL = area.x + 20 + 160 + 12;
  const titleText = s.add
    .text((titleL + segLeft - 12) / 2, area.y + 16 + headH / 2, tf("ui.prep.title", { stage: t(stage.id), terrain: t(stage.terrain) }), textStyleFor(s, "display", 32, css.goLo))
    .setOrigin(0.5);
  layer.add(clampText(titleText, segLeft - 12 - titleL, 1));

  // what the terrain buff does here for the selected hero (or who would get it)
  const buffY = area.y + 16 + headH + 18;
  const buffActive = terrainBuff(content, stage.terrain, model.heroId).active;
  const buffText = s.add
    .text(area.x + 40, buffY, describeTerrainBuff(content, stage.terrain, model.heroId, model.heroIds), textStyleFor(s, "body", 16, buffActive ? css.lucLo : css.goLo, "700"))
    .setOrigin(0, 0.5);
  clampText(buffText, area.w - 68, 1);
  if (buffActive) {
    // a nghe stripe marks the buff, as on the battle HUD's terrain label (gold = value, MASTER §2)
    const stripe = s.add.graphics();
    stripe.fillStyle(color.nghe, 1);
    stripe.fillRect(area.x + 28, buffY - 9, 4, 18);
    layer.add(stripe);
  }
  layer.add(buffText);

  const y0 = buffY + Math.max(26, fontPx(s, 16) / 2 + 18);
  const label = (x: number, y: number, text: string): void => {
    layer.add(s.add.text(x, y, text, textStyleFor(s, "body", 18, css.goLo, "700")).setOrigin(0, 0.5));
  };

  if (state.view === "enemies") {
    drawEnemyStep(ctx, stage, state.difficulty, y0 - 10, area.y + area.h - 24 - Math.max(76, mt) / 2 - Math.max(60, mt) / 2 - 44, {
      get scroll() {
        return state.enemyScroll;
      },
      set scroll(v: number) {
        state.enemyScroll = v;
      },
    });
    footer();
    return;
  }

  // -- heroes
  const colA = area.x + 28;
  const HERO_COL_W = HERO_COL_END - 28;
  label(colA, y0, t("ui.prep.hero"));
  // cards wrap into rows (and shorten) so a third or later hero stays clear of the loadout column
  const heroTop = y0 + 22;
  const heroBottom = area.y + area.h - 24 - Math.max(76, mt) / 2 - Math.max(60, mt) / 2 - 44;
  const grid = heroGrid(model.heroIds.length, HERO_COL_W, heroBottom - heroTop, { w: 128, h: compact ? 184 : 168, gap: 14 });
  model.heroIds.forEach((id, i) => {
    const { w, h } = grid;
    const at = grid.at(i);
    const x = colA + at.x;
    const y = heroTop + at.y;
    const selected = id === model.heroId;
    const g = s.add.graphics();
    tierPlate(g, x, y, w, h, unitTier(profile.heroes[id]?.level ?? 1), "unit", selected ? color.son : null);
    layer.add(g);
    // stacked from the top: portrait, name (up to two lines), level under the name
    const short = h < (compact ? 184 : 168);
    const picSize = short ? Math.max(40, h - 74) : compact ? 76 : 96;
    const img = iconImage(s, { kind: "unit", id }, x + w / 2, y + 8 + picSize / 2, picSize);
    if (img) layer.add(img);
    const heroName = s.add.text(x + w / 2, y + 12 + picSize, t(id), { ...textStyleFor(s, "display", 20, css.ink), align: "center" }).setOrigin(0.5, 0);
    layer.add(clampText(heroName, w - captionRoom(s), short ? 1 : 2));
    layer.add(
      s.add
        .text(x + w / 2, Math.max(heroName.y + heroName.height, short ? y + h - 26 : y + 140), tf("ui.prep.heroLevel", { n: profile.heroes[id]?.level ?? 1 }), textStyleFor(s, "body", 14, css.goLo, "700"))
        .setOrigin(0.5, 0),
    );
    if (!selected) {
      tap(s, layer, x, y, w, h, mt, () => {
        state.heroId = id;
        state.error = null;
        ctx.refresh();
      });
    }
  });

  // -- loadout: ★ skill (fixed) + 3 skill slots, then 2 item slots
  const colB = area.x + HERO_COL_END + 16;
  const slotCell = (slot: PrepSlot, kind: "skill" | "item", x: number, y: number): void => {
    const selected = !readonly && state.slot.kind === kind && state.slot.index === slot.index;
    const g = s.add.graphics();
    const gear = slot.gear;
    if (gear) tierPlate(g, x, y, CELL, CELL, gearTier(gear.plus), "gear", selected ? color.son : null);
    else cellPlate(g, x, y, CELL, CELL, color.paperDot, selected ? color.son : null);
    layer.add(g);
    if (gear) {
      const img = iconImage(s, { kind: "icon", id: gear.defId }, x + CELL / 2, y + CELL / 2, CELL - 14);
      if (img) layer.add(img);
      plusBadge(s, layer, x + 6, y + 4, gear.plus, 15);
    } else {
      layer.add(s.add.text(x + CELL / 2, y + CELL / 2, t("ui.prep.empty"), textStyleFor(s, "body", 14, css.goLo, "500")).setOrigin(0.5));
    }
    layer.add(s.add.text(x + CELL / 2, y + CELL + 14, tf("ui.prep.slotN", { n: slot.index + 1 }), textStyleFor(s, "body", 13, css.goLo, "700")).setOrigin(0.5));
    const canPick = !readonly && !selected;
    if (canPick || gear) {
      const pick = (): void => {
        if (state.slot.kind !== kind) state.gearScroll = 0;
        state.slot = { kind, index: slot.index };
        state.error = null;
        ctx.refresh();
      };
      tap(s, layer, x, y, CELL, CELL, mt, canPick ? pick : null, gear ? () => describeGear(content, gear) : undefined);
    }
  };

  label(colB, y0, t("ui.prep.skills"));
  const rowS = y0 + 24;
  if (model.signatureSkillId) {
    const g = s.add.graphics();
    cellPlate(g, colB, rowS, CELL, CELL, color.nghe, null);
    layer.add(g);
    const img = iconImage(s, { kind: "icon", id: model.signatureSkillId }, colB + CELL / 2, rowS + CELL / 2, CELL - 14);
    if (img) layer.add(img);
    layer.add(s.add.text(colB + CELL / 2, rowS + CELL + 14, `★ ${t("ui.prep.signature")}`, textStyleFor(s, "body", 13, css.sonLo, "700")).setOrigin(0.5));
    const sigId = model.signatureSkillId;
    tap(s, layer, colB, rowS, CELL, CELL, mt, null, () => describeGear(content, { kind: "skill", defId: sigId, plus: 0 }));
  }
  model.skillSlots.forEach((slot, i) => slotCell(slot, "skill", colB + (i + 1) * (CELL + CELL_GAP), rowS));

  const rowI = rowS + CELL + 66;
  label(colB, rowI - 24, t("ui.prep.items"));
  model.itemSlots.forEach((slot, i) => slotCell(slot, "item", colB + i * (CELL + CELL_GAP), rowI));

  const selectedSlot = (state.slot.kind === "skill" ? model.skillSlots : model.itemSlots)[state.slot.index];
  const equip = (uid: string | null): void => {
    const r = equipInPrep(profile, content, model.heroId, state.slot, uid);
    if (r.ok) {
      state.error = null;
      ctx.commit(r.profile);
    } else {
      state.error = t(r.messageKey);
      ctx.refresh();
    }
  };
  if (!readonly && selectedSlot?.gear) {
    // right after the last slot of the selected kind, so it reads as "take this one off"
    const bh = Math.max(48, mt);
    const slotsInRow = state.slot.kind === "skill" ? model.skillSlots.length + 1 : model.itemSlots.length;
    const unequipW = 90;
    drawButton(s, layer, {
      x: colB + slotsInRow * (CELL + CELL_GAP) + unequipW / 2,
      y: (state.slot.kind === "skill" ? rowS : rowI) + CELL / 2,
      w: unequipW,
      h: bh,
      minTouch: mt,
      label: t("ui.prep.unequip"),
      fontSize: 22,
      onClick: () => equip(null),
    });
  }

  // -- owned gear for the selected slot
  const colC = area.x + area.w - 28 - (GEAR_COLS * GEAR_CELL + (GEAR_COLS - 1) * GEAR_GAP);
  const errorY = rowI + CELL + 56;
  const hintW = colC - 16 - colB;
  if (readonly) {
    layer.add(
      s.add
        .text(colC, y0 + 24, t("ui.prep.readonly"), { ...textStyleFor(s, "body", 16, css.sonLo, "700"), wordWrap: { width: GEAR_COLS * (GEAR_CELL + GEAR_GAP) } })
        .setOrigin(0, 0),
    );
  } else {
    const list: OwnedGear[] = state.slot.kind === "skill" ? model.skills : model.items;
    label(colC, y0, t(state.slot.kind === "skill" ? "ui.prep.ownedSkills" : "ui.prep.ownedItems"));
    if (list.length === 0) {
      layer.add(
        s.add
          .text(colC, y0 + 30, t(state.slot.kind === "skill" ? "ui.prep.noSkills" : "ui.prep.noItems"), {
            ...textStyleFor(s, "body", 16, css.ink, "500"),
            wordWrap: { width: GEAR_COLS * (GEAR_CELL + GEAR_GAP) },
          })
          .setOrigin(0, 0),
      );
    }
    // GEAR_ROWS rows in view, the rest scrolls (FR-43): below the grid the start button needs the room
    const gridW = GEAR_COLS * GEAR_CELL + (GEAR_COLS - 1) * GEAR_GAP;
    const rowsH = (n: number): number => n * (GEAR_CELL + GEAR_GAP) - GEAR_GAP;
    const view = { x: colC - LIST_PAD, y: y0 + 24 - LIST_PAD, w: gridW + 2 * LIST_PAD + LIST_BAR, h: rowsH(GEAR_ROWS) + 2 * LIST_PAD };
    const scroller = new ScrollList(ctx, view, { get scroll() { return state.gearScroll; }, set scroll(v: number) { state.gearScroll = v; } });
    scroller.setContentHeight(rowsH(Math.ceil(list.length / GEAR_COLS)) + 2 * LIST_PAD);
    const equipTap = scroller.guard(equip);
    list.forEach((o, i) => {
      const layer = scroller.layer;
      const x = colC + (i % GEAR_COLS) * (GEAR_CELL + GEAR_GAP);
      const y = y0 + 24 + Math.floor(i / GEAR_COLS) * (GEAR_CELL + GEAR_GAP);
      const here = o.equippedBy === model.heroId;
      const inSelected = here && o.slot === state.slot.index;
      const g = s.add.graphics();
      tierPlate(g, x, y, GEAR_CELL, GEAR_CELL, gearTier(o.gear.plus), "gear", inSelected ? color.son : null);
      layer.add(g);
      const img = iconImage(s, { kind: "icon", id: o.gear.defId }, x + GEAR_CELL / 2, y + GEAR_CELL * 0.41, GEAR_CELL * 0.63);
      if (img) layer.add(img);
      const gearName = s.add.text(x + GEAR_CELL / 2, y + GEAR_CELL - 4 - slotInset(s), t(o.gear.defId), textStyleFor(s, "body", 12, css.ink, "700")).setOrigin(0.5, 1);
      layer.add(clampText(gearName, GEAR_CELL - captionRoom(s), 1));
      plusBadge(s, layer, x + 5, y + 4, o.gear.plus, 14);
      if (o.equippedBy !== null && o.slot !== null) {
        const tag = here ? tf("ui.prep.slotN", { n: o.slot + 1 }) : t(o.equippedBy);
        const tagText = s.add
          .text(x + GEAR_CELL - 4, y + 4, tag, { ...textStyleFor(s, "body", 11, here ? css.paper : css.ink, "700"), backgroundColor: here ? css.son : css.daLo, padding: { x: 4, y: 1 } })
          .setOrigin(1, 0);
        layer.add(clampText(tagText, GEAR_CELL - 36, 1));
      }
      // tapping the gear that already fills the selected slot takes it off again
      tap(s, layer, x, y, GEAR_CELL, GEAR_CELL, mt, () => equipTap(inSelected ? null : o.gear.uid), () => describeGear(content, o.gear));
    });
    if (list.length > 0 && !state.error) {
      const hint = s.add.text(colB, errorY, t("ui.prep.pickSlot"), textStyleFor(s, "body", 15, css.goLo, "500")).setOrigin(0, 0.5);
      layer.add(clampText(hint, hintW, 2));
    }
  }
  if (state.error) {
    const err = s.add.text(colB, errorY, state.error, textStyleFor(s, "body", 18, css.son, "700")).setOrigin(0, 0.5);
    layer.add(clampText(err, hintW, 2));
  }

  footer();

  /** Difficulty, the boss drop pool and "Vào trận": the same on both steps. */
  function footer(): void {
    if (!stage) return;
    const colA = area.x + 28;
    // -- difficulty and start
    const btnH = Math.max(60, mt);
    const rowY = area.y + area.h - 24 - Math.max(76, mt) / 2;
    label(colA, rowY - btnH / 2 - 16, t("ui.prep.difficulty"));
    DIFFICULTIES.forEach((d, i) => {
      drawButton(s, layer, {
        x: colA + 75 + i * 162,
        y: rowY + 6,
        w: 150,
        h: btnH,
        minTouch: mt,
        label: t(`ui.difficulty.${d}`),
        selected: d === state.difficulty,
        fontSize: 24,
        onClick: () => {
          state.difficulty = d;
          ctx.refresh();
        },
      });
      // a coloured underline keys each difficulty to the map's best-difficulty pills
      const u = s.add.graphics();
      u.fillStyle(DIFFICULTY_COLOR[d], 1);
      u.fillRect(colA + 75 + i * 162 - 40, rowY + 6 + btnH / 2 - 9, 80, 4);
      layer.add(u);
    });
    const startH = Math.max(76, mt);
    // what winning can drop, from core's drop table for the picked difficulty (the picker refreshes the panel)
    const pool = dropTable(content, stage, state.difficulty);
    const poolText = describeDropPool(content, stage, state.difficulty);
    if (pool && poolText) {
      const px = colA + 2 * 162 + 150 + 24;
      const pw = area.x + area.w - 28 - 300 - 20 - px;
      // on a phone the hint line above sits lower, so the plate starts nearer the buttons
      const top = rowY - btnH / 2 - (compact ? 14 : 30);
      const bottom = rowY + Math.max(btnH, mt) / 2 + 6;
      const box = s.add.graphics();
      cellPlate(box, px, top, pw, bottom - top, color.ngheHi, null);
      layer.add(box);
      const title = s.add.text(px + 12, top + 8, t("ui.drops.title"), textStyleFor(s, "display", 18, css.sonLo)).setOrigin(0, 0);
      layer.add(clampText(title, pw - 24, 1));
      let ty = title.y + title.height + 2;
      if (!compact) {
        // the stage's own chapter first, then a "+N" cell for what does not fit (FR-65)
        const icon = 22;
        const row = dropIconRow(pool.entries, pw - 24, stage.chapter);
        row.shown.forEach((e, i) => {
          const img = iconImage(s, { kind: "icon", id: e.defId }, px + 12 + icon / 2 + i * DROP_ICON_SLOT, ty + icon / 2, icon);
          if (img) layer.add(img);
        });
        if (row.more > 0) {
          const more = s.add.text(px + 12 + row.shown.length * DROP_ICON_SLOT, ty + icon / 2, tf("ui.drops.more", { n: row.more }), textStyleFor(s, "body", 14, css.ink, "700")).setOrigin(0, 0.5);
          layer.add(more);
        }
        ty += icon + 2;
      }
      const line = s.add.text(px + 12, ty, poolText, textStyleFor(s, "body", 14, css.ink, "700")).setOrigin(0, 0);
      layer.add(clampText(line, pw - 24, 2));
    }
    drawButton(s, layer, {
      x: area.x + area.w - 28 - 150,
      y: rowY,
      w: 300,
      h: startH,
      minTouch: mt,
      label: t("ui.prep.start"),
      selected: true,
      fontSize: 36,
      onClick: () =>
        ctx.startBattle({ stageOrder: state.stageOrder, heroId: model.heroId, difficulty: state.difficulty, preset: ctx.preset }),
    });
  }
}
