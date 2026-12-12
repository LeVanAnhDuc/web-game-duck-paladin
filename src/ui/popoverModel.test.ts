import { describe, expect, it } from "vitest";
import { LONG_PRESS_MS, overlaps, placePopover, pressOutcome, releaseAction } from "./popoverModel";

const screen = { w: 1280, h: 720 };

describe("placePopover", () => {
  it("prefers above the anchor, centred on it", () => {
    const a = { x: 600, y: 400, w: 80, h: 80 };
    const p = placePopover(a, { w: 200, h: 120 }, screen);
    expect(p).toEqual({ x: 540, y: 400 - 8 - 120, side: "above" });
  });

  it("goes below when there is no room above", () => {
    const a = { x: 600, y: 40, w: 80, h: 80 };
    const p = placePopover(a, { w: 200, h: 120 }, screen);
    expect(p.side).toBe("below");
    expect(p.y).toBe(40 + 80 + 8);
  });

  it("slides sideways to stay on screen but never covers the anchor", () => {
    const a = { x: 1240, y: 400, w: 40, h: 40 };
    const size = { w: 300, h: 120 };
    const p = placePopover(a, size, screen);
    expect(p.x + size.w).toBeLessThanOrEqual(screen.w - 8);
    expect(overlaps({ ...p, ...size }, a)).toBe(false);
  });

  it("falls back to the side of a tall anchor, clamped vertically", () => {
    const a = { x: 100, y: 20, w: 100, h: 680 };
    const size = { w: 260, h: 200 };
    const p = placePopover(a, size, screen);
    expect(p.side).toBe("right");
    expect(p.x).toBe(208);
    expect(p.y).toBeGreaterThanOrEqual(8);
    expect(p.y + size.h).toBeLessThanOrEqual(712);
    expect(overlaps({ ...p, ...size }, a)).toBe(false);
  });

  it("uses the left side when the right is too narrow", () => {
    const a = { x: 1100, y: 20, w: 100, h: 680 };
    const p = placePopover(a, { w: 260, h: 200 }, screen);
    expect(p.side).toBe("left");
    expect(p.x).toBe(1100 - 8 - 260);
  });
});

describe("releaseAction", () => {
  it("HUD: a release casts unless the popover opened, however long or wobbly the press", () => {
    expect(releaseAction("actUnlessOpened", { opened: false, heldMs: 80, movedPx: 0 }, 12)).toBe("tap");
    expect(releaseAction("actUnlessOpened", { opened: false, heldMs: 900, movedPx: 30 }, 12)).toBe("tap");
    expect(releaseAction("actUnlessOpened", { opened: true, heldMs: 500, movedPx: 0 }, 12)).toBe("none");
  });
  it("Hub cells: tap, show info for a late timer, nothing after a drag or once open", () => {
    expect(releaseAction("tapOrInfo", { opened: false, heldMs: 80, movedPx: 2 }, 12)).toBe("tap");
    expect(releaseAction("tapOrInfo", { opened: false, heldMs: 500, movedPx: 2 }, 12)).toBe("open");
    expect(releaseAction("tapOrInfo", { opened: false, heldMs: 80, movedPx: 30 }, 12)).toBe("none");
    expect(releaseAction("tapOrInfo", { opened: true, heldMs: 500, movedPx: 0 }, 12)).toBe("none");
  });
});

describe("pressOutcome", () => {
  it("a short still press is a tap", () => {
    expect(pressOutcome(120, 2, 12)).toBe("tap");
  });
  it("a press held past the long-press time is info, not a tap", () => {
    expect(pressOutcome(LONG_PRESS_MS, 3, 12)).toBe("info");
  });
  it("a press that moved past the threshold is neither", () => {
    expect(pressOutcome(100, 20, 12)).toBe("cancel");
    expect(pressOutcome(900, 20, 12)).toBe("cancel");
  });
});
