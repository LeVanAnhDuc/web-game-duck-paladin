import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import { MOTION_PREFS, resetProfile, setReducedMotion } from "../../core/settings";
import { t } from "../../i18n";
import { prefersReducedMotion, setMotionPreference } from "../../platform/device";
import { backupBeforeReset } from "../../platform/storage";
import { clampText, compactLayout, fontPx, NUMBER_CSS_MIN, paperPlate, textStyleFor } from "../hud/draw";
import { drawButton } from "../launcher";
import { KEY_BINDINGS, keyLabel, motionHint, nextResetStep, type ResetStep } from "../settingsModel";
import type { HubContext } from "./panel";
import { cellPlate } from "./widgets";

const { color, css, stroke } = TOKENS;

/** Settings UI state that outlives a re-render; owned by the Hub scene. */
export interface SettingsUiState {
  reset: ResetStep;
}

export function newSettingsUiState(): SettingsUiState {
  return { reset: "idle" };
}

/**
 * Settings tab (spec §7, no audio yet so no volume): reduced motion (Tự động / Bật / Tắt),
 * the language (Tiếng Việt only), the battle keys (read-only) and "Xóa dữ liệu" with an
 * in-game second step. Everything is written to the save; under the dev expected preset
 * the controls are shown but disabled, as that profile is never saved.
 */
export function drawSettingsPanel(ctx: HubContext, state: SettingsUiState): void {
  const { scene: s, layer, area, mt } = ctx;
  const live = ctx.preset === "save";
  const compact = compactLayout(s);
  const plate = s.add.graphics();
  paperPlate(plate, area.x, area.y, area.w, area.h);
  layer.add(plate);
  layer.add(s.add.text(area.x + 28, area.y + 30, t("ui.settings.title"), textStyleFor(s, "display", 32, css.goLo)).setOrigin(0, 0.5));

  const left = area.x + 40;
  const colW = compact ? 600 : 560;
  const right = left + colW + 60;
  const rightW = area.x + area.w - 36 - right;
  const heading = (x: number, y: number, key: string): number => {
    const h = s.add.text(x, y, t(key), textStyleFor(s, "body", 20, css.ink, "700")).setOrigin(0, 0);
    layer.add(h);
    return y + h.height + 10;
  };
  const note = (x: number, y: number, text: string, w: number, lines: number, fill: string = css.goLo): number => {
    const n = s.add.text(x, y, text, textStyleFor(s, "body", 15, fill, "500")).setOrigin(0, 0);
    layer.add(clampText(n, w, lines));
    return y + n.height + 6;
  };
  const btnH = Math.max(52, mt);

  // -- reduced motion
  let y = heading(left, area.y + 64, "ui.settings.motion");
  const pref = ctx.profile.settings.reducedMotion;
  const bw = Math.min(176, (colW - 24) / 3);
  MOTION_PREFS.forEach((p, i) => {
    drawButton(s, layer, {
      x: left + bw / 2 + i * (bw + 12),
      y: y + btnH / 2,
      w: bw,
      h: btnH,
      minTouch: mt,
      label: t(`ui.settings.motion.${p}`),
      selected: p === pref,
      enabled: live,
      fontSize: 22,
      onClick: () => {
        if (p === pref) return;
        setMotionPreference(p);
        ctx.commit(setReducedMotion(ctx.profile, p));
      },
    });
  });
  y += Math.max(btnH, mt) + 10;
  y = note(left, y, motionHint(pref, prefersReducedMotion()), colW, 1, css.ink);
  y = note(left, y, t("ui.settings.motion.effect"), colW, 2);

  // -- language: fixed, shown so the player knows there is no other yet
  y = heading(left, y + 14, "ui.settings.language");
  const langH = Math.max(44, fontPx(s, 20) + 16);
  const lang = s.add.graphics();
  const lw = 200;
  cellPlate(lang, left, y, lw, langH, color.ngheHi, null);
  layer.add(lang);
  layer.add(s.add.text(left + lw / 2, y + langH / 2, t("ui.settings.language.vi"), textStyleFor(s, "display", 20, css.ink)).setOrigin(0.5));
  const only = s.add.text(left + lw + 16, y + langH / 2, t("ui.settings.language.only"), textStyleFor(s, "body", 15, css.goLo, "500")).setOrigin(0, 0.5);
  layer.add(clampText(only, colW - lw - 16, 1));
  y += langH + 8;

  // -- data: two-step reset, the second step drawn in place (never a browser dialog)
  y = heading(left, y + 14, "ui.settings.data");
  if (state.reset === "confirm") {
    const boxH = 24 + fontPx(s, 17) + 12 + btnH + 18;
    const box = s.add.graphics();
    box.fillStyle(color.paper, 1);
    box.fillRoundedRect(left, y, colW, boxH, 12);
    box.lineStyle(stroke.main, color.son, 1);
    box.strokeRoundedRect(left, y, colW, boxH, 12);
    layer.add(box);
    const ask = s.add.text(left + 18, y + 14, t("ui.settings.reset.confirm"), textStyleFor(s, "body", 17, css.sonLo, "700")).setOrigin(0, 0);
    layer.add(clampText(ask, colW - 36, 1));
    const by = y + 14 + ask.height + 12 + btnH / 2;
    const cw = 190;
    drawButton(s, layer, {
      x: left + 18 + cw / 2,
      y: by,
      w: cw,
      h: btnH,
      minTouch: mt,
      label: t("ui.settings.reset.yes"),
      selected: true,
      fontSize: 22,
      onClick: () => {
        state.reset = nextResetStep(state.reset, "confirm");
        // a mistaken reset can still be recovered by hand from `<save>.backup.reset`
        backupBeforeReset();
        const fresh = resetProfile(content);
        setMotionPreference(fresh.settings.reducedMotion);
        ctx.commit(fresh);
      },
    });
    drawButton(s, layer, {
      x: left + 18 + cw + 16 + cw / 2,
      y: by,
      w: cw,
      h: btnH,
      minTouch: mt,
      label: t("ui.settings.reset.no"),
      fontSize: 22,
      onClick: () => {
        state.reset = nextResetStep(state.reset, "cancel");
        ctx.refresh();
      },
    });
  } else {
    const rw = 230;
    drawButton(s, layer, {
      x: left + rw / 2,
      y: y + btnH / 2,
      w: rw,
      h: btnH,
      minTouch: mt,
      label: t("ui.settings.reset"),
      enabled: live,
      fontSize: 22,
      onClick: () => {
        state.reset = nextResetStep(state.reset, "press");
        ctx.refresh();
      },
    });
    const msg = state.reset === "done" ? t("ui.settings.reset.done") : t("ui.settings.reset.hint");
    const after = s.add
      .text(left + rw + 18, y + btnH / 2, msg, textStyleFor(s, "body", 15, state.reset === "done" ? css.lucLo : css.goLo, "700"))
      .setOrigin(0, 0.5);
    layer.add(clampText(after, colW - rw - 18, 2));
  }
  if (!live) note(left, area.y + area.h - 40, t("ui.settings.testProfile"), colW, 1, css.sonLo);

  // -- keys (read-only)
  let ky = heading(right, area.y + 64, "ui.settings.keys");
  ky = note(right, ky - 4, t("ui.settings.keys.readonly"), rightW, 1);
  const rule = s.add.graphics();
  rule.lineStyle(stroke.small, color.ink, 0.3);
  rule.lineBetween(right - 30, area.y + 64, right - 30, area.y + area.h - 30);
  layer.add(rule);
  const chipW = compact ? 200 : 170;
  const rowH = Math.max(52, fontPx(s, 18, NUMBER_CSS_MIN) + 24);
  KEY_BINDINGS.forEach((b, i) => {
    const ry = ky + 8 + i * rowH;
    const chip = s.add.graphics();
    chip.fillStyle(color.ink, 1);
    chip.fillRoundedRect(right, ry, chipW, rowH - 12, 8);
    layer.add(chip);
    const key = s.add.text(right + chipW / 2, ry + (rowH - 12) / 2, keyLabel(b), textStyleFor(s, "display", 18, css.ngheHi, undefined, NUMBER_CSS_MIN)).setOrigin(0.5);
    layer.add(clampText(key, chipW - 12, 1));
    const action = s.add.text(right + chipW + 16, ry + (rowH - 12) / 2, t(b.action), textStyleFor(s, "body", 17, css.ink, "700")).setOrigin(0, 0.5);
    layer.add(clampText(action, rightW - chipW - 16, 1));
  });
}
