# Chương 1 · Mô phỏng cân bằng

> **Trả lời:** Với dữ liệu hiện tại, người chơi bình thường thắng từng màn chương 1 bao nhiêu phần trăm?
> **Cập nhật:** 2026-12-12 · Task 13 của kế hoạch 1 (`plan.md`)
> **Chạy lại:** `pnpm sim` (100 seed mỗi ô, mỗi màn chạy ở một tiến trình con) · `pnpm sim 50 normal` để xem nhanh

## Bảng tỷ lệ thắng

100 seed mỗi ô (seed 1…100), anh hùng Gióng, profile `expectedProfileAt` của từng màn.

| Màn | Địa hình | Level | Dễ | Thường | Khó | Hết giờ |
| --- | --- | --- | --- | --- | --- | --- |
| c1s1 | village | 1 | 100% | 68% | 1% | 0 |
| c1s2 | plain | 2 | 100% | 78% | 4% | 0 |
| c1s3 | bamboo | 4 | 100% | 77% | 8% | 0 |
| c1s4 | plain | 5 | 100% | 70% | 2% | 0 |
| c1s5 | mountain | 7 | 100% | 74% | 2% | 0 |
| c1s6 | village | 8 | 100% | 74% | 0% | 0 |
| c1s7 | bamboo | 10 | 100% | 72% | 2% | 0 |
| c1s8 | mountain | 11 | 99% | 69% | 0% | 0 |
| c1s9 | plain | 13 | 100% | 73% | 1% | 0 |
| c1s10 | mountain | 14 | 100% | 73% | 1% | 0 |

Mục tiêu (spec §2): ở độ khó Thường mọi màn nằm trong **[50%, 95%]**, và Dễ ≥ Thường ≥ Khó.
Test giữ mục tiêu đó: `src/sim/balance/stage-NN.test.ts` (50 seed cho dải Thường, 20 seed mỗi
độ khó cho thứ tự, mỗi màn một file để vitest chạy song song, khoảng 55 s cả thư mục).

## Giả định

- **Profile "người chơi bình thường"** (`src/sim/expectedProfile.ts`): level anh hùng và mọi lính
  = `1 + floor(1.5 × (màn − 1))`; mở mọi lính chung có giá ≤ tổng vàng thưởng Thường của các
  màn trước; `2 × (màn − 1)` cấp thẻ rải vòng tròn theo thứ tự nội dung, chỉ thẻ mà profile
  đủ `requires` (cùng luật `meetsCardRequires` mà bốc thẻ dùng: anh hùng, lính, skill, lớp
  lính); không có gear, nên thẻ skill chung không bao giờ được chọn. Khi `requires` thêm skill
  và lớp lính (rà cuối nhánh), bảng trên chạy lại **không đổi**: lính chung được mở khóa trước
  khi vòng tròn tới thẻ lớp của nó, và vòng tròn chưa bao giờ tới thẻ skill chung.
- **Anh hùng: Gióng cho mọi màn.** Sơn Tinh giá 1500, cả chương chỉ trả 1265 vàng trước màn 10,
  nên người chơi bình thường chưa có Sơn Tinh.
- **Bot** (`src/sim/bot.ts`) chỉ dùng lệnh người chơi có: triệu lính đắt nhất đủ năng lượng
  (thực tế là liên tục triệu lính rẻ nhất), tung skill khi có ≥ 3 quái trong vùng của skill, anh
  hùng đi theo lính đứng đầu và lùi về nhà khi máu < 30%.

## Dữ liệu đã chỉnh

| Chỗ | Trước | Sau | Vì sao |
| --- | --- | --- | --- |
| `ENERGY.enemyRegenPerSec` | 7 | 10 | mức chung: ở 7, màn 3–10 thắng 100% |
| `an_cung` hp / atk | 50 / 14 | 45 / 12 | cung tầm 150 là quái nguy hiểm nhất với đội lính cận chiến rẻ |
| Giá quái `an_khien` · `an_chienxa` · `an_phuthuy` · `an_thuchien` | 30 · 35 · 30 · 30 | 21 · 26 · 20 · 22 | giá theo √(hp × dps): đánh đông người thì lính rẻ lợi hơn, giá cũ làm màn có nhiều loại quái dễ hẳn đi |
| Bộ quái từng màn | thêm dần 1 loại mỗi màn | bảng `POOLS` trong `stages.ts` (id lặp lại = trọng số) | giao + cung là tổ hợp khó nhất; màn đầu pha thêm khiên, màn đồng bằng (Gióng được buff) thêm giao + cung |
| Quota màn 10 (boss) | 300 | 360 | round dài hơn để dựng quân trước khi boss ra |
| `thaylang` hp / atk | 130 / 13 | 90 / 17 | lính hồi máu không bao giờ đánh, nên atk chỉ để giữ thước đo giá; thân chỉ còn 90 hp |
| `trongdong` hp / atk | 130 / 13 | 95 / 16 | có hào quang +15% công nên giảm sức đánh; vẫn trong dải ±20% của thước đo |

## Điều bảng này chưa nói

- **Khó gần như không thắng** với profile bình thường (0–8%), **Dễ gần như luôn thắng**. Hệ số
  độ khó (0.7 · 1.0 · 1.4) là ràng buộc cố định nên không chỉnh ở đây.
- **Kinh tế chưa khớp profile**: lên level 14 cho Gióng tốn ~5 500 vàng, cho đội tre ~1 700,
  trong khi cả chương trả ~1 265 vàng ở Thường. Profile kỳ vọng giả định người chơi cày lại
  màn khá nhiều; cần đối chiếu với mục tiêu "không cày quá nhiều" (spec §2).
- Bot rất đơn giản; tỷ lệ thật phải đo lại khi chơi thử được (kế hoạch 2).
