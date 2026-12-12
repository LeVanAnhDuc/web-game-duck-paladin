# Nền có hoạt ảnh (đợt 3a): kế hoạch

**Spec:** `design.md` cùng thư mục (FR-30). Ràng buộc: `src/core` thuần (không chạm), màu từ `TOKENS`, không `Math.random` trong mã nền. Một nhánh khác đang sửa thẻ (dữ liệu thẻ, `describeCard`, hệ số thẻ trong core, bảng chọn thẻ, cân bằng): đợt này không chạm các file đó và không thêm khóa i18n (nền không có chữ).

## Task 1 · Hàm thời gian thuần (TDD)
- [x] `src/scenes/ambient/schedule.ts`: `hash01`, `wrap`, `driftX`, `sway`, `pulse`, `flightAt`, `fallAt`, `puffAt`, `flicker`.
- [x] `src/scenes/ambient/spec.ts`: `AMBIENT` cho 5 địa hình, `FLIGHT`, `FLOCK`, `AMBIENT_CAP`, `ambientCount`.
- [x] Test: tất định, nằm trong biên, chim không chồng đàn, có bay cả hai chiều, lá mờ ở hai đầu, khói lệch đều; mọi màn chương 1 dưới 64 object; không `Math.random` trong mã nền.

## Task 2 · Lớp nền trong trận
- [x] `textures.ts`: mây, mặt trời, quầng sáng, cò (2 khung cánh), én, lá, khói, sương, cỏ, mầm tre, lau sậy, gợn nước, ánh nước, cột + đèn lồng, đồi.
- [x] `ambient.ts`: lớp `Ambient` (một `update`, `setReduced`, hook DEV) và các bộ dựng `clouds`, `birds`, `sunGlow`, `sun`, `swayRow`, `leaves`, `smoke`, `mist`, `water`, `lanterns`.
- [x] `battle/scenery.ts` + `BattleWorld`: ghi lại bố cục lớp xa (`FarInfo`), dựng nền theo `AMBIENT`, `BattleScene.update` gọi `world.update(time, cam.scrollX)`.

## Task 3 · Tiêu đề và Hub
- [x] `backdrop.ts`; Launcher và Hub dựng nền trước UI, cập nhật trong `update`; Hub gọi `setReduced(prefersReducedMotion())` mỗi lần render.
- [x] Tab Bản đồ: tấm giấy trong suốt 72% (chỉ vẽ bóng mực ở mép dưới).

## Task 4 · Kiểm
- [x] e2e `e2e/scenery.spec.ts`: nền trận chuyển động và ≤ 64 object; nền tiêu đề chuyển động; `reducedMotion: "reduce"` thì tiêu đề và trận đứng yên; bật giảm chuyển động ở Cài đặt thì trời Hub đứng yên ngay.
- [x] Đo khung hình trước/sau bằng `crowd(30)` (số trong `design.md`).
- [x] Nhìn bằng Playwright MCP trên dev server (cổng 5430): mỗi địa hình hai thời điểm, tiêu đề, Hub, và giảm chuyển động. Ảnh ở `.superpowers/bg-*.png` (không commit).
