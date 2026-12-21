import { describe, expect, it } from "vitest";
import { content } from "../content";
import { CARD_GLYPHS } from "../ui/cardText";
import { glyphSvg, hasGlyph, hasIcon, iconSvg } from "./icons";
import { TOKENS } from "./tokens";

const EMOJI = /\p{Extended_Pictographic}/u;
const allowed = new Set(Object.values(TOKENS.css).map((c) => c.toLowerCase()));
const ids = [...Object.keys(content.skills), ...Object.keys(content.items)];
/**
 * Chapters 6 and 7's icons wait on the owner's art pass (chapter-6 design §7, chapter-7
 * design §7, backlog §Nợ kỹ thuật): until then they draw the fallback. Remove an id here when
 * its pictogram lands (the inverse test below fails until you do; backlog rows "Hình giữ chỗ
 * chương 6", "Hình giữ chỗ chương 7" and "PENDING_ART").
 */
const PENDING_ART = new Set([
  "nam_quoc_son_ha", "phuc_kich_chi_lang", "tien_phat_che_nhan", "chien_luy_nhu_nguyet", "giap_vay", "luong_thao",
  "danh_ho_vat_trau", "tu_chu", "trong_hoi_duong_lam", "luy_tre_lang", "dai_dao", "an_tiet_do",
]);

describe("iconSvg", () => {
  it("has 50 content ids to cover (chapters 1 to 7)", () => {
    expect(ids.length).toBe(50);
  });

  it.each(ids)("%s has a 128x128 icon with palette colours only", (id) => {
    const svg = iconSvg(id);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.trimEnd().endsWith("</svg>")).toBe(true);
    expect(svg).toMatch(/width="128"/);
    expect(svg).toMatch(/height="128"/);
    expect(svg).not.toMatch(/<text/);
    expect(EMOJI.test(svg)).toBe(false);
    expect(svg.length).toBeLessThan(20_000);
    for (const m of svg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      expect(allowed.has(m[0].toLowerCase())).toBe(true);
    }
  });

  it.each(ids.filter((id) => !PENDING_ART.has(id)))("%s has a dedicated pictogram (not the fallback)", (id) => {
    expect(hasIcon(id)).toBe(true);
    expect(iconSvg(id)).not.toBe(iconSvg("__unknown__"));
  });

  it("PENDING_ART lists only ids that still have no dedicated pictogram", () => {
    const landed = [...PENDING_ART].filter((id) => hasIcon(id));
    expect(landed, "these icons landed: remove them from PENDING_ART").toEqual([]);
  });

  it("clip ids are unique per icon", () => {
    const clips = ids.map((id) => /clipPath id="([^"]+)"/.exec(iconSvg(id))?.[1]);
    expect(new Set(clips).size).toBe(ids.length);
  });

  it("icons are distinct from each other", () => {
    expect(new Set(ids.map(iconSvg)).size).toBe(ids.length);
  });

  it.each(CARD_GLYPHS)("card glyph %s is dedicated, palette-only and distinct", (id) => {
    expect(hasGlyph(id)).toBe(true);
    const svg = glyphSvg(id);
    expect(svg).not.toMatch(/<text/);
    for (const m of svg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) expect(allowed.has(m[0].toLowerCase())).toBe(true);
    expect(CARD_GLYPHS.filter((g) => glyphSvg(g) === svg)).toEqual([id]);
  });

  it("falls back to a valid generic icon for unknown ids", () => {
    expect(iconSvg("nope").startsWith("<svg")).toBe(true);
  });
});
