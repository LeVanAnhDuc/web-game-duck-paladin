import { describe, expect, it } from "vitest";
import { content } from "../content";
import { ART_MANIFEST, artFacing } from "./manifest";
import { artRequestFor } from "./loadArt";

const contentIds = new Set([
  ...Object.keys(content.units),
  ...Object.keys(content.heroes),
]);

describe("ART_MANIFEST", () => {
  it("only contains ids that exist in content", () => {
    for (const id of Object.keys(ART_MANIFEST)) {
      expect(contentIds.has(id), id).toBe(true);
    }
  });

  it("points at files under art/ with a known extension", () => {
    for (const [id, e] of Object.entries(ART_MANIFEST)) {
      expect(e.file, id).toMatch(/^art\/(heroes|units|enemies)\/[a-z_]+\.(svg|png)$/);
    }
  });

  it("faces enemies left and everything else right", () => {
    for (const id of Object.keys(ART_MANIFEST)) {
      const unit = content.units[id];
      expect(artFacing(id), id).toBe(unit?.side === "enemy" ? "left" : "right");
    }
  });

  it("defaults facing to the side of the unit when there is no file", () => {
    expect(artFacing("an_cung")).toBe("left");
    expect(artFacing("danbinh")).toBe("right");
  });

  it("can load every content id: from the manifest or from a code placeholder", () => {
    for (const id of contentIds) {
      const req = artRequestFor(id);
      if (ART_MANIFEST[id]) {
        expect(req.kind, id).toBe("file");
      } else {
        expect(req.kind, id).toBe("placeholder");
        if (req.kind === "placeholder") expect(req.url.startsWith("data:image/svg+xml")).toBe(true);
      }
    }
  });

  it("does not throw for an unknown id", () => {
    expect(artRequestFor("nope").kind).toBe("placeholder");
  });
});
