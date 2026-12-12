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
};

/** Template for a content id: the beasts, the chariot and the riders are listed, everyone else is humanoid. */
export function rigTemplateFor(id: string): RigTemplate {
  return NON_HUMANOID[id] ?? "humanoid";
}

/** Template of every content unit and hero id. */
export const RIG_TEMPLATE: Readonly<Record<string, RigTemplate>> = Object.fromEntries(
  [...Object.keys(content.units), ...Object.keys(content.heroes)].map((id) => [id, rigTemplateFor(id)]),
);
