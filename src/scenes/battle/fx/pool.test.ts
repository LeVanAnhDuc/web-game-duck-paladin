import { describe, expect, it } from "vitest";
import { Pool, fxCount } from "./pool";

describe("Pool", () => {
  it("hands out preallocated items up to its capacity, then null", () => {
    let made = 0;
    const pool = new Pool(3, () => ({ n: made++ }));
    expect(made).toBe(3);
    const a = pool.acquire();
    const b = pool.acquire();
    const c = pool.acquire();
    expect(a && b && c).toBeTruthy();
    expect(pool.acquire()).toBeNull();
    expect(pool.live.length).toBe(3);
    expect(made).toBe(3);
  });

  it("sweep returns finished items for reuse and keeps the rest in place", () => {
    const pool = new Pool(4, () => ({ done: false }));
    const items = [pool.acquire()!, pool.acquire()!, pool.acquire()!];
    items[1]!.done = true;
    pool.sweep((t) => t.done);
    expect(pool.live).toEqual([items[0], items[2]]);
    const again = pool.acquire();
    expect(again).toBe(items[1]);
  });

  it("does not allocate a new live array on sweep", () => {
    const pool = new Pool(2, () => ({ done: true }));
    const live = pool.live;
    pool.acquire();
    pool.sweep((t) => t.done);
    expect(pool.live).toBe(live);
    expect(pool.live.length).toBe(0);
  });

  it("clear frees everything", () => {
    const pool = new Pool(2, () => ({}));
    pool.acquire();
    pool.acquire();
    pool.clear();
    expect(pool.live.length).toBe(0);
    expect(pool.acquire()).not.toBeNull();
    expect(pool.acquire()).not.toBeNull();
  });
});

describe("fxCount", () => {
  it("is the full count normally and 30% (at least 1) under reduced motion", () => {
    expect(fxCount(10, false)).toBe(10);
    expect(fxCount(10, true)).toBe(3);
    expect(fxCount(2, true)).toBe(1);
    expect(fxCount(0, true)).toBe(0);
  });
});
