/**
 * Art that belongs to a plate Graphics (FR-55, ADR-0014). The plate helpers (paperPlate,
 * cellPlate, tierPlate, Bar) draw into a Graphics the caller adds to its layer afterwards, so
 * their painted images cannot be added next to it at draw time. A `PlateArt` handle holds those
 * images and, once per frame before render (src/ui/uiArt.ts), keeps them right below the
 * Graphics in whatever container it is in, mirrors its visibility and alpha changes, and drops
 * them when it is destroyed or cleared for a redraw. No Graphics method is patched.
 *
 * Phaser-free (duck-typed), so the sync is unit-tested.
 */

export interface ContainerLike {
  getIndex(child: unknown): number;
  addAt(child: unknown, index: number): unknown;
}

export interface ArtObjectLike {
  visible: boolean;
  alpha: number;
  parentContainer: ContainerLike | null;
  setVisible(v: boolean): unknown;
  setAlpha(a: number): unknown;
  destroy(): void;
}

export interface PlateHostLike {
  active: boolean;
  visible: boolean;
  alpha: number;
  /** Graphics replaces this array on `clear()`: a new array means the plate was redrawn. */
  commandBuffer: unknown[];
  parentContainer: ContainerLike | null;
}

export class PlateArt {
  private readonly buffer: unknown[];
  private lastVisible: boolean;
  private lastAlpha: number;
  private dead = false;

  constructor(
    readonly host: PlateHostLike,
    readonly objects: ArtObjectLike[],
  ) {
    this.buffer = host.commandBuffer;
    this.lastVisible = host.visible;
    this.lastAlpha = host.alpha;
  }

  get alive(): boolean {
    return !this.dead;
  }

  /**
   * One step: place, mirror, or drop. `placeTop` puts an image below the host when the host
   * is on the scene's display list rather than in a container. Returns false once the art is
   * gone, so the caller can forget the handle.
   */
  sync(placeTop: (o: ArtObjectLike, host: PlateHostLike) => void): boolean {
    if (this.dead) return false;
    const h = this.host;
    if (!h.active || h.commandBuffer !== this.buffer) {
      this.destroy();
      return false;
    }
    const parent = h.parentContainer;
    const showChanged = h.visible !== this.lastVisible;
    const alphaChanged = h.alpha !== this.lastAlpha;
    for (const o of this.objects) {
      if (parent) {
        // inserted at the host's index: below it, and above art placed for it earlier
        if (o.parentContainer !== parent) parent.addAt(o, parent.getIndex(h));
      } else {
        placeTop(o, h);
      }
      if (showChanged) o.setVisible(h.visible);
      if (alphaChanged) o.setAlpha(h.alpha);
    }
    this.lastVisible = h.visible;
    this.lastAlpha = h.alpha;
    return true;
  }

  /** Destroys the images; safe to call more than once and after the host is gone. */
  destroy(): void {
    if (this.dead) return;
    this.dead = true;
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
  }
}
