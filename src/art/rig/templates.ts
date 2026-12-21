/**
 * Part-sheet templates: which body parts an AI part sheet holds and in which grid cell.
 * The sheet is 4 columns x 3 rows of equal square cells, read row by row; the format
 * contract lives in docs/specs/chapter-1-polish/plan.md ("Định dạng bảng bộ phận").
 */
import { content } from "../../content";

export type RigTemplate = "humanoid" | "quadruped" | "chariot" | "rider";

export const SHEET_COLS = 4;
export const SHEET_ROWS = 3;

/** Part names in sheet order (row 1 left to right, then row 2, then row 3). */
export const TEMPLATE_PARTS: Record<RigTemplate, readonly string[]> = {
  humanoid: [
    "head", "torso", "accessory", "weapon",
    "upperArmFront", "forearmFront", "upperArmBack", "forearmBack",
    "thighFront", "shinFront", "thighBack", "shinBack",
  ],
  quadruped: [
    "body", "head", "tail", "accessory",
    "frontUpperNear", "frontLowerNear", "frontUpperFar", "frontLowerFar",
    "backUpperNear", "backLowerNear", "backUpperFar", "backLowerFar",
  ],
  chariot: [
    "horseBody", "horseHead", "chariotBody", "wheel",
    "driverTorso", "driverHead", "driverArm", "weapon",
    "horseLegFrontNear", "horseLegFrontFar", "horseLegBackNear", "horseLegBackFar",
  ],
  // a mount with one-piece legs and a seated rider drawn as ONE piece (no weapon arm); the
  // weapon arm is two bones so the rider can strike
  rider: [
    "body", "head", "tail", "rider",
    "upperArm", "forearm", "weapon", "accessory",
    "legFrontNear", "legFrontFar", "legBackNear", "legBackFar",
  ],
};

const NON_HUMANOID: Record<string, RigTemplate> = {
  ngua_sat: "quadruped",
  voi_chin_nga: "quadruped",
  voi_me_linh: "quadruped",
  an_thuchien: "quadruped",
  an_chienxa: "chariot",
  haibatrung: "rider",
  batrieu: "rider",
  han_ky: "rider",
  duong_ky: "rider",
};

/**
 * Ids whose part sheet is drawn on the humanoid template. Every id with a sheet must be listed
 * here or above: an id missing from both is refused by `pnpm art:import` instead of being cut
 * as a humanoid by default (voi_me_linh's elephant once was, and came out broken).
 */
const HUMANOID: ReadonlySet<string> = new Set([
  "an_cung", "an_giao", "an_khien", "an_phuthuy", "an_tinhnhue", "an_tuong",
  "cungthu", "cung_no_nui", "danbinh", "doi_tre", "giaobinh", "giong",
  "han_hieuuy", "han_khien", "han_kich", "han_no", "han_quansai", "han_thaithu", "han_thuy",
  "khienmay", "nghia_binh_cuu_chan", "nu_binh",
  "lybi", "maithucloan", "quan_van_xuan", "no_thanh", "nghia_binh_hoan_chau", "dan_phu_da",
  "luong_giao", "luong_cung", "luong_thaytuong", "duong_khien", "duong_douy", "duong_doho",
  "sontinh", "son_binh", "thaylang", "trongdong",
]);

/** The template declared for an id, or undefined when none is: its sheet cannot be imported. */
export function declaredTemplate(id: string): RigTemplate | undefined {
  return NON_HUMANOID[id] ?? (HUMANOID.has(id) ? "humanoid" : undefined);
}

/**
 * Template for a content id, for code that needs one for every id (an id without a sheet
 * draws its full-body art and only borrows the humanoid's attack styles). Import uses
 * `declaredTemplate`, never this fallback.
 */
export function rigTemplateFor(id: string): RigTemplate {
  return declaredTemplate(id) ?? "humanoid";
}

/** Template of every content unit and hero id. */
export const RIG_TEMPLATE: Readonly<Record<string, RigTemplate>> = Object.fromEntries(
  [...Object.keys(content.units), ...Object.keys(content.heroes)].map((id) => [id, rigTemplateFor(id)]),
);
