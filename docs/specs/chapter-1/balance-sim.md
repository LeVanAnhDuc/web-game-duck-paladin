# Chương 1 · Mô phỏng cân bằng

> **Trả lời:** Với dữ liệu hiện tại, người chơi bình thường thắng từng màn chương 1 bao nhiêu phần trăm?
> **Cập nhật:** 2026-12-13 · lần 5: vai trò lính, kỹ năng cấp, cấp quái thay hệ số màn/chương (unit-roles, ADR-0012)
> **Chạy lại:** `pnpm sim 200` (seed của cổng; mặc định 100 seed mỗi ô, mỗi màn chạy ở một tiến trình con, ~5 phút) · `pnpm sim 50 normal` để xem nhanh

## Bảng tỷ lệ thắng

100 seed mỗi ô (seed 1…100), anh hùng Gióng, profile `expectedProfileAt` của từng màn.
Cột Level là level của Gióng; lính có level riêng (bảng profile bên dưới).

| Màn | Địa hình | Cấp quái | Level | Dễ | Thường | Khó | Hết giờ |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c1s1 | village | 3 | 1 | 88% | 68% | 39% | 0 |
| c1s2 | plain | 3 | 2 | 93% | 68% | 29% | 0 |
| c1s3 | bamboo | 5 | 4 | 95% | 73% | 34% | 0 |
| c1s4 | plain | 6 | 5 | 94% | 65% | 33% | 0 |
| c1s5 | mountain | 7 | 5 | 93% | 67% | 32% | 0 |
| c1s6 | river | 8 | 9 | 90% | 66% | 33% | 0 |
| c1s7 | bamboo | 9 | 9 | 90% | 71% | 34% | 0 |
| c1s8 | mountain | 9 | 12 | 93% | 71% | 35% | 0 |
| c1s9 | plain | 10 | 14 | 93% | 71% | 43% | 0 |
| c1s10 | mountain | 10 | 16 | 90% | 73% | 47% | 0 |

Lần 5 (unit-roles, sau review): **200 seed mỗi ô (seed 1…200)**, đúng cổng `pnpm test:balance`.
Cấp quái là cấp ở Thường; Dễ −2, Khó +2, từ cấp 17 là ±3 (ADR-0012).

Mục tiêu (spec §2 và buổi duyệt của product owner), ở **mọi** màn: **Dễ 85–97%**, **Thường
60–80%**, **Khó 25–50%**. Dễ không còn là thắng chắc, Khó thắng được. Test giữ mục tiêu đó:
`src/sim/balance/stage-NN.test.ts` chạy bằng **`pnpm test:balance`**: seed 1…100 cho từng độ
khó, tức đúng bảng trên (từ lần 4; trước đó 50 seed, nhưng khi offer thẻ đi theo seed trận thì 50
seed đầu lệch tới 10 điểm so với 100). Mỗi màn một file để vitest chạy song song, khoảng 3–4. `pnpm test` chạy cùng các file đó ở dạng khói: 40 seed (20 seed quá nhiễu: Thường màn 4
ra 40% ở seed 1–20), dải nới ±12 điểm, không hết giờ,
chỉ bắt hỏng nặng. `pnpm sim` (mặc định 100) cho đúng seed của cổng.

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
- **Thẻ (từ lần 4):** mỗi màn đã qua cho 2 cấp thẻ, lấy trước lần mua sắm của màn đó. Mỗi cấp là
  một lần `rollCardOffer` thật (ownership lúc đó) và bot lấy thẻ có `CARD_VALUE[stat] × |bước %|`
  lớn nhất (`botCardPick`; thẻ anh hùng ×0,6, chạm cấp tối đa +0,02). **RNG của offer lấy seed của
  trận**, nên mỗi seed là một người chơi đã được bốc những thẻ khác nhau, và tỷ lệ thắng là trung
  bình trên các chuỗi thẻ đó. Không có gear, nên thẻ skill chung không bao giờ được bốc.
- Bảng "Profile kỳ vọng" dưới đây chỉ là vàng và level; thẻ thay đổi theo seed.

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

### Lần 5 · vai trò lính, kỹ năng cấp, cấp quái (unit-roles)

Đổi luật (`docs/specs/unit-roles/design.md`): tầm theo vai (giáo/đội tre 70, cung 220), thầy lang
và trống đồng đứng sau tiền tuyến (lùi theo khi tiền tuyến lùi), khiên mây không đánh mà giơ khiên,
kỹ năng lính từ cấp 8; quái theo **cấp màn** trên đường cấp của lính thay `hpAtkPerStage` +
`CHAPTER_SCALING`; độ khó là ±2 cấp (±3 từ cấp 17); kỹ năng quái theo cấp Thường, số đếm nội suy.
Chỉ chỉnh dữ liệu:

| Dữ liệu | Trước | Sau | Vì sao |
| --- | --- | --- | --- |
| Hệ số quái | `1,053^(màn−1)` × `1,25^(chương−1)` | `1 + 0,06 × (cấp − 1)`, cấp từng màn | ADR-0012 |
| Chỉ số gốc quái chương 1 | như cũ | × 1,054 | chỉ đổi luật thì Thường 93–100% mọi màn: tầm 70 cho lính đánh với đánh qua đầu hàng trước |
| Chỉ số gốc quái chương 2 | như cũ | × 0,873 (thang trung lập) | bước nhảy chương nằm ở cấp màn |
| `enemyLevel` chương 1 | 1…10 (chưa đọc) | 3,3,5,6,7,8,9,9,10,10 | ≥ 3 để Dễ còn hạ được 2 cấp |
| `enemyLevel` chương 2 | 11…20 (chưa đọc) | 11…20, mỗi màn +1 | review: không bậc nhảy |
| Bộ quái | một danh sách | `POOLS` × 3 + `EXTRA` (thêm `an_cung`/`han_no` là khó hơn, `an_khien` là dễ hơn) | nút tinh: một id trong bộ 15–60 dịch vài điểm, một cấp dịch 15–20 |
| Hồi năng lượng địch Dễ/Thường/Khó | 0,915 / 1 / 1,12 | 1 / 1 / 1,03 | độ khó do cấp gánh |
| Kỹ năng khiên lớn Hán | — | Giáp da (không phản đòn) | phản đòn trên khiên thường làm 2-1 còn 0% |
| Nữ binh | melee 45, công 10 | reach 70, công 8,5 | sàn Hai Bà Trưng: ở tầm 30 còn 25/0/0% |

**Cổng chạy seed 1…200** (trước là 1…100): bản dò theo 1…100 lệch tới 12 điểm trên 101…200 (Khó
chương 2 lên 53–62%). Dò lại nhắm giữa dải (Dễ ≈ 90, Thường ≈ 70, Khó ≈ 37); dải thật đo được trên
200 seed: chương 1 Dễ 88–95 · Thường 65–73 · Khó 29–47; chương 2 Dễ 85–91 · Thường 66–74 · Khó 31–46.
Một số ô vẫn sát mép (2-4 Dễ 85, 1-10 Khó 47): kết quả nhạy với chuỗi ngẫu nhiên tới mức hai bộ quái
cùng tỷ lệ (một danh sách và chính nó ×3) cho Thường lệch tới 14 điểm, nên ±5 điểm là ước lượng.

Sàn Hai Bà Trưng (Thường, 40 seed): 2-1 93% · 2-5 78% · 2-10 57% (sàn 45%).

### Lần 4 · thẻ năng lượng và hồi chiêu (cards-wave)

Owner thêm 4 thẻ cấp 20 (hồi năng lượng lính / kỹ năng, chờ triệu lính / kỹ năng; hai thẻ năng
lượng cấp 5 cũ gộp vào) và đưa thẻ vàng lên cấp 20 (`docs/specs/cards-wave/design.md`, ADR-0008).
Thẻ cũ được rải vòng tròn theo thứ tự nội dung nên thẻ thêm vào cuối không bao giờ có cấp; bot giờ
**chọn 1 trong 3** như người chơi, theo giá trị (`CARD_VALUE` trong `src/sim/expectedProfile.ts`:
năng lượng lính 1 · chờ triệu lính 0,6 · công/máu 0,5 · năng lượng kỹ năng 0,4 · sức mạnh, chờ kỹ
năng, máu nhà 0,3 · hồi sinh 0,2 · tốc độ, vàng 0,1).

**Một chuỗi offer cố định là quá nhiễu.** Lần thử đầu dùng một seed thẻ cho mọi trận: chỉ đổi bộ
thẻ trong kho (gộp hai thẻ năng lượng) đã đổi chuỗi offer và kéo Thường màn 2 từ 66% xuống 58%, màn
10 từ 72% xuống 29%, trước khi đụng tới số nào của quái. Từ lần này offer lấy seed của trận (mục Giả
định), nên một con số trong bảng là trung bình trên 100 người chơi được chia thẻ khác nhau.

**Tách tác động** (100 seed, offer theo seed trận):

| Thử | Hệ số quái | Dễ | Thường | Khó |
| --- | --- | --- | --- | --- |
| Lần 3: rải vòng tròn, thẻ cũ | 0.05 | 86–92% | 66–78% | 26–41% |
| Bot chọn theo giá trị, **không** thẻ mới (thẻ năng lượng, vàng, máu nhà như cũ) | 0.05 | 85–97% | 67–90% | 28–60% |
| Bot chọn theo giá trị, thẻ mới, dữ liệu cuối | 0.053 | 86–94% | 63–78% | 25–42% |
| Bot chọn **ngẫu nhiên** (`randomCardPicker`), dữ liệu cuối | 0.053 | 77–91% | 54–72% | 19–38% |

Phần lớn bước nhảy **vẫn còn khi bỏ thẻ mới**: nó đến từ việc người chơi dồn thẻ vào thứ có lợi
cho lối chơi của mình, không từ bản thân thẻ mới. Vì vậy giữ một hiệu chỉnh nhỏ cho quái
(0.05 → 0.053) thay vì làm yếu thẻ mới. Người chọn thẻ ngẫu nhiên thắng **Dễ 77–91%** (4 màn dưới 85%),
**Thường 54–72%** (hai màn 54%, sát mục tiêu ~55%), Khó 19–38%: dải không đòi hỏi chọn thẻ khéo.

| Chỗ | Trước | Sau | Vì sao |
| --- | --- | --- | --- |
| Cách bot lấy thẻ | vòng tròn theo thứ tự nội dung | `botCardPick` trên offer thật, seed theo trận | thẻ mới không bao giờ được lấy; một chuỗi offer cố định dao động tới 40 điểm |
| `STAGE_SCALING.hpAtkPerStage` | 0.05 | 0.053 | xem bảng tách tác động; không đụng màn 1 (chưa có thẻ). Rất nhạy: 0.055 → Thường màn 3 60%, 0.073 → Thường 28–70% (50 seed) |
| Bộ quái màn 5 | P5 | P5 + P5 + cung + khiên + khiên | P5 cho Dễ 82%; mọi id thứ sáu đơn lẻ (khiên, giáo, chiến xa) đẩy Thường lên 86–88%, thêm cung làm sập (Thường 28%). Trộn cung với khiên ra 89 / 71 / 38% |
| Bộ quái màn 8 | P5 | P6 | Thường 81% với P5 |
| Bộ quái màn 9 | P6 + giao + cung + cung + khiên + phù thủy | thêm một cung | Thường 90%, Khó 62% với bộ cũ |
| `DIFFICULTY` | không đổi | không đổi | chỉnh Dễ làm màn 1 (không thẻ) lệch khỏi dải |

Màn 1-6 đổi sang Sông ở đợt settings-drops-river (đã gộp); mọi số trên chạy sau khi gộp. Bảng 100
seed nằm trọn trong dải; Khó màn 6 25% đứng sát mép dưới.

**Seed giữ riêng 101–200** (chạy một lần sau khi chỉnh xong, không chỉnh theo nó; bot giá trị, offer
theo seed, dữ liệu cuối):

| Màn | Dễ | Thường | Khó |
| --- | --- | --- | --- |
| c1s1 | 81% | 61% | 25% |
| c1s2 | 96% | 87% | 45% |
| c1s3 | 90% | 71% | 33% |
| c1s4 | 87% | 70% | 31% |
| c1s5 | 87% | 70% | 35% |
| c1s6 | 83% | 70% | 22% |
| c1s7 | 93% | 83% | 46% |
| c1s8 | 93% | 81% | 47% |
| c1s9 | 88% | 65% | 22% |
| c1s10 | 92% | 73% | 32% |

Dễ 81–96%, Thường 61–87%, Khó 22–47%. **8 ô ra ngoài dải** (Dễ màn 1, 6; Thường màn 2, 7, 8; Khó
màn 6, 9 — dưới hoặc trên mép 1–7 điểm). Màn 1 không có thẻ và không có số nào đổi từ lần 3, vậy mà
lệch 5 điểm Dễ so với seed 1–100: sai số giữa hai bộ 100 seed cỡ ±5–7 điểm mỗi ô, nên dải 12–20 điểm
được chỉnh trên một bộ seed sẽ thường xuyên chạm mép ở bộ khác. Chỉnh thêm trên seed 1–100 là đuổi
theo nhiễu; số thật phải đến từ chơi thử.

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
- **Tỷ lệ thắng rất nhạy với chuỗi thẻ**: cùng dữ liệu, một seed thẻ cố định khác lệch tới 40 điểm.
  Vì thế offer đi theo seed trận; 100 seed vẫn để sai số chuẩn ~4–5 điểm mỗi ô.
- **Bot không dùng thẻ hồi chiêu kỹ năng đúng giá trị**: bot chỉ tung skill khi có ≥ 3 quái, nên
  hồi chiêu kỹ năng ít khi là thứ chặn nó.

## Chương 2

`pnpm sim 100 --chapter 2`, cùng bot và cùng dải với chương 1, trên sim của đợt thẻ (thẻ bốc
theo seed trận, `hpAtkPerStage = 0.053`). Profile kỳ vọng đi theo vị trí chiến dịch (thắng mọi màn
trước ở Thường, nhận Hai Bà Trưng khi thắng 1-10); bot vẫn chơi **Thánh Gióng**
(`docs/specs/chapter-2/design.md` §3). Cột Level là cấp của Gióng. Gate: `pnpm test:balance`
(`src/sim/balance/chapter2-stage-*.test.ts`), 30/30 xanh; thêm sàn Hai Bà Trưng (`chapter2-haibatrung-*`, Thường ≥ 45% ở 2-1/2-5/2-10, 40 seed), 3/3 xanh. Bot chỉ nâng cấp và chọn thẻ cho anh hùng nó đem ra trận.

| Stage | Terrain | Level | Easy | Normal | Hard | Timeouts |
| --- | --- | --- | --- | --- | --- | --- |
| c2s1 | village | 17 | 89% | 72% | 44% | 0 |
| c2s2 | plain | 18 | 91% | 68% | 32% | 0 |
| c2s3 | mountain | 19 | 90% | 71% | 41% | 0 |
| c2s4 | river | 20 | 85% | 67% | 41% | 0 |
| c2s5 | plain | 20 | 87% | 66% | 35% | 0 |
| c2s6 | mountain | 20 | 88% | 74% | 46% | 0 |
| c2s7 | village | 20 | 90% | 67% | 31% | 0 |
| c2s8 | river | 20 | 88% | 67% | 34% | 0 |
| c2s9 | mountain | 20 | 90% | 67% | 33% | 0 |
| c2s10 | plain | 20 | 88% | 68% | 36% | 0 |

Lần 5 (unit-roles, sau review): 200 seed mỗi ô, cấp quái 11…20 (mỗi màn +1) thay ×1,25 mỗi chương (ADR-0012).
**Đã chỉnh (lần 4):** chỉ bộ quái `POOLS` trong `src/content/chapter2/stages.ts` (dò từng id một quanh
một đạo quân gốc). Từ lần 5 cấp quái thay `CHAPTER_SCALING` (xem mục Lần 5).

**Bảng này chưa nói:**
- **Gióng chạm cấp 20 từ 2-4**, lính cũng sát trần; từ giữa chương người chơi chỉ còn mạnh lên nhờ
  thẻ và đồ. Quái vẫn +5,3%/màn, nên các màn cuối cân nhờ bộ quái nhẹ dần chứ không nhờ người chơi
  mạnh lên. Chương 3 sẽ chạm vấn đề này nặng hơn (ADR-0009, điều kiện xem lại).
- **Hai Bà Trưng không được đo**: cùng profile, bà thắng ít hơn Gióng nhiều (Hịch Mê Linh chỉ
  tăng công lính, không dọn đám đông). Cần chơi thử rồi mới chỉnh kỹ năng.
- Tỷ lệ rất nhạy với một id trong bộ quái (lâu thuyền `han_thuy` và cung nỏ `han_no` dịch 10–30
  điểm); coi các bộ quái là đã dò, không phải đã thiết kế.