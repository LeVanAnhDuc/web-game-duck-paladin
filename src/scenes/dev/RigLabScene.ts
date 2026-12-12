import Phaser from "phaser";
import { queueUnitArt, trimmedFrame, unitTextureKey } from "../../art/loadArt";
import { RIG_MANIFEST } from "../../art/manifest";
import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import { GAME_W } from "../../platform/device";
import { skeletonFor } from "../battle/rig/config";
import { attackStyleFor, type Clip } from "../battle/rig/poses";
import { rigScale } from "../battle/rig/skeleton";
import { RigView, rigTexturesReady, type RigFrame } from "../battle/rig/RigView";

/** DEV only (`/?riglab`): every rig next to its full-body art, playing or frozen on one clip. */
export interface RigLabControl {
  /** clip to show; t in 0..1 freezes it there, null plays it on a loop. */
  set(opts: { clip?: Clip; t?: number | null; flip?: boolean }): void;
  ids: string[];
  views: () => RigView[];
}

declare global {
  interface Window {
    __rigLab?: RigLabControl;
  }
}

const PERIOD: Record<Clip, number> = { idle: 1200, walk: 900, attack: 900, hit: 400, die: 900 };
const CELL_W = 210;
const ROW_H = 230;
const HEIGHT = 150;

export class RigLabScene extends Phaser.Scene {
  private ids: string[] = [];
  private rigs: Array<{ view: RigView; frame: RigFrame }> = [];
  private clip: Clip = "walk";
  private frozen: number | null = null;

  constructor() {
    super("RigLab");
  }

  preload(): void {
    const q = new URLSearchParams(location.search);
    const want = q.get("ids")?.split(",").filter(Boolean);
    this.ids = (want ?? Object.keys(RIG_MANIFEST)).filter((id) => RIG_MANIFEST[id]);
    this.clip = (q.get("clip") as Clip | null) ?? "walk";
    const t = q.get("t");
    this.frozen = t === null ? null : Number(t);
    queueUnitArt(this, this.ids);
  }

  create(): void {
    this.cameras.main.setBackgroundColor(TOKENS.css.paper);
    const perRow = Math.max(1, Math.floor(GAME_W / CELL_W));
    this.ids.forEach((id, i) => {
      const x = (i % perRow) * CELL_W + CELL_W / 2;
      const y = Math.floor(i / perRow) * ROW_H + ROW_H - 30;
      this.add.rectangle(x, y, CELL_W - 10, 2, TOKENS.color.ink, 0.4);
      const key = unitTextureKey(id);
      const full = this.add.image(x - 45, y, key, trimmedFrame(this, key)).setOrigin(0.5, 1);
      const beast = RIG_MANIFEST[id]!.template !== "humanoid";
      full.setScale(beast ? (HEIGHT * 1.1) / full.width : HEIGHT / full.height);
      full.setAlpha(0.35);
      const skel = skeletonFor(id);
      if (!skel || !rigTexturesReady(this, id, RIG_MANIFEST[id]!)) return;
      const def = content.units[id];
      const style = attackStyleFor(id, def?.unitClass ?? "infantry", def?.ability?.kind, skel.template);
      const fit = beast ? { by: "width" as const, px: full.displayWidth } : { by: "height" as const, px: full.displayHeight };
      const view = new RigView(this, id, skel, rigScale(skel, fit, full.width, full.height), style);
      view.container.setPosition(x + 30, y);
      this.add.text(x - CELL_W / 2 + 8, y + 4, `${id} · ${style}`, { fontSize: "13px", color: TOKENS.css.ink });
      this.rigs.push({
        view,
        frame: { walkPhase: 0, walk: 0, breath: 0, attack: null, hit: null, die: null, wheelAngle: 0 },
      });
    });
    window.__rigLab = {
      ids: this.ids,
      views: () => this.rigs.map((r) => r.view),
      set: (o) => {
        if (o.clip) this.clip = o.clip;
        if (o.t !== undefined) this.frozen = o.t;
        if (o.flip !== undefined) for (const r of this.rigs) r.view.container.scaleX = Math.abs(r.view.container.scaleX) * (o.flip ? -1 : 1);
      },
    };
  }

  update(time: number): void {
    const t = this.frozen ?? (time / PERIOD[this.clip]) % 1;
    for (const { view, frame: f } of this.rigs) {
      f.walk = this.clip === "walk" ? 1 : 0;
      f.walkPhase = t;
      f.breath = this.clip === "idle" ? t : 0;
      f.attack = this.clip === "attack" ? t : null;
      f.hit = this.clip === "hit" ? t : null;
      f.die = this.clip === "die" ? t : null;
      f.wheelAngle = this.clip === "walk" ? t * Math.PI * 2 : 0;
      view.render(f);
    }
  }
}
