# Cài đặt · Đồ rơi · Sông: kế hoạch

**Spec:** `design.md` cùng thư mục. Ràng buộc chung giữ như các đợt trước: `src/core` thuần
(test purity), chữ qua `t()`, màu từ `TOKENS`, nút ≥ `minTouchLogical`, chữ ≥ sàn 12 px CSS.
Một nhánh khác đang sửa thẻ (cards, bước trận, bảng chọn thẻ): đợt này không chạm các file đó,
khóa i18n mới nằm thành một khối riêng sau `ui.hub.title`.

## Task 1 · Lõi: cài đặt và save v2 (TDD)
- [x] `core/settings.ts`: `MotionPref`, `defaultSettings`, `resolveReducedMotion`, `setReducedMotion`, `resetProfile`.
- [x] `Profile.version = 2`, `settings: Settings`; `MIGRATIONS[1]` thêm `reducedMotion: "auto"`.
- [x] Test: bảng 6 trường hợp resolve; migration giữ nguyên tiến trình, thuần, đọc lại ra `ok`; giá trị lạ → `auto`.

## Task 2 · Lõi: bảng đồ rơi (TDD)
- [x] `core/drops.ts`: `dropTable`, `isNewDrop`.
- [x] Test: tỷ lệ theo trọng số, khoảng cấp, chương 1 chỉ màn 10 rơi đồ; cùng seed cùng món; 400 seed chạm đủ +0…+2 và đủ 12 món.

## Task 3 · Platform + UI
- [x] `platform/device`: `setMotionPreference`, `prefersReducedMotion()` theo lựa chọn; nạp ở màn tiêu đề và Hub.
- [x] `ui/settingsModel.ts` (danh sách phím, dòng trạng thái, hai bước xóa) + test với `InputMapper` thật.
- [x] Tab "Cài đặt" (`ui/hub/settingsPanel.ts`), `ForgeFx` đọc giảm chuyển động mỗi khung hình.
- [x] `ui/dropText.ts` + test; ô "Trùm có thể rơi" ở màn chuẩn bị; khung đồ rơi + "Mới!" ở bảng kết quả.

## Task 4 · Sông
- [x] Mặt đất bè tre trên nước (`art/terrain.ts`), nền dưới dải đất là nước (`groundUnderToken`).
- [x] Màn 1-6 → Sông; test nội dung khóa lý do (không anh hùng chương 1 hợp Làng/Sông); band test chạy lại.
- [x] Test `terrainBuff` cho Sông, kể cả khi có anh hùng hợp Sông.

## Task 5 · Kiểm
- [x] e2e `e2e/settings.spec.ts`: giảm chuyển động lưu qua reload (save v1 được nâng v2); xóa dữ liệu hai bước, không hộp thoại; đồ rơi trùm hiện "Mới!".
- [x] Nhìn bằng Playwright MCP trên dev server (cổng 5420): Cài đặt, xác nhận xóa, chuẩn bị màn trùm, kết quả có đồ rơi, trận ở Sông, điện thoại 915×412. Ảnh ở `.superpowers/wave4-*.png` (không commit).
- [x] `pnpm test` · `pnpm typecheck` · `pnpm build` · `pnpm e2e`.
