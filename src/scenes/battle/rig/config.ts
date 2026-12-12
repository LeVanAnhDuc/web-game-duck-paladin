/**
 * Per-id rig settings the part sheet cannot say by itself: where the accessory hangs and
 * which parts were drawn facing left. Ids not listed use the template defaults (a humanoid's
 * accessory on its back, a beast's on its saddle).
 */
import { RIG_MANIFEST, type RigEntry } from "../../../art/manifest";
import { buildSkeleton, type RigOptions, type Skeleton } from "./skeleton";

export const RIG_OPTIONS: Readonly<Record<string, RigOptions>> = {
  // capes and quivers
  giong: { mount: "back" },
  cungthu: { mount: "back" },
  an_cung: { mount: "back" },
  an_phuthuy: { mount: "back" },
  an_tinhnhue: { mount: "back" },
  an_tuong: { mount: "back" },
  // shields on the near forearm, the weapon in the far hand
  an_giao: { mount: "shield" },
  khienmay: { mount: "shield" },
  an_khien: { mount: "shield" },
  // a skirt, a drum worn at the chest and a herb basket
  sontinh: { mount: "waist" },
  trongdong: { mount: "chest" },
  thaylang: { mount: "hip" },
  // the moss tuft of the rock soldier
  son_binh: { mount: "head" },
  // the iron horse breathes fire when it charges
  ngua_sat: { mount: "fx" },
  // drawn facing left on their sheets
  an_thuchien: { mirror: "all" },
  an_chienxa: { mirror: ["chariotBody", "driverArm"] },
};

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
