import type { SkillSlot } from "../../core/battle/skills";
import {
  skillCooldownMs,
  summonCooldownMs,
  type BattleEvent,
  type BattleState,
  type MissionState,
} from "../../core/battle/state";
import { t, tf } from "../../i18n";
import { heroTerrainBuffLabel } from "../terrainBuff";
import { unitTier, type Tier } from "../tiers";

export interface HudUnitCell {
  rosterIndex: number;
  unitId: string;
  cost: number;
  /** Remaining share of the cooldown: 1 just summoned, 0 ready. */
  cooldown01: number;
  affordable: boolean;
  /** The hero's own unit (★), drawn on a nghe background. */
  star: boolean;
  /** The unit's level tier (FR-41). */
  tier: Tier;
  /** Keyboard key ("1".."9","0") for the first ten cells; later cells are pointer-only. */
  key?: string;
}

export interface HudSkillButton {
  slot: SkillSlot;
  /** null = empty slot. */
  skillId: string | null;
  cost: number;
  cooldown01: number;
  affordable: boolean;
  key: string;
}

export interface HudModel {
  /** Base hp shares, 0..1. */
  baseHp: { player: number; enemy: number };
  round: string;
  /** Energy shares, 0..1. */
  enemyEnergy: number;
  unitEnergy: number;
  skillEnergy: number;
  /** Whole energy points, for the number on the bars. */
  unitEnergyValue: number;
  skillEnergyValue: number;
  units: HudUnitCell[];
  skills: HudSkillButton[];
  terrain: string;
  /** Who is buffed and by how much; set only when the hero's affinity matches the stage terrain. */
  terrainBuff: string | null;
  mission: { text: string; progress: string; done: boolean } | null;
  /** The player base took a hit this frame while it was off-screen. */
  edgeAlert: boolean;
  /** Hero → enemy base, in core x units; `offscreen` when the base is not in view. */
  enemyBase: { distance: number; offscreen: boolean };
}

export interface HudContext {
  /** This frame's battle events (the loop's tick result). */
  events?: readonly BattleEvent[];
  /** The camera's visible range in core x units. Without it nothing counts as off-screen. */
  view?: { left: number; right: number };
}

/** How far a base's drawing reaches past its x towards the field (world.ts: 260 px art centred 70 px outside). */
export const BASE_VISIBLE_MARGIN = 60;

const SUMMON_KEY_LABELS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];
const SKILL_KEY_LABELS: Record<string, string> = { "0": "J", "1": "K", "2": "L", sig: "Space" };

const share = (value: number, max: number): number =>
  max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;

function missionLine(s: BattleState, m: MissionState): NonNullable<HudModel["mission"]> {
  const text = tf(`ui.mission.${m.kind}`, { n: m.target });
  if (m.done) return { text, progress: t("ui.mission.done"), done: true };
  if (m.kind === "holdBase") {
    const pct = Math.round(share(s.bases.player.hp, s.bases.player.maxHp) * 100);
    return { text, progress: `${pct}%`, done: false };
  }
  return { text, progress: `${m.progress}/${m.target}`, done: false };
}

/** Everything the HUD draws, read from the battle state. Pure. */
export function hudModel(s: BattleState, ctx: HudContext = {}): HudModel {
  const { cfg, energy, cooldowns, bases } = s;
  const units: HudUnitCell[] = cfg.roster.map((entry, i) => {
    const cell: HudUnitCell = {
      rosterIndex: i,
      unitId: entry.def.id,
      cost: entry.def.cost,
      cooldown01: share(cooldowns.units[i] ?? 0, cooldowns.unitTotals[i] || summonCooldownMs(entry.def, cfg.mods)),
      affordable: energy.unit.value >= entry.def.cost,
      star: entry.def.heroId !== undefined,
      tier: unitTier(entry.level),
    };
    const key = SUMMON_KEY_LABELS[i];
    if (key !== undefined) cell.key = key;
    return cell;
  });

  const slots: SkillSlot[] = [0, 1, 2, "sig"];
  const skills: HudSkillButton[] = slots.map((slot) => {
    const def = slot === "sig" ? cfg.skills.signature : (cfg.skills.slots[slot]?.def ?? null);
    const key = SKILL_KEY_LABELS[String(slot)] ?? "";
    if (!def) return { slot, skillId: null, cost: 0, cooldown01: 0, affordable: false, key };
    return {
      slot,
      skillId: def.id,
      cost: def.cost,
      cooldown01: share(cooldowns.skills[def.id] ?? 0, cooldowns.skillTotals[def.id] || skillCooldownMs(def, cfg.mods)),
      affordable: energy.skill.value >= def.cost,
      key,
    };
  });

  const open = s.missions.find((m) => !m.done) ?? s.missions.at(-1);
  const heroDef = cfg.hero.def;
  const view = ctx.view;
  const playerHit = (ctx.events ?? []).some((e) => e.type === "baseHit" && e.side === "player");

  return {
    baseHp: {
      player: share(bases.player.hp, bases.player.maxHp),
      enemy: share(bases.enemy.hp, bases.enemy.maxHp),
    },
    round: tf("ui.hud.round", { r: s.round, n: s.roundsTotal }),
    enemyEnergy: share(energy.enemy.value, energy.enemy.max),
    unitEnergy: share(energy.unit.value, energy.unit.max),
    skillEnergy: share(energy.skill.value, energy.skill.max),
    unitEnergyValue: Math.floor(energy.unit.value),
    skillEnergyValue: Math.floor(energy.skill.value),
    units,
    skills,
    terrain: t(cfg.stage.terrain),
    terrainBuff: heroTerrainBuffLabel(heroDef, cfg.stage.terrain),
    mission: open ? missionLine(s, open) : null,
    edgeAlert: playerHit && view !== undefined && view.left > bases.player.x + BASE_VISIBLE_MARGIN,
    enemyBase: {
      distance: Math.max(0, bases.enemy.x - s.hero.x),
      offscreen: view !== undefined && view.right < bases.enemy.x - BASE_VISIBLE_MARGIN,
    },
  };
}
