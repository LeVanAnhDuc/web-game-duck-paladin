import Phaser from "phaser";
import { TOKENS } from "../../art/tokens";

const { color, stroke } = TOKENS;

/** Texture keys of the scenery pieces, drawn once in code (ink outline, flat token fills). */
export const AMB = {
  cloud: "amb:cloud",
  sun: "amb:sun",
  glow: "amb:glow",
  crane: ["amb:crane0", "amb:crane1"],
  swallow: ["amb:swallow0", "amb:swallow1"],
  leaf: "amb:leaf",
  puff: "amb:puff",
  mist: "amb:mist",
  grass: "amb:grass",
  sprig: "amb:sprig",
  reed: "amb:reed",
  ripple: "amb:ripple",
  glint: "amb:glint",
  pole: "amb:pole",
  lantern: "amb:lantern",
  streamer: "amb:streamer",
  hills: "amb:hills",
} as const;

/** Lantern pole texture: x of the pole's centre and y of the arm's underside the lanterns hang from. */
export const POLE = { x: 7, armY: 13 } as const;

type Draw = (g: Phaser.GameObjects.Graphics) => void;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: Draw): void {
  if (scene.textures.exists(key)) return;
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

/** A blob of circles with one ink silhouette: ink discs first, a little larger, then the fill. */
function blob(g: Phaser.GameObjects.Graphics, discs: ReadonlyArray<readonly [number, number, number]>, fill: number, ink: number): void {
  g.fillStyle(color.ink, 1);
  for (const [x, y, r] of discs) g.fillCircle(x, y, r + ink);
  g.fillStyle(fill, 1);
  for (const [x, y, r] of discs) g.fillCircle(x, y, r);
}

const v = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y);

/** A white Dong Ho crane flying right (80 x 52): long neck, red crown, trailing legs, one wing up or down. */
function crane(g: Phaser.GameObjects.Graphics, up: boolean): void {
  const mid = 26;
  // legs trail behind the body
  g.lineStyle(stroke.small, color.ink, 1);
  g.lineBetween(4, mid + 3, 26, mid + 1);
  g.lineBetween(6, mid + 6, 26, mid + 3);
  // neck: an ink line with a white core, then the head, crown and beak
  g.lineStyle(6, color.ink, 1);
  g.lineBetween(50, mid - 1, 64, mid - 7);
  g.lineStyle(3, color.da, 1);
  g.lineBetween(50, mid - 1, 64, mid - 7);
  blob(g, [[65, mid - 8, 4]], color.da, stroke.small);
  g.fillStyle(color.son, 1);
  g.fillCircle(65, mid - 10, 2);
  g.lineStyle(stroke.small, color.ngheLo, 1);
  g.lineBetween(68, mid - 8, 78, mid - 5);
  // body
  g.fillStyle(color.ink, 1);
  g.fillEllipse(37, mid, 32, 14);
  g.fillStyle(color.da, 1);
  g.fillEllipse(37, mid, 28, 10);
  // wing: a long swept-back blade from the shoulder, raised or lowered, with an ink tip
  const s = up ? -1 : 1;
  const root = mid + s * 2;
  const wing = [v(32, root), v(46, root), v(26, mid + s * 24), v(14, mid + s * 22)];
  g.fillStyle(color.da, 1);
  g.fillPoints(wing, true);
  g.lineStyle(stroke.small, color.ink, 1);
  g.strokePoints(wing, true);
  g.fillStyle(color.ink, 1);
  g.fillPoints([v(26, mid + s * 24), v(14, mid + s * 22), v(19, mid + s * 15), v(30, mid + s * 17)], true);
}

function swallow(g: Phaser.GameObjects.Graphics, up: boolean): void {
  g.fillStyle(color.chamLo, 1);
  g.fillEllipse(18, 12, 16, 6);
  g.fillTriangle(10, 11, 2, 7, 5, 12);
  g.fillTriangle(10, 13, 2, 17, 5, 12);
  const tipY = up ? 1 : 23;
  g.fillTriangle(14, 11, 21, 11, 15, tipY);
  g.fillStyle(color.da, 1);
  g.fillCircle(24, 13, 1.6);
}

/** Draws every scenery texture this scene still lacks. Cheap after the first scene. */
export function ensureAmbientTextures(scene: Phaser.Scene): void {
  make(scene, AMB.cloud, 132, 60, (g) => {
    blob(g, [[34, 34, 18], [64, 26, 24], [96, 34, 18], [64, 40, 18], [46, 42, 14], [84, 42, 14]], color.da, stroke.small);
    g.lineStyle(stroke.small, color.daLo, 1);
    g.lineBetween(40, 50, 92, 50);
  });
  make(scene, AMB.glow, 160, 160, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle(color.ngheHi, 0.07);
      g.fillCircle(80, 80, 80 - i * 6);
    }
  });
  make(scene, AMB.sun, 100, 100, (g) => {
    blob(g, [[50, 50, 44]], color.nghe, stroke.main);
    g.fillStyle(color.ngheHi, 1);
    g.fillCircle(50, 50, 27);
    g.lineStyle(stroke.small, color.ink, 1);
    g.strokeCircle(50, 50, 27);
  });
  make(scene, AMB.crane[0], 80, 52, (g) => crane(g, true));
  make(scene, AMB.crane[1], 80, 52, (g) => crane(g, false));
  make(scene, AMB.swallow[0], 28, 24, (g) => swallow(g, true));
  make(scene, AMB.swallow[1], 28, 24, (g) => swallow(g, false));
  make(scene, AMB.leaf, 22, 12, (g) => {
    g.fillStyle(color.ink, 1);
    g.fillEllipse(11, 6, 21, 11);
    g.fillStyle(color.lucHi, 1);
    g.fillEllipse(11, 6, 17, 7);
    g.lineStyle(1, color.lucLo, 1);
    g.lineBetween(3, 6, 19, 6);
  });
  make(scene, AMB.streamer, 40, 14, (g) => {
    // a short swallow-tail pennant end, hinged at its left edge (x 0, y 7), flat red with an ink edge
    const cloth = [v(1, 3), v(30, 1), v(38, 7), v(30, 13), v(1, 11)];
    g.fillStyle(color.son, 1);
    g.fillPoints(cloth, true);
    g.lineStyle(stroke.small, color.ink, 1);
    g.strokePoints([v(1, 3), v(30, 1), v(38, 7), v(30, 13), v(1, 11)], false);
  });
  make(scene, AMB.puff, 40, 40, (g) => {
    // soft-edged: stacked translucent discs, no ink line (an inked ring reads as a bubble)
    for (let i = 0; i < 4; i++) {
      g.fillStyle(i < 2 ? color.paperDot : color.da, 0.4);
      g.fillCircle(20, 20, 19 - i * 4);
    }
  });
  make(scene, AMB.mist, 520, 48, (g) => {
    for (let i = 0; i < 5; i++) {
      g.fillStyle(color.da, 0.16);
      g.fillEllipse(260, 24, 520 - i * 70, 48 - i * 7);
    }
  });
  make(scene, AMB.grass, 44, 40, (g) => {
    const blades: ReadonlyArray<readonly [number, number, number]> = [[10, 6, color.lucLo], [22, 0, color.luc], [34, 8, color.lucHi], [16, 12, color.luc]];
    for (const [x, top, fill] of blades) {
      g.fillStyle(fill, 1);
      g.fillTriangle(x - 4, 40, x + 4, 40, x + (x < 22 ? -6 : 6), top);
      g.lineStyle(stroke.small, color.ink, 1);
      g.strokeTriangle(x - 4, 40, x + 4, 40, x + (x < 22 ? -6 : 6), top);
    }
  });
  make(scene, AMB.sprig, 60, 96, (g) => {
    g.fillStyle(color.luc, 1);
    g.fillRect(27, 14, 7, 82);
    g.lineStyle(stroke.small, color.ink, 1);
    g.strokeRect(27, 14, 7, 82);
    g.lineBetween(26, 60, 35, 60);
    g.lineBetween(26, 34, 35, 34);
    const leaf = (x: number, y: number, dx: number, dy: number): void => {
      g.fillStyle(color.lucHi, 1);
      g.fillTriangle(x, y - 3, x, y + 3, x + dx, y + dy);
      g.strokeTriangle(x, y - 3, x, y + 3, x + dx, y + dy);
    };
    leaf(34, 36, 24, 10);
    leaf(27, 22, -24, 4);
    leaf(34, 16, 18, -12);
    leaf(27, 52, -22, 12);
  });
  make(scene, AMB.reed, 40, 84, (g) => {
    const stalks: ReadonlyArray<readonly [number, number]> = [[12, 18], [21, 4], [30, 22]];
    for (const [x, top] of stalks) {
      g.lineStyle(3, color.lucLo, 1);
      g.lineBetween(x, 84, x, top + 12);
      g.fillStyle(color.go, 1);
      g.fillRoundedRect(x - 4, top, 8, 18, 4);
      g.lineStyle(stroke.small, color.ink, 1);
      g.strokeRoundedRect(x - 4, top, 8, 18, 4);
    }
    g.fillStyle(color.luc, 1);
    g.fillTriangle(16, 84, 20, 84, 4, 40);
    g.fillTriangle(24, 84, 28, 84, 38, 46);
  });
  make(scene, AMB.ripple, 256, 96, (g) => {
    const wave = (x: number, y: number, w: number, c: number, a: number): void => {
      g.lineStyle(3, c, a);
      g.beginPath();
      g.moveTo(x - w, y);
      for (let i = 1; i <= 8; i++) g.lineTo(x - w + (2 * w * i) / 8, y + Math.sin((i / 8) * Math.PI * 2) * 3);
      g.strokePath();
    };
    wave(40, 14, 22, color.manaB, 0.9);
    wave(170, 30, 26, color.da, 0.7);
    wave(96, 52, 20, color.manaB, 0.9);
    wave(214, 70, 24, color.manaB, 0.8);
    wave(30, 84, 18, color.da, 0.6);
  });
  make(scene, AMB.glint, 26, 8, (g) => {
    g.fillStyle(color.da, 1);
    g.fillEllipse(13, 4, 26, 5);
  });
  // pole on the left (x 3..11, centre POLE.x) with an arm reaching right to x 54
  make(scene, AMB.pole, 56, 170, (g) => {
    g.fillStyle(color.go, 1);
    g.fillRect(3, 0, 8, 170);
    g.fillRect(7, 8, 47, 5);
    g.lineStyle(stroke.small, color.ink, 1);
    g.strokeRect(3, 0, 8, 170);
    g.strokeRect(7, 8, 47, 5);
  });
  make(scene, AMB.lantern, 30, 44, (g) => {
    g.lineStyle(stroke.small, color.ink, 1);
    g.lineBetween(15, 0, 15, 8);
    blob(g, [[15, 24, 12]], color.son, stroke.small);
    g.fillStyle(color.sonHi, 1);
    g.fillEllipse(15, 24, 10, 20);
    g.fillStyle(color.nghe, 1);
    g.fillRect(8, 9, 14, 4);
    g.fillRect(8, 35, 14, 4);
    g.lineStyle(stroke.small, color.ink, 1);
    g.strokeRect(8, 9, 14, 4);
    g.strokeRect(8, 35, 14, 4);
    g.lineStyle(2, color.nghe, 1);
    g.lineBetween(15, 39, 15, 44);
  });
}

/** Rolling hills along the foot of the title and Hub backdrop (1280 x 170). */
export function ensureHillsTexture(scene: Phaser.Scene, w: number): void {
  make(scene, AMB.hills, w, 170, (g) => {
    const ridge = (base: number, amp: number, cycles: number, phase: number, fill: number): void => {
      const pts = [v(0, 170)];
      for (let x = 0; x <= w; x += 20) pts.push(v(x, base + amp * Math.sin((x / w) * Math.PI * 2 * cycles + phase)));
      pts.push(v(w, 170));
      g.fillStyle(fill, 1);
      g.fillPoints(pts, true);
      g.lineStyle(stroke.main, color.ink, 1);
      g.beginPath();
      g.moveTo(pts[1]!.x, pts[1]!.y);
      for (let i = 2; i < pts.length - 1; i++) g.lineTo(pts[i]!.x, pts[i]!.y);
      g.strokePath();
    };
    ridge(70, 22, 2, 0.4, color.lucHi);
    ridge(112, 16, 3, 2.2, color.luc);
    ridge(146, 8, 5, 1.1, color.lucLo);
  });
}
