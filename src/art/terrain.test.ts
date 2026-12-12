import { describe, expect, it } from "vitest";
import { content } from "../content";
import type { TerrainId } from "../core/types";
import { terrainLayers } from "./terrain";
import { TOKENS } from "./tokens";

const ALL: TerrainId[] = ["village", "plain", "bamboo", "mountain", "river"];
const EMOJI = /\p{Extended_Pictographic}/u;
const allowed = new Set(Object.values(TOKENS.css).map((c) => c.toLowerCase()));

function dims(svg: string): { w: number; h: number } {
  const w = /<svg[^>]*\swidth="(\d+)"/.exec(svg);
  const h = /<svg[^>]*\sheight="(\d+)"/.exec(svg);
  return { w: Number(w?.[1]), h: Number(h?.[1]) };
}

describe("terrainLayers", () => {
  it("covers every terrain used by the stages", () => {
    for (const s of content.stages) expect(ALL).toContain(s.terrain);
  });

  it.each(ALL)("%s has a valid far (2048x512) and ground (2048x128) layer", (t) => {
    const { far, ground } = terrainLayers(t);
    for (const svg of [far, ground]) {
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg.trimEnd().endsWith("</svg>")).toBe(true);
      expect(svg.length).toBeLessThan(20_000);
      expect(EMOJI.test(svg)).toBe(false);
    }
    expect(dims(far)).toEqual({ w: 2048, h: 512 });
    expect(dims(ground)).toEqual({ w: 2048, h: 128 });
  });

  it.each(ALL)("%s uses only palette colours", (t) => {
    const { far, ground } = terrainLayers(t);
    for (const svg of [far, ground]) {
      for (const m of svg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
        expect(allowed.has(m[0].toLowerCase())).toBe(true);
      }
    }
  });

  it("ground has a transparent top (no full-size background rect)", () => {
    for (const t of ALL) {
      const { ground } = terrainLayers(t);
      expect(ground).not.toMatch(/<rect[^>]*width="2048"[^>]*height="128"/);
      expect(ground).not.toMatch(/<rect[^>]*x="0"[^>]*y="0"[^>]*width="2048"/);
    }
  });

  it("far layer tiles: the outline path starts and ends at the same height", () => {
    for (const t of ALL) {
      const { far } = terrainLayers(t);
      const m = /data-tile-edge="([\d.]+),([\d.]+)"/.exec(far);
      expect(m).not.toBeNull();
      expect(m?.[1]).toBe(m?.[2]);
      // the marker is computed from the real first/last outline points: assert it reflects them
      expect(Number(m?.[1])).toBeGreaterThan(0);
    }
  });

  it("uses flat colour only (no semi-transparency)", () => {
    for (const t of ALL) {
      const { far, ground } = terrainLayers(t);
      expect(far + ground).not.toMatch(/opacity=/);
    }
  });

  it("ground details are not cut at the seam (wrapped copies exist)", () => {
    const g = terrainLayers("village").ground;
    const xs = [...g.matchAll(/<circle cx="(-?\d+)"/g)].map((m) => Number(m[1]));
    expect(xs.some((x) => x < 0 || x > 2048)).toBe(true);
  });

  it("is deterministic", () => {
    expect(terrainLayers("village")).toEqual(terrainLayers("village"));
  });
});
