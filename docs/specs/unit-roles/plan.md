# Vai trò lính, kỹ năng theo cấp, cấp quái — kế hoạch

> Thiết kế: [`design.md`](design.md). FR-44…FR-48 · ADR-0012. Nhánh `feat/unit-roles-levels`.

1. **Lõi (TDD):** `types.ts` (UnitRole, LevelSkillDef, defense/block), `balance.ts`
   (ENEMY_LEVEL, SKILL_LEVELS, ROLES, độ khó theo cấp; bỏ STAGE_SCALING/CHAPTER_SCALING),
   `stats.ts` (`enemyLevelFor`, `enemyLevelMultiplier`), `levelSkills.ts` (vai, bậc, nội suy,
   hồi/hào quang theo cấp), `battle/state.ts` (Combatant có cấp, vai, kỹ năng; sự kiện
   `unitSkill`; `s.enemyLevel`), `battle/combat.ts` (giữ lùi, giơ khiên, giảm sát thương, 10 kỹ
   năng). Test: `levelSkills.test.ts`, `battle/roles.test.ts`, sửa có chủ ý `stats/enemyAi/step`.
2. **Dữ liệu:** vai, tầm, kỹ năng cho 14 lính và 16 quái; chỉ số quái về thang cấp; `LEVELS`
   từng màn.
3. **Cân bằng:** dò cấp màn và bộ quái bằng `pnpm sim` (công cụ dò tự động ngoài repo), sửa
   Nữ binh cho sàn Hai Bà Trưng, ghi "Lần 5" ở `balance-sim.md`, `pnpm test:balance` xanh.
4. **Giao diện:** `ui/unitInfo.ts` (dòng kỹ năng, popover lính, danh sách quân địch),
   `hub/enemyPanel.ts` + bước Quân địch trong `prepPanel.ts`, Doanh trại (dấu, dòng kỹ năng,
   popover), dòng Cửa hàng.
5. **Trận:** `fx/unitSkillFx.ts` + `BattleFx.unitSkill`, khiên mây giơ khiên trong `unitView.ts`,
   trống đồng bắn cầu khói.
6. **Kiểm:** `e2e/unitRoles.spec.ts` (bước Quân địch theo độ khó, popover kỹ năng ở Doanh trại),
   ảnh `.superpowers/roles-*.png`, cổng `test`, `typecheck`, `build`, `e2e`, `test:balance`.
