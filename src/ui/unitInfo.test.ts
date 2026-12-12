import { describe, expect, it } from "vitest";
import { content } from "../content";
import { enemyLevelFor } from "../core/stats";
import type { StageDef, UnitDef } from "../core/types";
import { describeUnit, enemyRoster, roleLine, skillState } from "./unitInfo";

const unit = (id: string): UnitDef => content.units[id] as UnitDef;
const stage = (id: string): StageDef => content.stages.find((s) => s.id === id) as StageDef;

describe("skillState", () => {
  it("shows the unlock level while locked, with the effect it will have", () => {
    const s = skillState(unit("khienmay"), 5)!;
    expect(s.name).toBe("Khiên chông");
    expect(s.unlocked).toBe(false);
    expect(s.status).toBe("Mở ở cấp 8");
    expect(s.effect).toBe("Phản 20% sát thương cận chiến về kẻ đánh");
  });

  it("from level 8 shows the current numbers and the level 15 step", () => {
    const s = skillState(unit("giaobinh"), 9)!;
    expect(s.unlocked).toBe(true);
    expect(s.tier).toBe(1);
    expect(s.status).toBe("Mạnh hơn ở cấp 15");
    expect(s.effect).toBe("Xuyên thêm 1 địch phía sau, 60% sát thương");
    expect(s.strong).toBe("Xuyên thêm 2 địch phía sau, 60% sát thương");
  });

  it("at level 15 and up is at full strength", () => {
    const s = skillState(unit("khienmay"), 20)!;
    expect(s.tier).toBe(2);
    expect(s.strong).toBeNull();
    expect(s.effect).toBe("Phản 35% sát thương cận chiến về kẻ đánh");
  });
});

describe("describeUnit (the unit popover)", () => {
  it("titles with the level, lines up role and range, the skill and its next step", () => {
    const info = describeUnit(unit("cungthu"), 9);
    expect(info.title).toBe("Cung thủ · cấp 9");
    expect(info.type).toBe("Tầm xa · tầm 220");
    expect(info.effect).toBe("Tên chùm: Phát thứ 5 bắn 3 mũi tên, mỗi mũi 50%");
    expect(info.next).toBe("Mạnh hơn ở cấp 15: Phát thứ 4 bắn 3 mũi tên, mỗi mũi 50%");
    expect(info.tier).toBe("green");
    expect(info.tierKind).toBe("unit");
  });

  it("a locked skill says where it opens; supports show what they do", () => {
    const info = describeUnit(unit("trongdong"), 1);
    expect(info.next).toBe("Mở ở cấp 8");
    expect(info.effect).toContain("+12% công lính quanh mình");
    expect(info.effect).toContain("giảm 5% sát thương");
    expect(roleLine(unit("thaylang"))).toBe("Chữa thương · tầm 170");
  });
});

describe("enemyRoster (prep Quân địch step)", () => {
  it("lists each pool monster once with its share, then the elite, at the battle's enemy level", () => {
    const st = stage("c1s2");
    const r = enemyRoster(content, st, "normal");
    expect(r.map((e) => e.id)).toEqual([...new Set(st.enemyPool), st.eliteId]);
    expect(r.every((e) => e.level === st.enemyLevel)).toBe(true);
    const total = r.filter((e) => e.kind === "pool").reduce((a, e) => a + e.share, 0);
    expect(total).toBeCloseTo(1);
    expect(r[r.length - 1]?.kind).toBe("elite");
  });

  it("shifts every level with the difficulty and unlocks monster skills from level 8", () => {
    const st = stage("c1s6");
    expect(enemyRoster(content, st, "hard")[0]?.level).toBe(enemyLevelFor(st, "hard"));
    expect(enemyRoster(content, st, "easy")[0]?.level).toBe(enemyLevelFor(st, "easy"));
    // skills follow the Normal level of the stage (ADR-0012): Easy lowers stats only
    expect(st.enemyLevel).toBeGreaterThanOrEqual(8);
    expect(enemyRoster(content, st, "easy").every((e) => e.skill?.unlocked)).toBe(true);
    const low = content.stages.find((s) => (s.enemyLevel ?? 0) < 6) as StageDef;
    expect(enemyRoster(content, low, "hard").some((e) => e.skill?.unlocked)).toBe(false);
  });

  it("ends a boss stage with the boss", () => {
    const r = enemyRoster(content, stage("c1s10"), "normal");
    expect(r[r.length - 1]).toMatchObject({ id: "an_tuong", kind: "boss" });
  });
});
