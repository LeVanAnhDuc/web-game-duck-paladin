# Đang làm · Việc tiếp theo · Nợ

> **Trả lời:** Đang làm gì, tiếp theo làm gì, và đang nợ những gì?
> **Trạng thái:** 🟡 một phần
> **Cập nhật:** 2026-12-12 · commit —
> **Cập nhật khi:** bắt đầu/kết thúc một việc · brainstorm ra việc mới · cố ý đi đường tắt

<!-- CÁCH ĐIỀN
Mục "Đang làm" là chỗ một phiên làm việc MỚI đọc đầu tiên. Giữ nó ngắn: đang làm
gì, dừng ở bước nào, cái gì đang chặn. Cập nhật nó TRƯỚC KHI DỪNG phiên, không
phải sau.

Mục "Nợ kỹ thuật" chỉ ghi thứ CỐ Ý làm tạm, và ghi NGAY LÚC ĐÓ. Bug thì không
thuộc đây. Việc chưa làm cũng không — đó là mục 2.

KHÔNG chứa: tính năng ngoài phạm vi (-> 01-product/overview.md §Non-Goals).
-->

## Đang làm

**Kế hoạch 1/4 (lõi luật chơi, `docs/specs/chapter-1/plan.md`) đã xong** trên nhánh `feat/chapter-1-core`, worktree `.worktrees/chapter-1-design`: lõi trận đánh, profile, lò rèn, lưu trữ, nội dung chương 1 và mô phỏng cân bằng (`pnpm sim`, kết quả ở `docs/specs/chapter-1/balance-sim.md`). Cân bằng đã chỉnh lại sau buổi duyệt của product owner: profile kỳ vọng tiêu vàng thật với `REPLAY_FACTOR = 2`, vàng cả chương 4 125 ở Thường, mọi màn Dễ 85–97% · Thường 60–80% · Khó 25–50%.

Rà cuối nhánh đã sửa xong; luật chốt ghi ở ADR-0004. Kế hoạch 2 cần gọi đúng API lõi: bốc thẻ bằng `rollCardOffer(rng, c, cardOwnership(p, c))`, offer rỗng thì trả `CARD_FALLBACK_GOLD × stage.index` vàng; thẻ chọn giữa trận đưa `cardLevelDelta` vào `applyCardMidBattle`; `parseSave` trả `corrupt`/`tooNew` thì sao lưu chuỗi gốc trước khi ghi (với `tooNew` thì không ghi đè).

**Kế hoạch 2/4 (trận đánh chơi được trên Phaser) đã xong:** màn tiêu đề → Hub (bản đồ mở màn lần lượt, chuẩn bị trận, Cửa hàng, Doanh trại) → trận đánh + HUD (cảm ứng và bàn phím) → chọn thẻ giữa trận → bảng kết quả → về Hub. Có smoke e2e Playwright (`pnpm e2e`, cổng 5410: máy tính 1280×720 + Pixel 7 nằm ngang) và hướng dẫn chạy trong `README.md`.

**Tiếp theo:** chơi thử và ghi phản hồi (cân bằng thật so với `balance-sim.md`, cảm giác điều khiển trên điện thoại), rồi lò rèn cường hóa (FR-21) và phần còn lại của kế hoạch 3/4.

## Việc tiếp theo

| Việc | Liên quan | Ưu tiên | Vì sao ưu tiên đó |
| --- | --- | --- | --- |
| Chơi thử kế hoạch 2 và ghi phản hồi | FR-01…FR-17 | cao | trận đánh đã chơi được; cần số liệu thật trước khi chỉnh cân bằng |
| Kế hoạch 3/4: phần còn lại | — | trung bình | sau buổi chơi thử |
| Giai đoạn 2 hình: bộ hướng dẫn vẽ cho AI/họa sĩ | FR-15 · ADR-0002 | trung bình | sau khi chương 1 chơi được |
| Lò rèn cường hóa +0…+10 (màn hình cho `src/core/forge.ts`) | FR-21 | trung bình | sau buổi chơi thử: Cửa hàng + Doanh trại đã có ở kế hoạch 2, cửa hàng chỉ bán món +0 |
| Tùy chỉnh phím | FR-18 | thấp | người dùng hoãn |

## Nợ kỹ thuật — cố ý làm tạm

| Chỗ nào | Đã đánh đổi gì | Vì sao chấp nhận | Khi nào buộc phải trả |
| --- | --- | --- | --- |
| `src/sim/bot.ts` | Cân bằng chương 1 chỉnh theo một bot đơn giản (luôn triệu lính đắt nhất đủ năng lượng, nên thực tế là spam lính rẻ) | Đủ để có bảng tỷ lệ thắng tất định; chưa có màn hình để chơi thử | Khi kế hoạch 2 chơi thử được: so tỷ lệ thắng thật với `balance-sim.md`, chỉnh lại dữ liệu (bộ quái từng màn được dò theo bot này, xem `balance-sim.md` §Điều bảng này chưa nói) |
