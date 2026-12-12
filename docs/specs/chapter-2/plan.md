# Chương 2 · Hai Bà Trưng: kế hoạch

> **Liên quan:** `docs/specs/chapters-2-5/design.md` §2 (nội dung chốt) · `design.md` (phán quyết khi làm) · FR-31…FR-35 · ADR-0009
> **Ngày:** 2026-12-12 · **Nhánh:** `feat/chapter-2`

Thứ tự làm, mỗi bước có test trước rồi mới tới code:

1. **Lõi nhiều chương** — `src/core/campaign.ts`: thứ tự chiến dịch, mở khóa xuyên chương,
   `grantChapterGifts` (gọi trong `applyStageResult` và khi đọc save), `heroAvailable` chặn mua
   anh hùng chương chưa mở. `CHAPTER_SCALING` trong `balance.ts`, nhân trong `stageMultiplier`.
   Hai hiệu ứng kỹ năng mới `rally`, `trample`. Test: `campaign.test.ts`, `stats.test.ts`,
   `skills.chapter2.test.ts`.
2. **Dữ liệu chương 2** — `src/content/chapter2/*`, gộp ở `src/content/index.ts` cùng danh sách
   `chapters`; tên ở `vi.json`; biểu tượng kỹ năng/vật phẩm ở `src/art/icons.ts`.
   Test: `chapter2.test.ts`, cập nhật đếm ở `content.test.ts`.
3. **Hình** — `pnpm art:import` (PNG toàn thân: xóa nền giấy, thu về 512 px). Id chưa có hình
   rơi về hình giữ chỗ bằng code.
4. **Hub** — khóa màn là vị trí chiến dịch (`stageOrder`), bản đồ có tab chương, cửa hàng khóa
   Bà Triệu tới chương 2, bảng kết quả báo anh hùng mới gia nhập. Test: `chapters.test.ts`,
   `hubModel.test.ts`.
5. **Mô phỏng** — `expectedProfileAt` theo vị trí chiến dịch (thắng màn, nhận quà chương),
   `pnpm sim --chapter 2`, chỉnh bộ quái từng màn chương 2 tới dải Dễ 85–97 · Thường 60–80 ·
   Khó 25–50, 0 timeout; 10 file `src/sim/balance/chapter2-stage-*.test.ts`; bảng ở `balance-sim.md`.
6. **e2e** — `e2e/chapter2.spec.ts`: save đã qua chương 1 → bản đồ chương 2 → chọn Hai Bà Trưng → vào 2-1.
7. **Nhìn bằng mắt** (Playwright MCP, cổng 5440) và tài liệu.
