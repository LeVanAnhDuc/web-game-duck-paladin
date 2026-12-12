import Phaser from "phaser";
import { queueUnitArt, trimmedFrame, unitTextureKey } from "../../art/loadArt";
import { RIG_MANIFEST } from "../../art/manifest";
import { TOKENS } from "../../art/tokens";
import { content } from "../../content";
import { GAME_W } from "../../platform/device";
import { skeletonFor } from "../battle/rig/config";
import { attackStyleFor, attackWeight, type Clip } from "../battle/rig/poses";
import { rigScale } from "../battle/rig/skeleton";
import { RigView, rigTexturesReady, type RigFrame } from "../battle/rig/RigView";

/** DEV only (`/?riglab`): every rig (right) beside its full-body art (left) at the same size, playing or frozen on one clip. */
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
const CELL_W = 256;
const ROW_H = 175;
const HEIGHT = 120;

export class RigLabScene extends Phaser.Scene {
  private ids: string[] = [];
  private rigs: Array<{ view: RigView; frame: RigFrame }> = [];
  private clip: Clip = "walk";
  private frozen: number | null = null;
  private zoom = 1;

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
    // ?zoom=2: bigger cells for a close look (screenshots of one or two ids)
    this.zoom = Math.max(0.5, Number(q.get("zoom") ?? 1) || 1);
    queueUnitArt(this, this.ids);
  }

  create(): void {
    this.cameras.main.setBackgroundColor(TOKENS.css.paper);
    const z = this.zoom;
    const cellW = CELL_W * z;
    const rowH = ROW_H * z;
    const perRow = Math.max(1, Math.floor(GAME_W / cellW));
    this.ids.forEach((id, i) => {
      const x = (i % perRow) * cellW + cellW / 2;
      const y = Math.floor(i / perRow) * rowH + rowH - 30;
      this.add.rectangle(x, y, cellW - 10, 2, TOKENS.color.ink, 0.4);
      const key = unitTextureKey(id);
      const full = this.add.image(x - cellW / 4 + 4, y, key, trimmedFrame(this, key)).setOrigin(0.5, 1);
      // sized as in battle: mounts by width, soldiers and heroes (riders too) by height
      const beast = RIG_MANIFEST[id]!.template !== "humanoid" && !content.heroes[id];
      full.setScale(beast ? (HEIGHT * z * 1.1) / full.width : (HEIGHT * z) / full.height);
      const skel = skeletonFor(id);
      if (!skel || !rigTexturesReady(this, id)) return;
      const def = content.units[id];
      const style = attackStyleFor(id, def?.unitClass ?? "infantry", def?.ability?.kind, skel.template);
      const fit = beast ? { by: "width" as const, px: full.displayWidth } : { by: "height" as const, px: full.displayHeight };
      const view = new RigView(this, id, skel, rigScale(skel, fit, full.width, full.height), style);
      view.container.setPosition(x + cellW / 4 - 4, y);
      this.add.text(x - cellW / 2 + 8, y + 4, `${id} · ${style}`, { fontSize: "13px", color: TOKENS.css.ink });
      this.rigs.push({
        view,
        frame: { walkPhase: 0, walk: 0, breath: 0, attack: null, attackW: 0, hit: null, die: null, wheelAngle: 0 },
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
      f.attackW = f.attack === null ? 0 : attackWeight(f.attack);
      f.hit = this.clip === "hit" ? t : null;
      f.die = this.clip === "die" ? t : null;
      f.wheelAngle = this.clip === "walk" ? t * Math.PI * 2 : 0;
      view.render(f);
    }
  }
}
