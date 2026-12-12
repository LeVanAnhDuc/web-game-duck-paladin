import { describe, expect, it } from "vitest";
import { clipRect, SCROLL_REGION_Y, throughCamera } from "./screenSpace";

/** A list camera: viewport (40, 200, 400 × 300) scrolled 120 px into the list band. */
const listCam = { x: 40, y: 200, width: 400, height: 300, zoom: 1, worldView: { x: 40, y: SCROLL_REGION_Y + 120 } };

describe("throughCamera", () => {
  it("maps a row inside the viewport to its screen place", () => {
    expect(throughCamera(listCam, { x: 60, y: SCROLL_REGION_Y + 200, w: 90, h: 90 })).toEqual({ x: 60, y: 280, w: 90, h: 90 });
  });

  it("maps a row half above the viewport too (its centre is outside), instead of giving up", () => {
    const r = throughCamera(listCam, { x: 60, y: SCROLL_REGION_Y + 70, w: 90, h: 90 });
    expect(r).toEqual({ x: 60, y: 150, w: 90, h: 90 });
    // a popover anchor clipped to the viewport: only the visible part, on screen
    expect(clipRect(r, { x: listCam.x, y: listCam.y, w: listCam.width, h: listCam.height })).toEqual({ x: 60, y: 200, w: 90, h: 40 });
  });
});

describe("clipRect", () => {
  it("is null when the rects do not meet", () => {
    expect(clipRect({ x: 0, y: 0, w: 10, h: 10 }, { x: 20, y: 0, w: 10, h: 10 })).toBeNull();
  });
});
