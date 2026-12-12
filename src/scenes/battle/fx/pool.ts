/** Particle budget multiplier: 30% under prefers-reduced-motion (MASTER.md section 7). */
export const particleShare = (reduced: boolean): number => (reduced ? 0.3 : 1);

/**
 * A fixed set of reusable objects, all made up front: effects take one with `acquire`, and
 * `sweep` hands finished ones back. When every item is in use `acquire` returns null and the
 * caller simply draws less — the cap is how effects degrade under a crowd.
 */
export class Pool<T> {
  /** Items in use, in acquisition order. Compacted in place by `sweep`. */
  readonly live: T[] = [];
  private readonly free: T[] = [];

  constructor(
    readonly capacity: number,
    make: () => T,
  ) {
    for (let i = 0; i < capacity; i++) this.free.push(make());
  }

  acquire(): T | null {
    const item = this.free.pop();
    if (item === undefined) return null;
    this.live.push(item);
    return item;
  }

  /** Returns every live item for which `done` is true to the free list. */
  sweep(done: (item: T) => boolean): void {
    const live = this.live;
    let w = 0;
    for (let r = 0; r < live.length; r++) {
      const item = live[r]!;
      if (done(item)) this.free.push(item);
      else live[w++] = item;
    }
    live.length = w;
  }

  clear(): void {
    for (const item of this.live) this.free.push(item);
    this.live.length = 0;
  }
}

/** How many particles to spawn for a nominal `n`: 30% (at least one) under reduced motion. */
export function fxCount(n: number, reduced: boolean): number {
  if (n <= 0) return 0;
  return Math.max(1, Math.round(n * particleShare(reduced)));
}
