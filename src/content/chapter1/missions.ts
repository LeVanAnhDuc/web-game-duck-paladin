import type { MissionTemplate } from "../../core/types";

export const missionTemplates: MissionTemplate[] = [
  { kind: "kill", target: 15 },
  { kind: "kill", target: 25 },
  { kind: "summon", target: 12 },
  { kind: "cast", target: 4 },
  { kind: "holdBase", target: 70 },
];
