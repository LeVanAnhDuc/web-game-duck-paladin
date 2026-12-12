import Phaser from "phaser";
import { svgDataUrl, trimmedFrame, unitTextureKey } from "../../art/loadArt";
import { iconSvg } from "../../art/icons";
import { TOKENS } from "../../art/tokens";
import type { SkillSlot } from "../../core/battle/skills";
import { GAME_H, GAME_W, prefersReducedMotion } from "../../platform/device";
import type { InputMapper } from "../../scenes/battle/input";
import { PANEL_H } from "../../scenes/battle/layout";
import type { GearInfo } from "../gearInfo";
import { bindInfo } from "../popover";
import { tierStyle } from "../tiers";
import { Bar, fontPx, greyFilter, keyBadge, NUMBER_CSS_MIN, textStyle, textStyleFor } from "./draw";
import type { HudModel, HudSkillButton, HudUnitCell } from "./hudModel";

const { color, css, stroke, radius } = TOKENS;

/** Top of the bottom wood bar (PANEL_H = 173, ~24% of 720: spec 5.13, MASTER §6). */
export const PANEL_Y = GAME_H - PANEL_H;
export const PANEL_TEXTURE = "hud:panel";
export const iconTextureKey = (skillId: string): string => `icon:${skillId}`;

/** Every control sits on this line (MASTER §6: "mọi nút cùng đường đáy"). */
const BOTTOM = GAME_H - 14;
const EDGE = 16;
const GAP = 8;
/** A pointer that travels further than this on the unit row is a swipe, not a tap. */
const SWIPE_PX = 12;
const PORTRAIT_FRAME = "portrait";

/**
 * The wood panel as an svg: go → go-lo gradient, a thep rim along the top and the dashed
 * 8/6 thep band of the signature style (MASTER §4). Loaded once as a texture.
 */
export function panelSvg(w: number = GAME_W, h: number = PANEL_H): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs><linearGradient id="wood" x1="0" y1="0" x2="0.15" y2="1">` +
    `<stop offset="0" stop-color="${css.go}"/><stop offset="1" stop-color="${css.goLo}"/>` +
    `</linearGradient></defs>` +
    `<rect x="0" y="0" width="${w}" height="${h}" fill="url(#wood)"/>` +
    `<rect x="0" y="0" width="${w}" height="3" fill="${css.ink}"/>` +
    `<rect x="0" y="3" width="${w}" height="4" fill="${css.thep}"/>` +
    `<line x1="4" y1="13" x2="${w - 4}" y2="13" stroke="${css.thep}" stroke-width="2" stroke-dasharray="8 6"/>` +
    `<line x1="4" y1="${h - 4}" x2="${w - 4}" y2="${h - 4}" stroke="${css.thep}" stroke-opacity="0.5" stroke-width="2" stroke-dasharray="8 6"/>` +
    `</svg>`
  );
}

/** Queue the panel and the skill icon textures (call from the HUD scene's preload). */
export function queueControlPanelArt(scene: Phaser.Scene, skillIds: string[]): void {
  if (!scene.textures.exists(PANEL_TEXTURE)) {
    scene.load.svg(PANEL_TEXTURE, svgDataUrl(panelSvg()), { width: GAME_W, height: PANEL_H });
  }
  for (const id of new Set(skillIds)) {
    const key = iconTextureKey(id);
    if (!scene.textures.exists(key)) scene.load.svg(key, svgDataUrl(iconSvg(id)), { width: 128, height: 128 });
  }
}

/**
 * A frame cropped to the head and upper body of a unit's art: the top square of the
 * trimmed figure (mounts, wider than tall, keep the whole trimmed figure).
 */
export function portraitFrame(scene: Phaser.Scene, key: string): string | undefined {
  if (!scene.textures.exists(key)) return undefined;
  const tex = scene.textures.get(key);
  if (tex.has(PORTRAIT_FRAME)) return PORTRAIT_FRAME;
  const trim = trimmedFrame(scene, key);
  const f = tex.get(trim);
  const { cutX: x, cutY: y, cutWidth: w, cutHeight: h } = f;
  if (w > h * 1.25) return trim;
  // the top ~58% of the figure, at most a little wider than tall, centred: weapons that
  // stick out sideways make the trimmed box wide, so the width alone cannot size the crop
  const ph = Math.round(h * 0.58);
  const pw = Math.min(w, Math.round(ph * 1.15));
  tex.add(PORTRAIT_FRAME, 0, x + Math.round((w - pw) / 2), y, pw, ph);
  return PORTRAIT_FRAME;
}

/** Sizes of the controls for a given minimum touch size (game px). */
export function panelMetrics(mt: number) {
  const move = Math.max(64, mt);
  const cellW = Math.max(84, mt);
  const cellH = Math.max(104, mt);
  const skill = Math.max(60, mt);
  const sig = Math.min(120, Math.max(74, Math.ceil((mt * 52) / 44)));
  return { move, cellW, cellH, skill, sig };
}

interface CellView {
  cell: HudUnitCell;
  root: Phaser.GameObjects.Container;
  zone: Phaser.GameObjects.Zone;
  cooldown: Phaser.GameObjects.Graphics;
  grey: { active: boolean } | null;
  lastCd: number;
  lastAffordable: boolean | null;
}

interface SkillView {
  skill: HudSkillButton;
  root: Phaser.GameObjects.Container;
  cooldown: Phaser.GameObjects.Graphics;
  grey: { active: boolean } | null;
  r: number;
  lastCd: number;
  lastAffordable: boolean | null;
}

export interface ControlPanelOptions {
  mt: number;
  touch: boolean;
  mapper: InputMapper;
  model: HudModel;
  /** The popover text for a skill button (hover / long press); none when absent. */
  skillInfo?: (skill: HudSkillButton) => GearInfo | null;
}

/**
 * The bottom control bar, left → right: ◀ ▶ · unit cells (unit energy bar above) ·
 * skill buttons (skill energy bar above), signature last and larger. Cells summon on a
 * tap (released without swiping) so the row can be swiped when it overflows; move and
 * skill buttons act on press. Every hit area is at least `mt` game px.
 */
export class ControlPanel {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  private readonly cells: CellView[] = [];
  private readonly skills: SkillView[] = [];
  private readonly unitBar: Bar;
  private readonly skillBar: Bar;
  private readonly unitValue: Phaser.GameObjects.Text;
  private readonly skillValue: Phaser.GameObjects.Text;
  private readonly chevrons: Phaser.GameObjects.Graphics;
  private readonly rowX0: number;
  /** Centre of the unit energy bar, screen px (com_nam's rice flies there). */
  readonly unitBarAt: { x: number; y: number };
  private readonly rowX1: number;
  private readonly pitch: number;
  private readonly visible: number;
  private offset = 0;
  private drag: { id: number; startX: number; startOffset: number; moved: boolean; index: number } | null = null;
  private readonly heldMove = new Map<number, Phaser.GameObjects.Container>();
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly opts: ControlPanelOptions,
  ) {
    const m = panelMetrics(opts.mt);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.objects.push(o);
      return o;
    };

    add(scene.add.image(0, PANEL_Y, PANEL_TEXTURE).setOrigin(0, 0).setDisplaySize(GAME_W, PANEL_H));
    // a zone over the whole bar so a tap between controls never reaches the world
    add(scene.add.zone(GAME_W / 2, PANEL_Y + PANEL_H / 2, GAME_W, PANEL_H).setInteractive());

    // ◀ ▶
    const moveY = BOTTOM - m.move / 2;
    const leftX = EDGE + m.move / 2;
    const rightX = leftX + m.move + GAP;
    add(this.moveButton(leftX, moveY, m.move, -1));
    add(this.moveButton(rightX, moveY, m.move, 1));

    // skills, laid out from the right edge: J K L then the signature
    const skillCount = opts.model.skills.length;
    let x = GAME_W - EDGE;
    const skillXs: number[] = [];
    for (let i = skillCount - 1; i >= 0; i--) {
      const d = opts.model.skills[i]?.slot === "sig" ? m.sig : m.skill;
      skillXs[i] = x - d / 2;
      x -= d + 10;
    }
    const skillsX0 = x + 10;
    const barY = PANEL_Y + 24;
    const barH = 12;
    this.skillBar = new Bar(scene, skillsX0, barY, GAME_W - EDGE - skillsX0 - 40, barH, color.manaB);
    add(this.skillBar.g);
    this.skillValue = add(
      scene.add.text(GAME_W - EDGE, barY + barH / 2, "", textStyleFor(scene, "display", 16, css.paper, undefined, NUMBER_CSS_MIN)).setOrigin(1, 0.5),
    );
    opts.model.skills.forEach((s, i) => {
      const d = s.slot === "sig" ? m.sig : m.skill;
      this.skills.push(this.skillButton(s, skillXs[i] ?? 0, BOTTOM - d / 2, d));
    });

    // unit row between the move buttons and the skills
    this.rowX0 = rightX + m.move / 2 + 24;
    this.rowX1 = skillsX0 - 24;
    this.pitch = m.cellW + GAP;
    this.visible = Math.max(1, Math.floor((this.rowX1 - this.rowX0 + GAP) / this.pitch));
    this.unitBar = new Bar(scene, this.rowX0, barY, this.rowX1 - this.rowX0 - 40, barH, color.nghe);
    this.unitBarAt = { x: this.rowX0 + (this.rowX1 - this.rowX0 - 40) / 2, y: barY + barH / 2 };
    add(this.unitBar.g);
    this.unitValue = add(
      scene.add.text(this.rowX1, barY + barH / 2, "", textStyleFor(scene, "display", 16, css.ngheHi, undefined, NUMBER_CSS_MIN)).setOrigin(1, 0.5),
    );
    opts.model.units.forEach((c) => this.cells.push(this.unitCell(c, m.cellW, m.cellH)));
    this.chevrons = add(scene.add.graphics());
    this.layoutCells();

    this.listen("pointermove", (p: Phaser.Input.Pointer) => this.onMove(p));
    this.listen("pointerup", (p: Phaser.Input.Pointer) => this.onUp(p));
    this.listen("pointerupoutside", (p: Phaser.Input.Pointer) => this.onUp(p));
    this.listen("gameout", () => {
      for (const id of [...this.heldMove.keys()]) this.releaseMove(id);
    });
    this.update(opts.model);
  }

  update(model: HudModel): void {
    this.unitBar.set(model.unitEnergy);
    this.skillBar.set(model.skillEnergy);
    this.unitValue.setText(String(model.unitEnergyValue));
    this.skillValue.setText(String(model.skillEnergyValue));
    model.units.forEach((c, i) => {
      const v = this.cells[i];
      if (v) this.refreshCell(v, c);
    });
    model.skills.forEach((s, i) => {
      const v = this.skills[i];
      if (v) this.refreshSkill(v, s);
    });
  }

  destroy(): void {
    for (const f of this.off) f();
    this.off.length = 0;
    for (const id of [...this.heldMove.keys()]) this.opts.mapper.pointer(id, { type: "up" });
    this.heldMove.clear();
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
  }

  // ---- move buttons -------------------------------------------------------------------

  private moveButton(x: number, y: number, size: number, dir: -1 | 1): Phaser.GameObjects.Container {
    const s = this.scene;
    const g = s.add.graphics();
    const h = size / 2;
    g.fillStyle(color.ink, 1);
    g.fillRoundedRect(-h, -h + 3, size, size, 14);
    g.fillStyle(color.daLo, 1);
    g.fillRoundedRect(-h, -h, size, size, 14);
    g.fillStyle(color.da, 1);
    g.fillRoundedRect(-h, -h, size, size * 0.62, { tl: 14, tr: 14, bl: 0, br: 0 });
    g.lineStyle(stroke.main, color.ink, 1);
    g.strokeRoundedRect(-h, -h, size, size, 14);
    const a = size * 0.2;
    g.fillStyle(color.son, 1);
    g.lineStyle(stroke.small, color.ink, 1);
    const tri = [dir * a, 0, -dir * a * 0.8, -a, -dir * a * 0.8, a] as const;
    g.fillTriangle(...tri);
    g.strokeTriangle(...tri);
    const parts: Phaser.GameObjects.GameObject[] = [g];
    if (!this.opts.touch) parts.push(keyBadge(s, h - 3, -h + 3, dir < 0 ? "A" : "D"));
    const c = s.add.container(x, y, parts);
    c.setData("baseY", y);
    const zone = s.add.zone(0, 0, size, size).setInteractive({ useHandCursor: true });
    c.add(zone);
    zone.on("pointerdown", (p: Phaser.Input.Pointer) => {
      this.heldMove.set(p.id, c);
      c.y = y + 2;
      this.opts.mapper.pointer(p.id, { type: "down", target: { type: dir < 0 ? "moveLeft" : "moveRight" } });
    });
    return c;
  }

  private releaseMove(id: number): void {
    const c = this.heldMove.get(id);
    this.heldMove.delete(id);
    this.opts.mapper.pointer(id, { type: "up" });
    if (c && ![...this.heldMove.values()].includes(c)) c.y = c.getData("baseY") as number;
  }

  // ---- unit cells ---------------------------------------------------------------------

  private unitCell(cell: HudUnitCell, w: number, h: number): CellView {
    const s = this.scene;
    const hw = w / 2;
    const hh = h / 2;
    const strip = Math.max(22, fontPx(s, 17, NUMBER_CSS_MIN) + 6);
    const bg = s.add.graphics();
    // level tier (FR-41): a ★ cell keeps its nghe face and shows the tier by edge and glow
    const tier = tierStyle(cell.tier, "unit");
    if (tier.glow !== null) {
      bg.fillStyle(tier.glow, 1);
      bg.fillRoundedRect(-hw - 4, -hh - 4, w + 8, h + 11, radius.cell + 3);
    }
    bg.fillStyle(color.ink, 1);
    bg.fillRoundedRect(-hw, -hh + 3, w, h, radius.cell);
    const plain = cell.tier === "plain";
    bg.fillStyle(cell.star ? color.nghe : plain ? color.paper : tier.fill, 1);
    bg.fillRoundedRect(-hw, -hh, w, h, radius.cell);
    bg.fillStyle(cell.star ? color.ngheHi : plain ? color.da : color.paper, cell.star || plain ? 1 : 0.4);
    bg.fillRoundedRect(-hw, -hh, w, (h - strip) * 0.45, { tl: radius.cell, tr: radius.cell, bl: 0, br: 0 });
    const parts: Phaser.GameObjects.GameObject[] = [bg];

    const key = unitTextureKey(cell.unitId);
    const frame = portraitFrame(s, key);
    let grey: { active: boolean } | null = null;
    if (frame !== undefined || s.textures.exists(key)) {
      const img = s.add.image(0, 0, key, frame);
      const boxW = w - 10;
      const boxH = h - strip - 8;
      const scale = Math.min(boxW / img.width, boxH / img.height);
      img.setScale(scale).setOrigin(0.5, 1).setPosition(0, hh - strip - 2);
      grey = greyFilter(s, img);
      parts.push(img);
    }

    const stripG = s.add.graphics();
    stripG.fillStyle(color.ink, 1);
    stripG.fillRoundedRect(-hw, hh - strip, w, strip, { tl: 0, tr: 0, bl: radius.cell, br: radius.cell });
    parts.push(stripG);
    parts.push(s.add.text(0, hh - strip / 2, String(cell.cost), textStyleFor(s, "display", 17, css.ngheHi, undefined, NUMBER_CSS_MIN)).setOrigin(0.5));

    const cooldown = s.add.graphics();
    parts.push(cooldown);
    const frameG = s.add.graphics();
    frameG.lineStyle(stroke.main, color.ink, 1);
    frameG.strokeRoundedRect(-hw, -hh, w, h, radius.cell);
    if (!plain) {
      frameG.lineStyle(stroke.small, tier.border, 1);
      frameG.strokeRoundedRect(-hw + 4, -hh + 4, w - 8, h - strip - 6, Math.max(2, radius.cell - 3));
    }
    parts.push(frameG);
    if (!this.opts.touch && cell.key !== undefined) parts.push(keyBadge(s, hw - 3, -hh + 3, cell.key));

    const zone = s.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    parts.push(zone);
    const root = s.add.container(0, 0, parts);
    this.objects.push(root);
    const view: CellView = { cell, root, zone, cooldown, grey, lastCd: -1, lastAffordable: null };
    zone.on("pointerdown", (p: Phaser.Input.Pointer) => {
      this.drag = { id: p.id, startX: p.x, startOffset: this.offset, moved: false, index: cell.rosterIndex };
    });
    return view;
  }

  private refreshCell(v: CellView, c: HudUnitCell): void {
    const { width: w, height: h } = v.zone;
    if (Math.abs(c.cooldown01 - v.lastCd) * h >= 0.5) {
      v.lastCd = c.cooldown01;
      v.cooldown.clear();
      if (c.cooldown01 > 0) {
        // ink 60% sliding down from the top (MASTER §6)
        v.cooldown.fillStyle(color.ink, 0.6);
        const ch = h * c.cooldown01;
        if (ch < radius.cell) v.cooldown.fillRect(-w / 2 + 3, -h / 2, w - 6, ch);
        else v.cooldown.fillRoundedRect(-w / 2, -h / 2, w, ch, { tl: radius.cell, tr: radius.cell, bl: 0, br: 0 });
      }
    }
    if (c.affordable !== v.lastAffordable) {
      v.lastAffordable = c.affordable;
      v.root.setAlpha(c.affordable ? 1 : 0.55);
      if (v.grey) v.grey.active = !c.affordable;
    }
  }

  /** Places the visible window of cells; cells outside it are hidden and not hit-testable. */
  private layoutCells(): void {
    const n = this.cells.length;
    const max = Math.max(0, n - this.visible);
    this.offset = Math.min(max, Math.max(0, this.offset));
    const cy = BOTTOM - (this.cells[0]?.zone.height ?? 0) / 2;
    this.cells.forEach((v, i) => {
      const slot = i - this.offset;
      const shown = slot >= 0 && slot < this.visible;
      v.root.setVisible(shown);
      if (shown) {
        v.root.setPosition(this.rowX0 + slot * this.pitch + v.zone.width / 2, cy);
        if (!v.zone.input?.enabled) v.zone.setInteractive({ useHandCursor: true });
      } else {
        v.zone.disableInteractive();
      }
    });
    const g = this.chevrons;
    g.clear();
    g.fillStyle(color.thep, 1);
    g.lineStyle(stroke.small, color.ink, 1);
    const a = 9;
    if (this.offset > 0) {
      const x = this.rowX0 - 14;
      g.fillTriangle(x - a, cy, x + a * 0.6, cy - a * 1.4, x + a * 0.6, cy + a * 1.4);
      g.strokeTriangle(x - a, cy, x + a * 0.6, cy - a * 1.4, x + a * 0.6, cy + a * 1.4);
    }
    if (this.offset < max) {
      const x = this.rowX0 + this.visible * this.pitch - GAP + 14;
      g.fillTriangle(x + a, cy, x - a * 0.6, cy - a * 1.4, x - a * 0.6, cy + a * 1.4);
      g.strokeTriangle(x + a, cy, x - a * 0.6, cy - a * 1.4, x - a * 0.6, cy + a * 1.4);
    }
  }

  // ---- skills -------------------------------------------------------------------------

  private skillButton(skill: HudSkillButton, x: number, y: number, d: number): SkillView {
    const s = this.scene;
    const r = d / 2;
    const sig = skill.slot === "sig";
    const g = s.add.graphics();
    g.fillStyle(color.ink, 1);
    g.fillCircle(0, 3, r);
    const parts: Phaser.GameObjects.GameObject[] = [g];
    let grey: { active: boolean } | null = null;
    if (skill.skillId === null) {
      g.fillStyle(color.goLo, 1);
      g.fillCircle(0, 0, r);
      g.lineStyle(stroke.small, color.thep, 1);
      g.strokeCircle(0, 0, r - 4);
    } else {
      if (sig) {
        g.fillStyle(color.nghe, 1);
        g.fillCircle(0, 0, r);
        g.fillStyle(color.ngheHi, 1);
        g.fillCircle(-r * 0.15, -r * 0.15, r * 0.8);
      }
      const img = s.add.image(0, 0, iconTextureKey(skill.skillId));
      const size = sig ? d - 12 : d;
      img.setDisplaySize(size, size);
      grey = greyFilter(s, img);
      parts.push(img);
      if (sig) {
        const ring = s.add.graphics();
        ring.lineStyle(stroke.main, color.ink, 1);
        ring.strokeCircle(0, 0, r);
        parts.push(ring);
      }
    }
    const cooldown = s.add.graphics();
    parts.push(cooldown);
    if (skill.skillId !== null) {
      const fs = fontPx(s, 14, NUMBER_CSS_MIN);
      const cost = s.add.text(0, 0, String(skill.cost), textStyle("display", fs, css.paper)).setOrigin(0.5);
      const pw = Math.max(28, Math.ceil(cost.width) + 12);
      const ph = Math.max(18, fs + 4);
      const pill = s.add.graphics();
      pill.fillStyle(color.chamLo, 1);
      pill.fillRoundedRect(-pw / 2, r - 12, pw, ph, ph / 2);
      pill.lineStyle(stroke.small, color.ink, 1);
      pill.strokeRoundedRect(-pw / 2, r - 12, pw, ph, ph / 2);
      cost.setPosition(0, r - 12 + ph / 2);
      parts.push(pill, cost);
      if (!this.opts.touch) parts.push(keyBadge(s, sig ? r - 4 : r + 4, -r - 2, skill.key));
    }
    const root = s.add.container(x, y, parts);
    this.objects.push(root);
    if (skill.skillId !== null) {
      const zone = s.add.zone(0, 0, Math.max(d, this.opts.mt), Math.max(d, this.opts.mt));
      zone.setInteractive({ useHandCursor: true });
      root.add(zone);
      const cast = (p: Phaser.Input.Pointer): void => {
        this.opts.mapper.pointer(p.id, { type: "down", target: { type: "cast", slot: skill.slot as SkillSlot } });
      };
      // mouse: hover shows the popover, a press casts at once (as before). Touch: the button
      // dips at touch-down; the release casts unless a hold opened the popover, and a finger
      // rolling on the button does not cancel it (FR-40, ADR-0010)
      bindInfo(s, zone, () => this.opts.skillInfo?.(skill) ?? null, {
        mode: "actUnlessOpened",
        onMouseDown: (p) => {
          cast(p);
          this.press(root, y);
        },
        onTouchDown: () => this.press(root, y),
        onTap: (p) => {
          if (p.wasTouch) cast(p);
        },
        anchor: () => ({ x: x - Math.max(d, this.opts.mt) / 2, y: y - Math.max(d, this.opts.mt) / 2, w: Math.max(d, this.opts.mt), h: Math.max(d, this.opts.mt) }),
      });
    }
    return { skill, root, cooldown, grey, r, lastCd: -1, lastAffordable: null };
  }

  private refreshSkill(v: SkillView, s: HudSkillButton): void {
    if (s.skillId === null) return;
    if (Math.abs(s.cooldown01 - v.lastCd) > 0.005) {
      v.lastCd = s.cooldown01;
      v.cooldown.clear();
      if (s.cooldown01 > 0) {
        // the remaining share as an ink 60% wedge, clockwise from 12 o'clock
        const start = -Math.PI / 2;
        v.cooldown.fillStyle(color.ink, 0.6);
        v.cooldown.slice(0, 0, v.r, start, start + Math.PI * 2 * s.cooldown01, false);
        v.cooldown.fillPath();
      }
    }
    if (s.affordable !== v.lastAffordable) {
      v.lastAffordable = s.affordable;
      v.root.setAlpha(s.affordable ? 1 : 0.55);
      if (v.grey) v.grey.active = !s.affordable;
    }
  }

  // ---- pointer bookkeeping ------------------------------------------------------------

  private listen(event: string, fn: (...args: never[]) => void): void {
    const input = this.scene.input;
    input.on(event, fn);
    this.off.push(() => input.off(event, fn));
  }

  private onMove(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    if (!d || d.id !== p.id) return;
    const dx = p.x - d.startX;
    if (Math.abs(dx) > SWIPE_PX) d.moved = true;
    if (!d.moved || this.cells.length <= this.visible) return;
    const next = d.startOffset - Math.round(dx / this.pitch);
    if (next !== this.offset) {
      this.offset = next;
      this.layoutCells();
    }
  }

  private onUp(p: Phaser.Input.Pointer): void {
    if (this.heldMove.has(p.id)) this.releaseMove(p.id);
    const d = this.drag;
    if (!d || d.id !== p.id) return;
    this.drag = null;
    if (d.moved) return;
    this.opts.mapper.pointer(p.id, { type: "down", target: { type: "summon", rosterIndex: d.index } });
    const v = this.cells[d.index];
    if (v) this.press(v.root, v.root.y);
  }

  /** The 2 px / 80 ms press of MASTER §7. */
  private press(target: Phaser.GameObjects.Container, y: number): void {
    // reduced motion: the command still fires, the cell just does not dip
    if (prefersReducedMotion()) return;
    this.scene.tweens.add({ targets: target, y: y + 2, duration: 80, yoyo: true, onComplete: () => (target.y = y) });
  }
}
