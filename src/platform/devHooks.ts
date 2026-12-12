import Phaser from "phaser";
import { GAME_W } from "./device";

export interface DevZone {
  /** Every text drawn inside the zone, top to bottom. */
  texts: string[];
  /** Zone centre and size in page (CSS) pixels, ready for `page.mouse.click`. */
  x: number;
  y: number;
  w: number;
  h: number;
}

declare global {
  interface Window {
    /** DEV only: the tappable zones of the active scenes, for the e2e smoke test. */
    __duckUi?: { zones: () => DevZone[]; texts: () => string[] };
  }
}

function flatten(list: Phaser.GameObjects.GameObject[], out: Phaser.GameObjects.GameObject[]): void {
  for (const o of list) {
    if (!(o as { visible?: boolean }).visible) continue;
    out.push(o);
    if (o instanceof Phaser.GameObjects.Container) flatten(o.list, out);
  }
}

/** Canvas-drawn UI has no DOM: this lists the interactive zones with the texts inside them. */
export function installDevHooks(game: Phaser.Game): void {
  window.__duckUi = {
    texts: () => {
      const out: string[] = [];
      for (const scene of game.scene.getScenes(true)) {
        const all: Phaser.GameObjects.GameObject[] = [];
        flatten(scene.children.list, all);
        for (const o of all) if (o instanceof Phaser.GameObjects.Text) out.push(o.text);
      }
      return out;
    },
    zones: () => {
      const rect = game.canvas.getBoundingClientRect();
      const k = rect.width / GAME_W;
      const result: DevZone[] = [];
      for (const scene of game.scene.getScenes(true)) {
        const all: Phaser.GameObjects.GameObject[] = [];
        flatten(scene.children.list, all);
        const texts = all.filter((o): o is Phaser.GameObjects.Text => o instanceof Phaser.GameObjects.Text);
        for (const o of all) {
          if (!(o instanceof Phaser.GameObjects.Zone) || !o.input?.enabled) continue;
          const b = o.getBounds();
          const inside = texts
            .filter((tx) => {
              const tb = tx.getBounds();
              const cx = tb.centerX;
              const cy = tb.centerY;
              return cx >= b.x && cx <= b.right && cy >= b.y && cy <= b.bottom;
            })
            .sort((a, c) => a.getBounds().centerY - c.getBounds().centerY)
            .map((tx) => tx.text);
          result.push({ texts: inside, x: rect.left + b.centerX * k, y: rect.top + b.centerY * k, w: b.width * k, h: b.height * k });
        }
      }
      return result;
    },
  };
}
