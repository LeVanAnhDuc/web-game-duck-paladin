import { describe, expect, it } from "vitest";
import { PlateArt, type ArtObjectLike, type ContainerLike, type PlateHostLike } from "./plateArt";

class FakeContainer implements ContainerLike {
  list: unknown[] = [];
  getIndex(c: unknown): number {
    return this.list.indexOf(c);
  }
  addAt(c: unknown, i: number): unknown {
    const o = c as ArtObjectLike;
    o.parentContainer = this;
    this.list.splice(i, 0, c);
    return this;
  }
}

const art = (): ArtObjectLike & { destroyed: number } => {
  const o = {
    visible: true,
    alpha: 1,
    parentContainer: null as ContainerLike | null,
    destroyed: 0,
    setVisible(v: boolean) {
      o.visible = v;
      return o;
    },
    setAlpha(a: number) {
      o.alpha = a;
      return o;
    },
    destroy() {
      o.destroyed++;
    },
  };
  return o;
};

const host = (): PlateHostLike => ({ active: true, visible: true, alpha: 1, commandBuffer: [], parentContainer: null });

describe("PlateArt", () => {
  it("places its images below the host once the host is in a container, in order", () => {
    const g = host();
    const a = art();
    const b = art();
    const p = new PlateArt(g, [a, b]);
    const top: unknown[] = [];
    expect(p.sync((o) => top.push(o))).toBe(true);
    expect(top).toEqual([a, b]); // on the display list until the caller adds the host
    const c = new FakeContainer();
    c.list.push("before", g);
    g.parentContainer = c;
    p.sync(() => {});
    expect(c.list).toEqual(["before", a, b, g]);
    p.sync(() => {}); // already placed: no duplicates
    expect(c.list).toHaveLength(4);
  });

  it("mirrors the host's visibility and alpha changes only", () => {
    const g = host();
    const a = art();
    const p = new PlateArt(g, [a]);
    a.setVisible(false); // the widget's own choice (an empty bar fill) is kept
    p.sync(() => {});
    expect(a.visible).toBe(false);
    g.visible = false;
    g.alpha = 0.4;
    p.sync(() => {});
    expect(a.visible).toBe(false);
    expect(a.alpha).toBe(0.4);
    g.visible = true;
    p.sync(() => {});
    expect(a.visible).toBe(true);
  });

  it("drops its images when the host is cleared for a redraw", () => {
    const g = host();
    const a = art();
    const p = new PlateArt(g, [a]);
    g.commandBuffer = []; // Graphics.clear() swaps in a new buffer
    expect(p.sync(() => {})).toBe(false);
    expect(a.destroyed).toBe(1);
    expect(p.alive).toBe(false);
  });

  it("drops its images when the host is destroyed, and destroying twice is safe", () => {
    const g = host();
    const a = art();
    const p = new PlateArt(g, [a]);
    g.active = false;
    expect(p.sync(() => {})).toBe(false);
    p.destroy();
    expect(a.destroyed).toBe(1);
    expect(p.sync(() => {})).toBe(false);
  });
});
