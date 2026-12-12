# Chương 1 · Mô phỏng cân bằng

> **Trả lời:** Với dữ liệu hiện tại, người chơi bình thường thắng từng màn chương 1 bao nhiêu phần trăm?
> **Cập nhật:** 2026-12-12 · lần 3: lính/quái nhanh ×1,6, anh hùng ×2, cân bằng lại
> **Chạy lại:** `pnpm sim` (100 seed mỗi ô, mỗi màn chạy ở một tiến trình con, ~5 phút) · `pnpm sim 50 normal` để xem nhanh

## Bảng tỷ lệ thắng

100 seed mỗi ô (seed 1…100), anh hùng Gióng, profile `expectedProfileAt` của từng màn.
Cột Level là level của Gióng; lính có level riêng (bảng profile bên dưới).

| Màn | Địa hình | Level | Dễ | Thường | Khó | Hết giờ |
| --- | --- | --- | --- | --- | --- | --- |
| c1s1 | village | 1 | 86% | 67% | 28% | 0 |
| c1s2 | plain | 2 | 86% | 70% | 34% | 0 |
| c1s3 | bamboo | 4 | 87% | 74% | 33% | 0 |
| c1s4 | plain | 5 | 92% | 68% | 28% | 0 |
| c1s5 | mountain | 5 | 92% | 78% | 41% | 0 |
| c1s6 | village | 9 | 90% | 66% | 34% | 0 |
| c1s7 | bamboo | 9 | 89% | 77% | 34% | 0 |
| c1s8 | mountain | 12 | 88% | 74% | 39% | 0 |
| c1s9 | plain | 14 | 91% | 74% | 41% | 0 |
| c1s10 | mountain | 16 | 90% | 68% | 26% | 0 |

Mục tiêu (spec §2 và buổi duyệt của product owner), ở **mọi** màn: **Dễ 85–97%**, **Thường
60–80%**, **Khó 25–50%**. Dễ không còn là thắng chắc, Khó thắng được. Test giữ mục tiêu đó:
`src/sim/balance/stage-NN.test.ts`, seed 1…50 cho từng độ khó (20 seed nhảy 5 điểm một nấc, sai
số chuẩn ~7 điểm, quá thô cho dải Dễ rộng 12 điểm). Mỗi màn một file để vitest chạy song song;
cả `pnpm test` khoảng 55 s (trận ngắn hơn từ lần 3). `pnpm sim 50` cho đúng seed của test.

Trước lần chỉnh này (profile cũ, dữ liệu cũ): Dễ 99–100%, Thường 68–78%, Khó 0–8%.

## Giả định

- **Kinh tế "người chơi bình thường"** (`src/sim/expectedProfile.ts`): mỗi màn được qua
  **`REPLAY_FACTOR = 2`** lần ở Thường (một lần để qua, thêm khoảng một lần vì thua, làm nhiệm
  vụ hoặc cày nhẹ). Ngân sách tới màn n = 2 × tổng vàng thắng Thường của các màn trước; không
  tính vàng thua (25%) và thẻ tăng vàng, nên ngân sách hơi thấp hơn thực tế.
- **Cách tiêu** (`expectedSpendAt`): sau mỗi màn, người chơi vào cửa hàng với vàng màn đó cộng
  phần dư, mua theo từng vòng, mỗi vòng theo thứ tự cố định: (1) mở lính chung rẻ nhất còn khóa
  nếu đủ tiền, (2) lên level anh hùng nếu đủ, (3) lên level lính có giá level kế tiếp rẻ nhất
  nếu đủ. Hết vòng không mua được gì thì thôi. Giá là giá thật của cửa hàng, trừ thật; test
  kiểm tổng chi ≤ ngân sách ở mọi màn và chạy lại từng món qua `unlockUnit` / `levelHero` /
  `levelUnit` phải ra đúng profile.
- **Thẻ:** `2 × (màn − 1)` cấp thẻ rải vòng tròn theo thứ tự nội dung, chỉ thẻ mà profile đủ
  `requires` (cùng luật `meetsCardRequires` mà bốc thẻ dùng). Không có gear, nên thẻ skill chung
  không bao giờ được chọn.
- **Anh hùng: Gióng cho mọi màn.** Profile dồn vàng cho Gióng, không để dành mua Sơn Tinh (1500).
- **Bot** (`src/sim/bot.ts`) chỉ dùng lệnh người chơi có: triệu lính đắt nhất đủ năng lượng
  (thực tế là liên tục triệu lính rẻ nhất), tung skill khi có ≥ 3 quái trong vùng của skill, anh
  hùng đi theo lính đứng đầu và lùi về nhà khi máu < 30%.

### Profile kỳ vọng theo màn

| Màn | Ngân sách | Đã tiêu | Gióng | Đội tre | Dân binh | Giáo | Cung | Khiên | Thầy lang | Trống đồng |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 1 | 1 | 1 | — | — | — | — | — |
| 2 | 300 | 300 | 2 | 1 | 2 | 1 | — | — | — | — |
| 3 | 800 | 796 | 4 | 2 | 3 | 1 | 1 | — | — | — |
| 4 | 1 400 | 1 373 | 5 | 3 | 4 | 1 | 1 | 1 | — | — |
| 5 | 2 100 | 2 096 | 5 | 4 | 5 | 2 | 2 | 1 | 1 | — |
| 6 | 2 950 | 2 938 | 9 | 5 | 6 | 3 | 3 | 1 | 1 | — |
| 7 | 3 900 | 3 878 | 9 | 5 | 7 | 3 | 3 | 1 | 1 | 1 |
| 8 | 4 900 | 4 892 | 12 | 6 | 7 | 4 | 4 | 2 | 1 | 1 |
| 9 | 5 950 | 5 921 | 14 | 6 | 8 | 5 | 5 | 3 | 2 | 1 |
| 10 | 7 050 | 7 029 | 16 | 7 | 8 | 5 | 5 | 3 | 2 | 1 |

Ngựa sắt ở level 1 suốt chương: giá level của nó (60) không bao giờ là rẻ nhất.

## Dữ liệu đã chỉnh

### Lần 3 · nhanh hơn (product owner)

Owner muốn trận nhanh hơn: lính và quái đi nhanh ×1,6, anh hùng ×2. Chỉ đổi dữ liệu, giữ thứ
tự tốc độ tương đối; không thêm hệ số trong core.

| Chỗ | Trước | Sau | Vì sao |
| --- | --- | --- | --- |
| `speed` mọi lính (`units.ts`) và quái (`enemies.ts`) | 35–95 | ×1,6 (56–152) | yêu cầu của owner; mọi giá trị ×1,6 ra số nguyên |
| `speed` anh hùng (`heroes.ts`) | Gióng 60 · Sơn Tinh 50 | 120 · 100 | yêu cầu của owner (×2) |
| `ENERGY.enemyRegenPerSec` | 10 | 11.75 | chỉ tăng tốc, tỷ lệ thắng nhảy lên Dễ 98–100%, Thường 96–100%, Khó 72–90% (50 seed): lính người chơi tới nhà địch nhanh hơn trong khi quái vẫn ra theo năng lượng mỗi giây. Rất nhạy: 11.5 → Thường 67–93%, 12 → 43–70%, 13 → 27–60% (30 seed) |
| Bộ quái màn 4 | P5 + cung + phù thủy | P5 + cung + cung + phù thủy + khiên | Khó 51% ở 100 seed |
| Bộ quái màn 5 | P6 | P5 (bỏ thú chiến) | Thường 82% ở 50 seed; thêm khiên/giáo/chiến xa lại làm *dễ* hơn (88–92%), thêm cung làm sập (40%) |
| Bộ quái màn 6 | P6 + cung + khiên + phù thủy | P6 + cung + khiên | Dễ 98% ở 50 seed |

Nhịp bước (`src/scenes/battle/rig`): pha bước tăng theo quãng đường thật nên chân không trượt
ở tốc độ nào. Một chu kỳ bước của Gióng giờ là 0,60 s (stride 72 px / 120 px/s); lính bộ
0,67–0,96 s, voi và thú chiến 1,4–1,5 s vì bước dài.

### Lần 2 · sau buổi duyệt của product owner

| Chỗ | Trước | Sau | Vì sao |
| --- | --- | --- | --- |
| Vàng thắng từng màn (`GOLD` trong `stages.ts`) | 60 · 80 · 100 · 120 · 140 · 160 · 180 · 200 · 225 · 250 (cả chương 1 515) | 150 · 250 · 300 · 350 · 425 · 475 · 500 · 525 · 550 · 600 (cả chương 4 125) | owner yêu cầu tăng vàng để không phải cày nhiều; với 2 lần qua mỗi màn, vàng cũ chỉ đưa đội quân tới level 1–6 ở màn 10 và Thường rơi còn 3–13% từ màn 5. Tăng mạnh ở đầu vì mỗi lần vào cửa hàng đầu chương còn phải trả tiền mở lính |
| `LEVEL.priceGrowth` | 1.25 | 1.15 | ở 1.25, level thứ n đắt gấp 1.25ⁿ⁻¹; thu nhập mỗi màn chỉ tăng tuyến tính nên đội quân đứng ở level thấp. 1.15 cho mỗi màn khoảng một level lính |
| `STAGE_SCALING.hpAtkPerStage` | 0.08 | 0.05 | 1.08⁹ = 2.0× máu/công quái ở màn 10 là để đối đầu đội quân level 14 mà không ngân sách nào trả nổi; 1.05⁹ = 1.55× khớp với đội quân profile mua được |
| `DIFFICULTY.easy.enemyRegen` | 0.7 | 0.915 | ở 0.7 Dễ thắng 99–100%; owner yêu cầu Dễ không thắng chắc |
| `DIFFICULTY.hard.enemyRegen` | 1.4 | 1.12 | ở 1.4 Khó thắng 0–8%; owner yêu cầu Khó thắng được |
| `DIFFICULTY.*.gold` | 0.8 · 1.0 · 1.5 | không đổi | với tỷ lệ thắng mới, vàng kỳ vọng mỗi lượt gần bằng nhau ở cả ba độ khó (≈ 0.73 · 0.78 · 0.75 × vàng màn, tính cả 25% khi thua), nên chọn độ khó không phải là chọn cách cày |
| Bộ quái màn 3 | giao · cung · khiên · chiến xa | + phù thủy | dải Dễ ở seed 1…50 rơi dưới 85% |
| Bộ quái màn 4 | P5 + giao + cung | P5 + cung + phù thủy | Khó 65% với bộ cũ |
| Bộ quái màn 5 | P5 | P6 (thêm thú chiến) | Dễ chạm 100% ở seed thử với bộ cũ |
| Bộ quái màn 6 | P6 | P6 + cung + khiên + phù thủy | Thường 84% với bộ cũ |
| Bộ quái màn 7 | P6 | giao · cung · khiên · chiến xa · thú chiến (bỏ phù thủy) | vụ mở Trống đồng 900 vàng ngay trước màn 7 lấy gần hết vàng một màn, Thường rơi còn 48% |
| Bộ quái màn 9 | P6 + giao + cung | P6 + giao + cung + cung + khiên + phù thủy | Dễ 80% ở seed 1…20 với bộ cũ |
| Quota màn 10 (boss) | 360 | 300 (theo công thức chung `120 + 20 × (màn − 1)`) | round dài chỉ cần khi đội quân được giả định level 14; với profile mới 360 cho Thường 86–90% |

P5 = giao · cung · khiên · chiến xa · phù thủy; P6 = P5 + thú chiến. Một id lặp lại là một
trọng số. Bộ quái là núm chỉnh riêng từng màn, tìm bằng mô phỏng: thêm một id đổi tỷ lệ thắng
10–30 điểm, không phải lúc nào cũng theo chiều chỉ số của quái gợi ý.

### Lần 1 · kế hoạch 1, Task 13

| Chỗ | Trước | Sau | Vì sao |
| --- | --- | --- | --- |
| `ENERGY.enemyRegenPerSec` | 7 | 10 | mức chung: ở 7, màn 3–10 thắng 100% (lần 3 lên 11.75) |
| `an_cung` hp / atk | 50 / 14 | 45 / 12 | cung tầm 150 là quái nguy hiểm nhất với đội lính cận chiến rẻ |
| Giá quái `an_khien` · `an_chienxa` · `an_phuthuy` · `an_thuchien` | 30 · 35 · 30 · 30 | 21 · 26 · 20 · 22 | giá theo √(hp × dps): đánh đông người thì lính rẻ lợi hơn, giá cũ làm màn có nhiều loại quái dễ hẳn đi |
| Bộ quái từng màn | thêm dần 1 loại mỗi màn | bảng `POOLS` trong `stages.ts` | (lần 2 chỉnh lại màn 3–7 và 9) |
| Quota màn 10 (boss) | 300 | 360 | (lần 2 trả về 300) |
| `thaylang` hp / atk | 130 / 13 | 90 / 17 | lính hồi máu không bao giờ đánh, nên atk chỉ để giữ thước đo giá; thân chỉ còn 90 hp |
| `trongdong` hp / atk | 130 / 13 | 95 / 16 | có hào quang +15% công nên giảm sức đánh; vẫn trong dải ±20% của thước đo |

## Điều bảng này chưa nói

- **Bot rất đơn giản** và tỷ lệ thắng rất nhạy với level của lính rẻ mà bot spam: tăng mọi lính
  thêm 1 level đưa màn 7 từ 48% lên 82% (một cấu hình thử giữa chừng). Tỷ lệ thật phải đo lại khi chơi thử được (kế hoạch 2).
- **Mở lính mới làm yếu màn kế tiếp**: Trống đồng (900) ăn gần trọn vàng một màn mà lính level 1
  mới mở hầu như không giúp bot. Người chơi thật có thể để dành hoặc mở muộn hơn.
- **Gióng lên level 16/20 ngay trong chương 1** vì cách tiêu ưu tiên anh hùng trước lính. Chương
  sau còn ít chỗ để lên level anh hùng; cần xem lại khi thiết kế chương 2.
- **Sơn Tinh (1500) mua được giữa chương** nếu người chơi không dồn vàng cho Gióng; profile không
  mô phỏng nhánh đó.
- Vàng từ nhiệm vụ, thẻ tăng vàng và vàng khi thua không tính vào ngân sách.
