import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { UI_ART } from "../art/manifest";
import { TOKENS } from "../art/tokens";
import type { UiPartName } from "../art/uiKit";
import { contrastRatio } from "./tiers";
import {
  DISABLED_ALPHA,
  LABEL_FIT_FLOOR_K,
  PANEL_ART_MIN,
  RED_PRESSED_TINT,
  RED_TINT,
  barFill,
  buttonLook,
  fitLabel,
  panelUsesArt,
  partScale,
  sliceFit,
  slotLook,
} from "./uiArtModel";

const { color, css } = TOKENS;
const hex = (s: string): number => parseInt(s.slice(1), 16);
const part = { w: 200, h: 80, insets: { l: 50, r: 50, t: 40, b: 39 } };

describe("sliceFit", () => {
  it("keeps the wanted scale when the box has room", () => {
    const f = sliceFit(part, 300, 60, 0.75);
    expect(f.k).toBe(0.75);
    expect(f.sw).toBe(400);
    expect(f.sh).toBe(80);
  });

  it("shrinks the scale so the two corners never overlap in a small box", () => {
    for (const [w, h] of [[44, 44], [60, 56], [120, 30], [500, 20]] as const) {
      const f = sliceFit(part, w, h, 1);
      expect(f.sw).toBeGreaterThanOrEqual(part.insets.l + part.insets.r + 1 - 1e-9);
      expect(f.sh).toBeGreaterThanOrEqual(part.insets.t + part.insets.b + 1 - 1e-9);
      expect(f.sw * f.k).toBeCloseTo(w);
      expect(f.sh * f.k).toBeCloseTo(h);
    }
  });

  it("takes a button's scale from its height: no vertical stretch", () => {
    expect(partScale("button", part, 300, 56)).toBeCloseTo(56 / 80);
  });
});

describe("buttonLook", () => {
  it("maps primary, secondary, disabled and the tab pair to kit images", () => {
    expect(buttonLook({ selected: true })).toMatchObject({ part: "button", pressedPart: "buttonPressed", tint: RED_TINT, text: css.paper, alpha: 1 });
    expect(buttonLook({})).toMatchObject({ part: "buttonSecondary", text: css.ink, alpha: 1 });
    expect(buttonLook({ selected: true, enabled: false })).toMatchObject({ part: "buttonDisabled", alpha: DISABLED_ALPHA });
    expect(buttonLook({ kind: "tab", selected: true })).toMatchObject({ part: "tabActive", tint: RED_TINT, pressedTint: RED_PRESSED_TINT, text: css.paper });
    expect(buttonLook({ kind: "tab" })).toMatchObject({ part: "tabInactive", text: css.ink });
  });

  it("never shows a secondary button on the disabled plate, and veils disabled ones", () => {
    expect(buttonLook({}).part).not.toBe(buttonLook({ enabled: false }).part);
    expect(DISABLED_ALPHA).toBeLessThanOrEqual(0.5);
  });

  it("darkens a held plate, red ones staying red (never a cream multiply)", () => {
    const sec = buttonLook({});
    expect(sec.pressedTint).not.toBe(sec.tint);
    const tab = buttonLook({ kind: "tab", selected: true });
    for (const shift of [16, 8, 0]) expect((tab.pressedTint >> shift) & 0xff).toBeLessThan((tab.tint >> shift) & 0xff);
    // a grey tint: red stays red, only darker
    expect(tab.pressedTint >> 16).toBe(tab.pressedTint & 0xff);
  });
});

describe("label contrast on the real atlas pixels", () => {
  const atlasFile = fileURLToPath(new URL("../../public/art/ui/ui.png", import.meta.url));
  const png = UI_ART && existsSync(atlasFile) ? PNG.sync.read(readFileSync(atlasFile)) : null;

  /** Median colour of a part's inner box (its body, past the rim and the ornaments' share). */
  const body = (name: UiPartName): number => {
    const p = UI_ART!.parts[name]!;
    const ch: number[][] = [[], [], []];
    const y0 = p.y + p.inner.t;
    const y1 = p.y + p.h - p.inner.b;
    for (let y = y0; y < y1; y++)
      for (let x = p.x + p.inner.l; x < p.x + p.w - p.inner.r; x++) {
        const i = (y * png!.width + x) * 4;
        if (png!.data[i + 3]! < 250) continue;
        for (let c = 0; c < 3; c++) ch[c]!.push(png!.data[i + c]!);
      }
    const med = (a: number[]): number => a.sort((p, q) => p - q)[Math.floor(a.length / 2)] ?? 0;
    return (med(ch[0]!) << 16) | (med(ch[1]!) << 8) | med(ch[2]!);
  };
  const tinted = (rgb: number, tint: number): number =>
    [16, 8, 0].reduce((acc, s) => acc | (Math.round((((rgb >> s) & 0xff) * ((tint >> s) & 0xff)) / 255) << s), 0);

  it("keeps every enabled button and tab label at ≥ 4.5:1 on its plate, at rest and held", () => {
    if (!png) return;
    const states = [{ selected: true }, {}, { kind: "tab" as const, selected: true }, { kind: "tab" as const }];
    for (const st of states) {
      const l = buttonLook(st);
      for (const [part, tint] of [[l.part, l.tint], [l.pressedPart, l.pressedTint]] as const) {
        const ratio = contrastRatio(hex(l.text), tinted(body(part), tint));
        expect(ratio, `${part} ${JSON.stringify(st)}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("keeps ink numerals on the gold badge at ≥ 7:1 (the 10 px number floor)", () => {
    if (!png) return;
    expect(contrastRatio(color.ink, body("badge"))).toBeGreaterThanOrEqual(7);
  });
});

describe("fitLabel", () => {
  const base = { w: 144, ends: 122, k0: 0.7, fontSize: 24, floor: 12 };

  it("leaves a label that fits between the ends alone", () => {
    expect(fitLabel({ ...base, labelW: 40 })).toEqual({ k: 0.7, fontSize: 24, w: 144 });
  });

  it("shrinks the ornamented ends first, keeping the font", () => {
    const r = fitLabel({ ...base, labelW: 80 });
    expect(r.fontSize).toBe(24);
    expect(r.k).toBeLessThan(0.7);
    expect(80).toBeLessThanOrEqual(base.w - base.ends * r.k - 12 + 1e-9);
  });

  it("then shrinks the font, never below the floor, and the ends as far as needed", () => {
    const r = fitLabel({ ...base, labelW: 130 });
    expect(r.fontSize).toBeGreaterThanOrEqual(12);
    expect(r.fontSize).toBeLessThan(24);
    const w = (130 * r.fontSize) / 24;
    expect(w).toBeLessThanOrEqual(base.w - base.ends * r.k - 12 + 1e-9);
    const floorOnly = fitLabel({ ...base, labelW: 400 });
    expect(floorOnly.fontSize).toBe(12);
  });

  it("widens the plate rather than lose its rim, when even the floor font does not fit", () => {
    const r = fitLabel({ ...base, labelW: 400 });
    expect(r.k).toBeGreaterThanOrEqual(LABEL_FIT_FLOOR_K);
    expect(r.w).toBeGreaterThan(base.w);
    // 400 px at 24 px is 200 px at the 12 px floor, and it fits between the ends
    expect(200).toBeLessThanOrEqual(r.w - base.ends * r.k - 12 + 1e-9);
  });
});

describe("slotLook", () => {
  it("shows the gold-cornered slot for the son selection, which wins over a tier glow", () => {
    expect(slotLook(color.son, color.nghe)).toEqual({ part: "slotSelected", ring: color.son });
  });
  it("rings the plain slot with another ring colour or a tier glow", () => {
    expect(slotLook(color.cham, null)).toEqual({ part: "slot", ring: color.cham });
    expect(slotLook(null, color.ngheHi)).toEqual({ part: "slot", ring: color.ngheHi });
    expect(slotLook(null, null)).toEqual({ part: "slot", ring: null });
  });
});

describe("barFill", () => {
  it("is the share of the inner width, squeezed below the caps' width, nothing at zero", () => {
    expect(barFill(0.5, 200, 20)).toEqual({ w: 100, scaleX: 1 });
    expect(barFill(0.05, 200, 20)).toEqual({ w: 20, scaleX: 0.5 });
    expect(barFill(0, 200, 20)).toEqual({ w: 0, scaleX: 0 });
    expect(barFill(2, 200, 20)).toEqual({ w: 200, scaleX: 1 });
  });
});

describe("panelUsesArt", () => {
  it("frames big plates only: HUD chips stay code-drawn", () => {
    expect(panelUsesArt(1240, 600)).toBe(true);
    expect(panelUsesArt(600, PANEL_ART_MIN - 1)).toBe(false);
  });
});

describe("UI_ART", () => {
  it("when imported, holds every part inside its atlas with insets that leave a middle", () => {
    if (!UI_ART) return;
    expect(UI_ART.atlas).toBe("art/ui/ui.png");
    for (const [name, p] of Object.entries(UI_ART.parts)) {
      expect(p.x + p.w, name).toBeLessThanOrEqual(UI_ART.size.w);
      expect(p.y + p.h, name).toBeLessThanOrEqual(UI_ART.size.h);
      expect(p.insets.l + p.insets.r, name).toBeLessThan(p.w);
      expect(p.insets.t + p.insets.b, name).toBeLessThan(p.h);
      expect(p.inner.l + p.inner.r, name).toBeLessThan(p.w);
    }
    for (const name of ["panel", "button", "buttonPressed", "buttonDisabled", "tabActive", "tabInactive", "slot", "slotSelected"] as const) {
      expect(UI_ART.parts[name], name).toBeDefined();
    }
  });
});
