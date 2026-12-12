import type Phaser from "phaser";
import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import type { Profile } from "../../core/profile";
import type { Difficulty } from "../../core/types";
import { t, tf } from "../../i18n";
import { iconImage } from "../cardPick";
import { paperPlate, textStyle } from "../hud/draw";
import { drawButton } from "../launcher";
import { DIFFICULTIES, equipInPrep, prepModel, type OwnedGear, type PrepSlot } from "./hubModel";
import type { HubContext } from "./panel";
import { DIFFICULTY_COLOR } from "./stageMap";

const { color, css, stroke, radius } = TOKENS;

export type SlotRef = { kind: "skill" | "item"; index: number };

/** Prep choices that outlive a re-render; owned by the Hub scene. */
export interface PrepState {
  stageIndex: number;
  heroId: string;
  difficulty: Difficulty;
  /** The loadout slot the gear list fills. */
  slot: SlotRef;
  /** The last refused equip, already translated; cleared by the next change. */
  error: string | null;
}

const CELL = 88;
const CELL_GAP = 12;
const GEAR_CELL = 92;
const GEAR_GAP = 10;
const GEAR_COLS = 4;
const GEAR_ROWS = 3;

function cellPlate(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number,
  ring: number | null,
): void {
  if (ring !== null) {
    g.fillStyle(ring, 1);
    g.fillRoundedRect(x - 5, y - 5, w + 10, h + 10, radius.cell + 3);
  }
  g.fillStyle(color.ink, 1);
  g.fillRoundedRect(x, y + 3, w, h, radius.cell);
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x, y, w, h, radius.cell);
  g.lineStyle(stroke.main, color.ink, 1);
  g.strokeRoundedRect(x, y, w, h, radius.cell);
}

function tap(s: Phaser.Scene, layer: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, mt: number, onTap: () => void): void {
  const zone = s.add.zone(x + w / 2, y + h / 2, Math.max(w, mt), Math.max(h, mt)).setInteractive({ useHandCursor: true });
  zone.on("pointerup", onTap);
  layer.add(zone);
}

/**
 * The battle prep panel: owned heroes, the hero's ★ skill plus 3 skill and 2 item slots,
 * the owned gear for the selected slot (equip / unequip through core `equip`, refusals
 * shown in Vietnamese), the difficulty and "Vào trận". `profile` is the saved profile, or
 * the expected one under the dev preset, where the loadout is read-only.
 */
export function drawPrepPanel(ctx: HubContext, state: PrepState, profile: Profile, readonly: boolean): void {
  const { scene: s, layer, area, mt } = ctx;
  const stage = content.stages.find((st) => st.index === state.stageIndex);
  if (!stage) return;
  const model = prepModel(profile, content, state.heroId);
  state.heroId = model.heroId;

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
  layer.add(
    s.add
      .text(area.x + area.w / 2, area.y + 16 + headH / 2, tf("ui.prep.title", { stage: t(stage.id), terrain: t(stage.terrain) }), textStyle("display", 32, css.goLo))
      .setOrigin(0.5),
  );

  const y0 = area.y + 28 + headH + 16;
  const label = (x: number, y: number, text: string): void => {
    layer.add(s.add.text(x, y, text, textStyle("body", 18, css.goLo, "700")).setOrigin(0, 0.5));
  };

  // -- heroes
  const colA = area.x + 28;
  label(colA, y0, t("ui.prep.hero"));
  model.heroIds.forEach((id, i) => {
    const w = 128;
    const h = 168;
    const x = colA + i * (w + 14);
    const y = y0 + 22;
    const selected = id === model.heroId;
    const g = s.add.graphics();
    cellPlate(g, x, y, w, h, selected ? color.ngheHi : color.da, selected ? color.son : null);
    layer.add(g);
    const img = iconImage(s, { kind: "unit", id }, x + w / 2, y + 56, 96);
    if (img) layer.add(img);
    layer.add(s.add.text(x + w / 2, y + 120, t(id), { ...textStyle("display", 20, css.ink), align: "center", wordWrap: { width: w - 8 } }).setOrigin(0.5));
    layer.add(s.add.text(x + w / 2, y + 148, tf("ui.prep.heroLevel", { n: profile.heroes[id]?.level ?? 1 }), textStyle("body", 14, css.goLo, "700")).setOrigin(0.5));
    if (!selected) {
      tap(s, layer, x, y, w, h, mt, () => {
        state.heroId = id;
        state.error = null;
        ctx.refresh();
      });
    }
  });

  // -- loadout: ★ skill (fixed) + 3 skill slots, then 2 item slots
  const colB = area.x + 336;
  const slotCell = (slot: PrepSlot, kind: "skill" | "item", x: number, y: number): void => {
    const selected = !readonly && state.slot.kind === kind && state.slot.index === slot.index;
    const g = s.add.graphics();
    cellPlate(g, x, y, CELL, CELL, slot.gear ? color.paper : color.paperDot, selected ? color.son : null);
    layer.add(g);
    if (slot.gear) {
      const img = iconImage(s, { kind: "icon", id: slot.gear.defId }, x + CELL / 2, y + CELL / 2, CELL - 14);
      if (img) layer.add(img);
      if (slot.gear.plus > 0) {
        layer.add(s.add.text(x + 6, y + 4, `+${slot.gear.plus}`, { ...textStyle("display", 15, css.ngheHi), backgroundColor: css.ink, padding: { x: 4, y: 0 } }));
      }
    } else {
      layer.add(s.add.text(x + CELL / 2, y + CELL / 2, t("ui.prep.empty"), textStyle("body", 14, css.goLo, "500")).setOrigin(0.5));
    }
    layer.add(s.add.text(x + CELL / 2, y + CELL + 14, tf("ui.prep.slotN", { n: slot.index + 1 }), textStyle("body", 13, css.goLo, "700")).setOrigin(0.5));
    if (!readonly && !selected) {
      tap(s, layer, x, y, CELL, CELL, mt, () => {
        state.slot = { kind, index: slot.index };
        state.error = null;
        ctx.refresh();
      });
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
    layer.add(s.add.text(colB + CELL / 2, rowS + CELL + 14, `★ ${t("ui.prep.signature")}`, textStyle("body", 13, css.sonLo, "700")).setOrigin(0.5));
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
    const bh = Math.max(48, mt);
    drawButton(s, layer, {
      x: colB + 2 * (CELL + CELL_GAP) + 70,
      y: rowI + CELL / 2,
      w: 140,
      h: bh,
      minTouch: mt,
      label: t("ui.prep.unequip"),
      fontSize: 22,
      onClick: () => equip(null),
    });
  }

  // -- owned gear for the selected slot
  const colC = area.x + area.w - 28 - (GEAR_COLS * GEAR_CELL + (GEAR_COLS - 1) * GEAR_GAP);
  const errorY = rowI + CELL + 48;
  if (readonly) {
    layer.add(
      s.add
        .text(colC, y0 + 24, t("ui.prep.readonly"), { ...textStyle("body", 16, css.sonLo, "700"), wordWrap: { width: GEAR_COLS * (GEAR_CELL + GEAR_GAP) } })
        .setOrigin(0, 0),
    );
  } else {
    const list: OwnedGear[] = state.slot.kind === "skill" ? model.skills : model.items;
    label(colC, y0, t(state.slot.kind === "skill" ? "ui.prep.ownedSkills" : "ui.prep.ownedItems"));
    if (list.length === 0) {
      layer.add(
        s.add
          .text(colC, y0 + 30, t(state.slot.kind === "skill" ? "ui.prep.noSkills" : "ui.prep.noItems"), {
            ...textStyle("body", 16, css.ink, "500"),
            wordWrap: { width: GEAR_COLS * (GEAR_CELL + GEAR_GAP) },
          })
          .setOrigin(0, 0),
      );
    }
    const shown = list.slice(0, GEAR_COLS * GEAR_ROWS);
    shown.forEach((o, i) => {
      const x = colC + (i % GEAR_COLS) * (GEAR_CELL + GEAR_GAP);
      const y = y0 + 24 + Math.floor(i / GEAR_COLS) * (GEAR_CELL + GEAR_GAP);
      const here = o.equippedBy === model.heroId;
      const inSelected = here && o.slot === state.slot.index;
      const g = s.add.graphics();
      cellPlate(g, x, y, GEAR_CELL, GEAR_CELL, inSelected ? color.ngheHi : color.da, inSelected ? color.son : null);
      layer.add(g);
      const img = iconImage(s, { kind: "icon", id: o.gear.defId }, x + GEAR_CELL / 2, y + 38, 58);
      if (img) layer.add(img);
      layer.add(
        s.add
          .text(x + GEAR_CELL / 2, y + GEAR_CELL - 13, t(o.gear.defId), { ...textStyle("body", 12, css.ink, "700"), fixedWidth: GEAR_CELL - 6, align: "center" })
          .setOrigin(0.5),
      );
      if (o.gear.plus > 0) {
        layer.add(s.add.text(x + 5, y + 4, `+${o.gear.plus}`, { ...textStyle("display", 14, css.ngheHi), backgroundColor: css.ink, padding: { x: 4, y: 0 } }));
      }
      if (o.equippedBy !== null && o.slot !== null) {
        const tag = here ? tf("ui.prep.slotN", { n: o.slot + 1 }) : t(o.equippedBy);
        layer.add(
          s.add
            .text(x + GEAR_CELL - 4, y + 4, tag, { ...textStyle("body", 11, here ? css.paper : css.ink, "700"), backgroundColor: here ? css.son : css.daLo, padding: { x: 4, y: 1 } })
            .setOrigin(1, 0),
        );
      }
      // tapping the gear that already fills the selected slot takes it off again
      tap(s, layer, x, y, GEAR_CELL, GEAR_CELL, mt, () => equip(inSelected ? null : o.gear.uid));
    });
    if (list.length > shown.length) {
      layer.add(
        s.add
          .text(colC + GEAR_COLS * (GEAR_CELL + GEAR_GAP) - GEAR_GAP, y0 + 24 + GEAR_ROWS * (GEAR_CELL + GEAR_GAP), tf("ui.prep.more", { n: list.length - shown.length }), textStyle("body", 14, css.goLo, "700"))
          .setOrigin(1, 0),
      );
    }
    if (list.length > 0 && !state.error) {
      layer.add(s.add.text(colB, errorY, t("ui.prep.pickSlot"), textStyle("body", 15, css.goLo, "500")).setOrigin(0, 0.5));
    }
  }
  if (state.error) {
    layer.add(s.add.text(colB, errorY, state.error, textStyle("body", 18, css.son, "700")).setOrigin(0, 0.5));
  }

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
      ctx.startBattle({ stageIndex: state.stageIndex, heroId: model.heroId, difficulty: state.difficulty, preset: ctx.preset }),
  });
}
