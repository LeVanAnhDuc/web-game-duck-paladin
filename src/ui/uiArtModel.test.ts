import { describe, expect, it } from "vitest";
import { UI_ART } from "../art/manifest";
import { TOKENS } from "../art/tokens";
import { contrastRatio } from "./tiers";
import { PANEL_ART_MIN, barFill, buttonLook, panelUsesArt, partScale, sliceFit, slotLook } from "./uiArtModel";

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
    expect(buttonLook({ selected: true })).toMatchObject({ part: "button", pressedPart: "buttonPressed", text: css.paper, alpha: 1 });
    expect(buttonLook({})).toMatchObject({ part: "buttonDisabled", tint: color.da, text: css.ink, alpha: 1 });
    expect(buttonLook({ selected: true, enabled: false })).toMatchObject({ part: "buttonDisabled", alpha: 0.6 });
    expect(buttonLook({ kind: "tab", selected: true })).toMatchObject({ part: "tabActive", text: css.paper });
    expect(buttonLook({ kind: "tab" })).toMatchObject({ part: "tabInactive", text: css.ink });
  });

  it("darkens a secondary button while pressed, so the press shows", () => {
    const l = buttonLook({});
    expect(l.pressedTint).not.toBe(l.tint);
  });

  it("keeps labels legible: ink ≥ 4.5:1 on the light plates, paper ≥ 3:1 (large Baloo) on vermilion", () => {
    // the plain plate's paper-grey body (~#D5CCB9) warmed by the da tint
    const plate = 0xd5ccb9;
    const tinted = (((((plate >> 16) & 0xff) * ((color.da >> 16) & 0xff)) / 255) << 16) | (((((plate >> 8) & 0xff) * ((color.da >> 8) & 0xff)) / 255) << 8) | (((plate & 0xff) * (color.da & 0xff)) / 255);
    expect(contrastRatio(hex(buttonLook({}).text), tinted)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(hex(buttonLook({ kind: "tab" }).text), color.paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(hex(buttonLook({ selected: true }).text), color.son)).toBeGreaterThanOrEqual(3);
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
