/**
 * Per-id rig settings the part sheet cannot say by itself: where the accessory hangs and
 * which parts were drawn facing left. Ids not listed use the template defaults (a humanoid's
 * accessory on its back, a beast's on its saddle).
 */
import { RIG_MANIFEST, type RigEntry } from "../../../art/manifest";
import { buildSkeleton, type RigOptions, type Skeleton } from "./skeleton";

/**
 * Weapon length (butt to tip) as a share of body height, read off each id's full-body art:
 * long spears, halberds, the bamboo, staffs and bows keep their painted reach. Swords, axes,
 * sticks and the gourd keep their sheet size.
 */
const WEAPON_LENGTH: Readonly<Record<string, number>> = {
  an_giao: 1.25,
  giaobinh: 1.15,
  maithucloan: 1.1,
  luong_giao: 1,
  quan_van_xuan: 1,
  duong_douy: 1,
  giong: 1.05,
  danbinh: 1,
  doi_tre: 0.95,
  an_tinhnhue: 0.9,
  sontinh: 0.9,
  an_phuthuy: 0.85,
  cungthu: 0.8,
  luong_cung: 0.8,
  an_cung: 0.75,
};

/**
 * The rider sheets paint the elephants cool blue-grey (~158,161,179); the full-body art is a
 * warm grey (~150,141,133). This multiply tint brings the mount parts to the painting.
 */
const ELEPHANT_WARM = 0xf0e0c4;

const MOUNTS: Readonly<Record<string, RigOptions>> = {
  // capes and quivers
  giong: { mount: "back" },
  cungthu: { mount: "back" },
  an_cung: { mount: "back" },
  an_phuthuy: { mount: "back" },
  an_tinhnhue: { mount: "back" },
  an_tuong: { mount: "back" },
  maithucloan: { mount: "back" },
  duong_douy: { mount: "back" },
  duong_doho: { mount: "back" },
  no_thanh: { mount: "back" },
  luong_cung: { mount: "back" },
  // the herb-carrier's basket
  dan_phu_da: { mount: "back" },
  // shields on the near forearm, the weapon in the far hand
  an_giao: { mount: "shield" },
  khienmay: { mount: "shield" },
  an_khien: { mount: "shield" },
  quan_van_xuan: { mount: "shield" },
  duong_khien: { mount: "shield" },
  // a skirt, a drum worn at the chest and a herb basket
  sontinh: { mount: "waist" },
  trongdong: { mount: "chest" },
  thaylang: { mount: "hip" },
  // the general's fan
  luong_thaytuong: { mount: "hip" },
  // the moss tuft of the rock soldier
  son_binh: { mount: "head" },
  // the iron horse breathes fire when it charges
  ngua_sat: { mount: "fx" },
  // drawn facing left on their sheets
  an_thuchien: { mirror: "all" },
  an_chienxa: { mirror: ["chariotBody", "driverArm"] },
  // riders: where each sits on the mount and holds its weapon arm (and the sisters' flag)
  // (the sword in the front sister's hand, the flag in the back sister's)
  haibatrung: { trunk: true, shoulder: [0.74, 0.47], hold: [0.3, 0.55], mountTint: ELEPHANT_WARM },
  batrieu: { trunk: true, shoulder: [0.66, 0.47], mountTint: ELEPHANT_WARM },
  han_ky: { mirror: "all", shoulder: [0.5, 0.33] },
  duong_ky: { mirror: "all", shoulder: [0.5, 0.33] },
};

/** Per-id rig options: the mount and mirroring above plus the weapon length. */
export const RIG_OPTIONS: Readonly<Record<string, RigOptions>> = Object.fromEntries(
  [...new Set([...Object.keys(MOUNTS), ...Object.keys(WEAPON_LENGTH)])].map((id) => [
    id,
    { ...MOUNTS[id], ...(WEAPON_LENGTH[id] ? { weaponLength: WEAPON_LENGTH[id] } : {}) },
  ]),
);

const cache = new Map<string, Skeleton>();

/** The skeleton of an imported rig (built once per id), or undefined without part art. */
export function skeletonFor(id: string, manifest: Readonly<Record<string, RigEntry>> = RIG_MANIFEST): Skeleton | undefined {
  const entry = manifest[id];
  if (!entry) return undefined;
  let s = manifest === RIG_MANIFEST ? cache.get(id) : undefined;
  if (!s) {
    s = buildSkeleton(entry, RIG_OPTIONS[id]);
    if (manifest === RIG_MANIFEST) cache.set(id, s);
  }
  return s;
}
