# Chương 1 · Mô phỏng cân bằng

> **Trả lời:** Với dữ liệu hiện tại, người chơi bình thường thắng từng màn chương 1–7 bao nhiêu phần trăm?
> **Cập nhật:** 2026-12-21 · lần 10: chương 7 sau trần cấp, cấp 30 và uy lực quái (chapter-7 §5, ADR-0018)
> **Chạy lại:** `pnpm sim 200 [--chapter N]` (seed của cổng; mặc định 100 seed mỗi ô, mỗi màn chạy ở một tiến trình con; 200 seed: chương 1 ~11 phút, chương 2 ~13, chương 3 ~16, chương 4 ~4, chương 5 ~5; lần 9, ba chương 4–6 chạy song song: ~12 phút mỗi chương; chương 7 ~7 phút) · `pnpm sim 50 normal` để xem nhanh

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

Lần 6 (trần cấp 30, profile tiêu vàng tới cấp 30): `pnpm sim 200 --chapter 1` ra **đúng từng ô** bảng trên.
Trong chương 1 Gióng chưa chạm cấp 20 nên trần mới không đổi gì; dữ liệu chương 1 không đụng tới.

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

### Lần 10 · chương 7 sau trần cấp (chapter-7 §5, ADR-0018, FR-70, FR-72)

**Khởi điểm.** Mọi màn cấp Thường 30, `enemyPower` 1,00 → 1,14, bộ quái khởi điểm của Task 4 (200 seed,
Dễ/Thường/Khó): 7-1 92/77/6, 7-2 100/90/47, 7-3 90/65/24, 7-4 96/82/47, 7-5 84/62/17, 7-6 78/36/9,
7-7 98/90/38, 7-8 56/22/2, 7-9 89/63/21 (1 hết giờ), 7-10 75/42/12. Răng cưa: 7-2, 7-4, 7-7 quá dễ;
hai màn sông 7-6, 7-8 và trùm 7-10 quá khó. `enemyPower` phải không giảm, nên không sửa được răng
cưa; mảng giữ nguyên khởi điểm và núm là bộ quái.

**Bộ chỉ có cung là một vách ở cấp 30.** 7-1 `[giáo, cung ×4]`: Thường/Khó 72/5 (100 seed). Đổi dáng
cung không mở được khoảng Thường–Khó (100 seed, Dễ/Thường/Khó): máu/công 110/16 100/55/9, 130/14
100/94/16, 150/12 100/99/36, 120/13 100/99/51. Tầm cung là vách (100 seed): 150 100/100/71, 160
100/99/26, 165 100/95/8, 190 40/18/0. Thêm giáo làm dễ và hẹp khoảng lại: `[giáo ×2, cung ×4]`
Thường/Khó 95/25, `[giáo ×3, cung ×4]` 100/99/48, `[giáo ×4, cung ×4]` 100/100/71 (100 seed). Chỉ số
cung giữ nguyên (như `tong_no`).

**Lầu tên là núm "khó".** Một lầu tên qua `EXTRA` kéo cả ba độ khó xuống, Khó ít hơn khi bộ có
nhiều giáo. 7-1 `[giáo ×4, cung ×4]` + `EXTRA [lầu tên]`, 200 seed, theo công lầu tên: 12 98/83/30,
14 96,5/74,5/27, 15 95/72,5/25,5, 16 93,5/66/22, 18 89/62/19. Với `[giáo ×5, cung ×4]`: 15
97,5/82,5/34,5, 17 96,5/80/33, 18 92,5/76,5/29,5, **19 91,5/71/29,5**, 20 88/68/25. Chọn
`annam_lauten` công 12 → 19 (chỉ id chương 7; `tong_sangno` không đổi). Thử máu 300 cho 96/76,5/26,5
nhưng 1 hết giờ ở Dễ.

**Lầu tên trong bộ gốc thì quá nặng.** Với công 19 và bộ khởi điểm, các màn có lầu tên trong bộ gốc
(tức ba bản) rơi xuống (200 seed): 7-5 43,5/24,5/3, 7-6 33/13/1,5, 7-8 20,5/8/0,5, 7-9 50/26,5/7,
7-10 31,5/13/2. 7-9 cùng bộ `[cung ×4, giáp sĩ, kỵ ×2, trống]`: lầu tên trong bộ gốc 50/26,5/7, một
bản qua `EXTRA` (thêm một cung) 91/75/37. Vì thế không màn nào có lầu tên trong bộ gốc; mỗi màn
đúng một bản qua `EXTRA` (7-7 hai). Khác thiết kế §3 (lầu tên trong bộ gốc từ 7-5).

**Kỵ làm phẳng đường cong, nhưng 7-1 không có kỵ.** Bộ 6-9 dịch sang 7-1 `[cung ×4, giáp sĩ, kỵ ×2,
lầu tên]` cho 88,5/70/35 (1 hết giờ, 200 seed): khoảng Dễ–Khó hẹp nhất đã đo. Thứ tự ra quân của §3
(kỵ từ 7-4, `chapter7.test.ts` ghim) giữ nguyên, nên 7-1 dùng giáo thay kỵ.

**Bộ chốt** (bộ gốc + `EXTRA`; G giáo, C cung, S giáp sĩ, T trống, K kỵ, L lầu tên):

| Màn | Bộ gốc | `EXTRA` |
| --- | --- | --- |
| 7-1 | G×5 C×4 | L |
| 7-2 | G×2 C×4 | S L G |
| 7-3 | G×4 C×5 T | S L |
| 7-4 | G×3 C×4 T | S K L |
| 7-5 | C×5 S K T | L |
| 7-6 | G×3 C×4 S K | L T |
| 7-7 | G×2 C×4 S K T | L L |
| 7-8 | G×4 C×4 S K | L |
| 7-9 | C×4 S K×2 T | L C |
| 7-10 | G C×4 S K×2 | T L |

Một vài bộ dò có hết giờ ở seed 1…200 (7-3 `[G×4 C×4 T]` + `[S L]`: 1 ở Thường; 7-9 `[C×4 S K×2 T]` +
`[L G]`: 1 ở Dễ); bộ chốt có 0. Vẫn là chọn bộ, như chương 5.

**`enemyPower`:** giữ khởi điểm 1,00 / 1,02 / 1,03 / 1,05 / 1,06 / 1,08 / 1,09 / 1,11 / 1,12 / 1,14.
**Vàng, lính ★, anh hùng:** không đổi. **`giftLevel`:** Gióng ở 30 khi tới 7-1 (cột Level), quà
Phùng Hưng 30.

**Sàn** (Thường, 40 seed, bot để dành cho lính ★): Phùng Hưng 100 / 100 / 100% ở 7-1 / 7-5 / 7-10.

**Chương 1–6:** không đổi dữ liệu. Cổng đầy đủ `pnpm test:balance` (2026-12-21) xanh: 88 file,
228 test, khoảng 25 phút. Bảy chương ở seed 1…200 trong dải, 0 hết giờ; sáu sàn giữ được.

### Lần 9 · chương 4–6 trên đường cấp dồn (chapter-6 §5, ADR-0017, FR-67)

**Vì sao cân lại.** ADR-0017 dồn cấp chương 4 về 18→25 và chương 5 về 22→28 để chương 6 có chỗ
25→30 dưới trần 30. Với bộ quái lần 8, hai chương này quá dễ (Task 4, 200 seed: Thường 81–94%, Khó
46–72% từ 4-4 và ở cả chương 5), và chương 6 với bộ khởi điểm cũng vậy (100 seed: Thường 96–100%
ở 6-3…6-8, có 1 hết giờ ở 6-8). Cấp chương 6 đã chạm trần nên chỉ còn bộ quái, `EXTRA` và chỉ số.

**Quân cận chiến làm màn dễ hơn.** Dò 100 seed (Thường / Khó), mỗi lần đổi một id:

| Thử | Thường | Khó |
| --- | --- | --- |
| 6-3 cấp 26 `[giáo, nỏ ×4]` (nỏ cũ) | 58 | 7 |
| 6-3 như trên + khiên trong bộ gốc `[giáo, nỏ ×4, khiên]` | 100 | 66 |
| 6-1 cấp 25 `[giáo, nỏ ×3, kỵ]` | 100 | 88 |
| 6-4 cấp 27 `[nỏ ×4]` + `EXTRA` khiên, kỵ (nỏ mới) | 79 | 45 |
| 6-4 như trên + giáo trong bộ gốc | 97 | 72 |
| 5-1 cấp 22 `[giáo, trống, hỏa thương ×4]` | 83 | 43 |
| 5-1 `[giáo, trống, hỏa thương ×5]`, 200 seed | 77,5 | 33,5 |
| 5-1 `[giáo, trống ×2, hỏa thương ×5]`, 200 seed | 95,5 | 70,5 |

Vì thế từ 4-4, 5-4 và 6-3, khiên và kỵ vào chủ yếu qua `EXTRA` (một bản mỗi lần ghi), bộ gốc dồn
quân đánh xa. Ngoại lệ: ở chương 5, giáo không làm dễ đi (5-2 `[giáo, trống, hỏa thương ×3]` 71/34
so với `[trống, hỏa thương ×3]` 80/41), và bỏ trống thì Dễ lên 100% (5-1 `[giáo, hỏa thương ×5]`:
100/77,5/19, 200 seed), nên trống ở lại mọi bộ chương 5.

**Chỉ số `tong_no`** (máu 48 → 90, công 22 → 18, còn lại như `minh_hoathuong`). Với chỉ số cũ, tỷ
lệ nỏ là một vách: 6-1 cấp 25 `[giáo ×2, nỏ ×3]` 98/55, `[giáo, nỏ ×3]` 84/20, `[giáo, nỏ ×4]`
69/12. Công nỏ cũng là vách: `[giáo, nỏ ×4]` công 20 / 22 / 24 cho 87/53, 69/12, 24/5. Thử dáng nỏ
(cùng bộ `[giáo, nỏ ×4]`): máu 70 công 20: 67/23; công 29 mỗi 2200 ms: 61/23; tầm 150: 99/59 (vách
như lần 8); tốc 50: 50/3; **máu 90 công 18: 66/34**; máu 110 công 16: 92/49. Nỏ chắc hơn, bắn nhẹ
hơn làm khoảng Thường–Khó hẹp lại (các số trong đoạn này: 100 seed, Thường/Khó), nên chọn máu 90 công 18.

**Sàng nỏ từ 6-2.** Màn chỉ có nỏ (và giáo, thuyền, khiên) cho Dễ 99% khi Thường đã vào dải (200
seed: 6-2 `[giáo, nỏ ×4]` + `EXTRA [thuyền ×2, nỏ]` 99/74/29; 6-3 `[nỏ ×5]` + `EXTRA [khiên, giáo ×2]`
99,5/73,5/36,5; 6-4 `[nỏ ×5]` + `EXTRA [khiên, kỵ]` 99/73,5/28). Một sàng nỏ qua `EXTRA` kéo Dễ xuống
(6-2 `[giáo ×2, nỏ ×4]` + `EXTRA [thuyền ×2, sàng nỏ]` 96/66/26,5; số Dễ/Thường/Khó). 6-5 (đồng bằng, cấp 28) không có
sàng nỏ trong bộ gốc thì không xuống: `[nỏ ×4]` + `EXTRA [khiên, kỵ]` Thường/Khó 100/76; cấp 30 thì
90/68 (100 seed). Khác thiết kế §3 (sàng nỏ từ 6-6); test `chapter6.test.ts` ghim 6-2.

**Cấp:** chỉ 5-4 đổi (24 → 23). Ở 24 không bộ nào giữ được Thường ≤ 80% với Khó ≥ 25% (200 seed:
`[giáo, trống, hỏa thương ×4]` + `EXTRA [kỵ, khiên]` 95/75/22,5; thêm giáo 92,5/82/32,5); ở 23
`[giáo, trống, hỏa thương ×5]` + `EXTRA [kỵ, khiên, giáo]` 88,5/73,5/42. Base 23 có độ lệch Dễ/Khó ±3,
base 24 trở lên ±4 (`round(base × 0,15)`), nên ở 24 khoảng ba độ khó rộng hơn.

**Hết giờ chương 5.** Luật lần 8 giữ: khiên mây tối đa một bản trong bộ gốc. Thêm: từ 5-8 có một pháo
thứ tư qua `EXTRA`. Vài bộ dò có 1–2 hết giờ ở seed 1…200 (`[trống, hỏa thương ×3, kỵ ×4, pháo]` +
`EXTRA [pháo, kỵ]` ở 5-8: 2; + `EXTRA [pháo, hỏa thương]`: 1); bộ chốt có 0. Vẫn là chọn bộ, không phải
sửa cơ chế.

**Vàng:** không đổi ở cả ba chương. **`giftLevel`:** Gióng ở cấp 26 khi tới 4-1, 28 khi tới 5-1, 30
khi tới 6-1 (cột Level dưới đây), nên quà chương 4 / 5 / 6 là 26 / 28 / 30.

**Sàn** (Thường, 40 seed, bot để dành cho lính ★): Ngô Quyền 100 / 100 / 100% ở 4-1 / 4-5 / 4-10;
Quang Trung 100 / 100 / 80% ở 5-1 / 5-5 / 5-10; Lý Thường Kiệt 100 / 100 / 100% ở 6-1 / 6-5 / 6-10.

**Chương 1–3:** không đổi dữ liệu. Cổng đầy đủ `pnpm test:balance` (2026-12-21) xanh: 75 file,
195 test, khoảng 22 phút. Sáu chương ở seed 1…200 trong dải, 0 hết giờ; năm sàn giữ được.

### Lần 8 · chương 4–5, quân địch đánh xa (chapters-4-5 §6, phán quyết owner 2026-12-21)

**Vì sao đổi quân địch.** Với bộ quái của bản nội dung, chương 4 là 100% ở mọi ô. Dò trong luật
được phép (cấp, bộ quái, `EXTRA`, quota) không kéo xuống. Số dưới đây là 100 seed, Thường / Khó:

| Thử | Thường | Khó |
| --- | --- | --- |
| 4-1 chỉ Nam Hán `[thủy, thủy, trống]` ở cấp 19 / 22 / 25 / 28 | 100 | 100 |
| như trên, cấp 30 | 99 (1 hết giờ) | 97 (3 hết giờ) |
| 4-1 cấp 19, quota ×2 / ×3 | 100 | 100 |
| 4-1 cấp 19, toàn thuyền chiến cũ (khiên, `cleave`) | 100 | 100 |
| 4-8 cấp 30 `[kỵ cung ×2, thiết kỵ, khiên, thuyền]` | 100 | 99 |
| để so: 4-1 cấp 19 bộ 3-1 (`luong_*` có cung) | 98 | 84 |
| để so: 4-1 cấp 19 toàn `luong_cung` (tầm 170) | 1 | 0 |
| để so: 3-1 bỏ cung `[giáo, giáo, thầy tướng]` | 100 | 100 |

Profile kỳ vọng đến chương 4 dọn sạch quân cận chiến ở mọi cấp; mối đe dọa ở chương 2–3 là cung nỏ
tầm 170 và máy bắn đá. Owner cho đổi quân địch chương 4–5 (thiết kế §6.5):

| Quân | Trước | Sau | Vì sao |
| --- | --- | --- | --- |
| `namhan_thuyen` | khiên, máu 367, công 12,2/1400 ms, tầm 40, `cleave`; từ 4-2 | cung, máu 120, công 14/1100 ms, tầm 170, tốc 40, `volley`; từ 4-1; giá 34 | Nam Hán cần một quân đánh xa ngay 4-1; nỏ của `han_no` trên thuyền chậm. 4-1 cấp 18 `[thủy, trống, thuyền]`: 91/69 (Thường/Khó 100 seed); `[thủy, trống, thuyền ×2]`: 64/26; toàn thuyền: 3/0 |
| `nguyen_kycung` | công 12, tầm 140 | công 14, tầm 170 (cung của `luong_cung`) | tầm 140 gần như không đe dọa (4-8 cấp 30 toàn kỵ cung: 94/77) |
| `minh_hoathuong` | tầm 130 | tầm 170 | 5-1 cấp 25 toàn hỏa thương tầm 130: Thường 100, Khó 76 |
| `tayson_vong` (lính ★ Quang Trung) | tầm 35 | tầm 60 | sàn Quang Trung (dưới) |

**Tầm không phải núm mềm.** Tướng trống `namhan_trong` tầm 150 / 170 đưa 4-1 xuống 4/1 và 1/1
(vách đá, không dùng). Kỵ cung tầm 170 / 200 ở 4-8 cấp 24: 100/98 và 99/94. Kỵ cung công 16 / 18:
96/82 và 87/72. Núm dùng là **tỷ lệ quân đánh xa trong bộ** cộng cấp màn.

**Cấp chương 4** (18, 19, 19, 24, 24, 26, 26, 26, 28, 28): 4-4 cấp 23 có Khó 49–54, cấp 24 thì
72/39 (Thường/Khó, 200 seed). 4-6 là đồng bằng, sân của Gióng (+15%); dưới cấp 26 Dễ 96–100. Cấp 25
bộ cũ: 98/76/53 (Dễ/Thường/Khó). Cấp 26 thêm một thuyền: 94/74/33.

**Hết giờ chương 5** (bản nội dung: tới 44/200 ở Khó từ 5-5). Bộ cuối không có hết giờ nào ở seed
1…200. Khiên mây có tối đa một bản trong mỗi bộ gốc (bản nội dung để hai ở 5-7…5-10). Pháo vào qua
`EXTRA` một lần ở 5-5…5-7, và một bản trong bộ gốc từ 5-8. Hết giờ còn sót không có lý do đơn lẻ: một
trận 5-9 hết giờ là giằng co sát thua (nhà ta còn 120 máu, nhà địch còn nguyên). Pháo tốc 36 hay tầm
260 không xóa được nó (5-9, 200 seed: vẫn 1–3 hết giờ). Hạ phản đòn khiên mây về [0,1; 0,2] cũng
không xóa được (5-5). Vì thế chọn bộ có 0 hết giờ ở 200 seed: 5-9 lên cấp 29 với bộ cũ. Pháo giữ tầm
280, tốc 30.

**Sàn Quang Trung** (Thường, 40 seed, để dành cho lính ★): khi `tayson_vong` có tầm 35, sàn là
18 / 0 / 0% ở 5-1 / 5-5 / 5-10. Ở 5-5 không thử nào nhích được nó: `than_toc` 1,0 / 8 s (0%), đổi
`than_toc` thành đòn sát thương 120 (13%), voi giá 60 hay 45 với máu theo giá (0%), voi chỉ số ×2
(5%), vọng chỉ số ×2 (3%), vọng `cleave` (0%). Tầm 50 / 55 / 58 / 59: 0%. Tầm 60: 98%, tầm 70: 98%.
Gióng cùng bot ở 5-5 đạt 90%. Bậc nằm đúng ở `BARRIER_OFFSET` (60): lính ta dừng ở rào chắn, cách cổng
địch 60 px, nên lính tầm < 60 không chạm được quái đứng ở cổng (cung, pháo). Tầm tướng trống địch gần
như không đổi kết quả (vọng 35 / trống 30: 8%; vọng 50 / trống 45: 10%; vọng 60 / trống 70: 98%). Đổi tầm 35 → 60 theo điều khoản sàn của plan Task 9 (vẫn `melee`, đánh bằng đòn
khiêng); sàn là 95 / 98 / 95%. Test ghim `tayson_vong.range ≥ BARRIER_OFFSET`.

**Sàn Ngô Quyền** (Thường, 40 seed): 100 / 100 / 100% ở 4-1 / 4-5 / 4-10. Cọc Bạch Đằng và lính ★
giữ nguyên.

**`giftLevel`:** Gióng ở cấp 26 khi tới 4-1 và 28 khi tới 5-1 (cột Level, bảng chương 4–5). Profile
chạm 30 từ 5-6.

**Vàng:** giữ như bản nội dung (4: 1250…1500, 5: 1550…1800), mọi ô vào dải với nó.

**Chương 1–3:** không đổi dữ liệu. Profile tới 3-10 không phụ thuộc chương 4–5. Cổng đầy đủ
`pnpm test:balance` (2026-12-21) xanh: 62 file, 162 test. Năm chương ở seed 1…200 trong dải, 0 hết giờ;
bốn sàn (Hai Bà Trưng, Lý Bí, Ngô Quyền, Quang Trung) giữ được.

### Lần 7 · sàn anh hùng để dành cho lính ★ (chapters-4-5 §2.3)

**Luật bot mới** (`src/sim/bot.ts`, `BotOptions.saveForStar`): khi bật, bot để dành năng lượng cho lính ★
đắt nhất của anh hùng đang chơi (hòa giá: lính đứng trước trong `uniqueUnitIds`) lúc lính đó hết hồi
chiêu và không có quái trong `BOT.dangerRange` = 400 px tính từ nhà ta; ngoài lúc đó gọi lính đắt
nhất đủ tiền như cũ. **Chỉ sàn anh hùng bật** (`describeHeroFloor`); bảng màn (`describeStageBalance`,
`pnpm sim`) chơi Gióng với bot cũ.

**Vì sao chỉ sàn:** bật cho mọi trận thì chương 1 sập. Lính ★ đắt nhất của Gióng là ngựa sắt (50) mà
profile kỳ vọng để **cấp 1 suốt chương** (giá cấp của nó không bao giờ rẻ nhất), nên bot ôm năng lượng
chờ một con ngựa cấp 1 thay vì gọi đội tre/dân binh đã lên cấp. Chương 1, 200 seed, bot để dành cho
mọi trận (không giữ, ngưỡng dừng của owner):

| Màn | Dễ trước → sau | Thường trước → sau | Khó trước → sau |
| --- | --- | --- | --- |
| c1s1 | 88 → 79 | 68 → 44 | 39 → 8 |
| c1s2 | 93 → 94 | 68 → 56 | 29 → 15 |
| c1s3 | 95 → 76 | 73 → 40 | 34 → 5 |
| c1s4 | 94 → 86 | 65 → 53 | 33 → 10 |
| c1s5 | 93 → 64 | 67 → 23 | 32 → 4 |
| c1s6 | 90 → 43 | 66 → 11 | 33 → 1 |
| c1s7 | 90 → 41 | 71 → 10 | 34 → 2 |
| c1s8 | 93 → 42 | 71 → 14 | 35 → 0 |
| c1s9 | 93 → 74 | 71 → 34 | 43 → 8 |
| c1s10 | 90 → 37 | 73 → 17 | 47 → 3 |

`dangerRange` không phải nút: Thường c1s1/c1s6/c1s10 (100 seed) là 42/9/13% ở 400, 42/10/13% ở 800,
43/13/13% ở 1200; chỉ khi bot không bao giờ để dành (99999) mới về 65/68/69%.

**Bảng màn chương 1–3:** `pnpm sim 200 --chapter 1|2|3` trước và sau đổi bot ra **đúng từng ô** bảng
lần 6 (bảng màn không bật để dành). Không ô nào trôi, không chỉnh bộ quái.

**Sàn anh hùng** (Thường, 40 seed, Vạn Xuân 400 / 120 / 40 / 9 s):

| Sàn | Bot cũ | Để dành cho lính ★ |
| --- | --- | --- |
| Hai Bà Trưng 2-1 · 2-5 · 2-10 | 90% · 87,5% · 75% | 100% · 100% · 97,5% |
| Lý Bí 3-1 · 3-5 · 3-10 | 97,5% · 95% · 67,5% | 100% · 97,5% · **45%** |

**Vạn Xuân không hạ được.** Lính ★ đắt nhất của Lý Bí hòa giá 45: quân Vạn Xuân (khiên, công 0) và nỏ
thành; luật hòa giá chọn quân Vạn Xuân (đứng trước). Bot để dành cho một lính chặn không đánh nên 3-10
tụt về đúng sàn. Thử theo thứ tự thiết kế ở 3-10 (Thường, 40 seed, để dành): sát thương 375 → 12,5%,
350 → 7,5%, 250 → 10%, 150 → 0%, 40 → 0%; giữ 400 mà bán kính 110 hay 100 → 35%. `dangerRange` 200 /
800 / 1200 ở 400: 45 / 45 / 47,5%. Mức yếu nhất còn giữ sàn là **mức hiện tại** (400, 120, 40, 9 s), nên
giữ nguyên.

Để so (không áp dụng, chỉ thử): nếu bot để dành cho **nỏ thành** (đặt tạm giá 46), Lý Bí thắng 100% ở
3-1/3-5/3-10 ngay cả với Vạn Xuân giữ chỗ cũ (40, bán kính 60, 45, 13 s) và với 250 / 120 / 40 / 9 s.
Hai lính ★ của Lý Bí lệch nhau rất xa dưới bot này: quân Vạn Xuân gần như vô dụng, nỏ thành thắng chắc.
Đó là việc cân lính ★ chương 3, chưa làm (backlog §Nợ).

### Lần 6 · trần cấp 30, chương 2 chia lại, chương 3 (chapter-3, ADR-0015)

Đổi luật (`docs/specs/chapter-3/design.md` §2): `LEVEL.max` 30, profile kỳ vọng tiêu vàng nâng cấp
tới 30, cấp quái chia theo quy tắc chồng chương (ADR-0015, `src/content/levels.test.ts`). Tất cả số
dưới đây là 200 seed (seed 1…200, đúng cổng), trừ sàn anh hùng (40 seed).

**Profile kỳ vọng không tính đồ rơi.** `expectedSpendAt` mở `newProfile` và chỉ mua lính, cấp anh
hùng, cấp lính và nhận thẻ; không có gear, không có vật phẩm hay kỹ năng chung trong ô. Đồ rơi mọi
màn (ADR-0016) vì vậy là phần người chơi thật mạnh hơn bot, giống vàng nhiệm vụ.

**Chương 1:** không đổi (xem bảng trên). Ngưỡng dừng của owner (§2: ô chương 1 rời dải thì dừng) không chạm.

**Chương 2, trước:** cấp 7…16 của Task 7, profile cấp 30: Gióng 17…24, Thường 2-1…2-6 là
98/99/99/98/97/92% (Dễ 98–100, Khó 73–92), 2-7…2-10 trong dải nhưng 2-8 Khó 59%. Cấp đầu chương
chỉ được 6…8 (giữa chương 1 là 7), nên 2-1 cân bằng bộ quái, còn từ 2-2 cấp nhảy lên.

| Dữ liệu chương 2 | Trước | Sau | Vì sao |
| --- | --- | --- | --- |
| `LEVELS` | 7…16, mỗi màn +1 | 8, 12, 13, 14, 14, 14, 14, 15, 15, 16 | 2-1 là trần quy tắc (8); 2-2…2-6 cần 12–14 để Thường về ~70% |
| `EXTRA` 2-1 | — | 2 nỏ `han_no` | ở cấp 8 bộ gốc vẫn 92% Thường; +1 nỏ: 98/79/61, +2: 92/66/37 (100 seed) |
| `EXTRA` 2-7 | 3 nỏ | 2 nỏ | ở cấp 14, 3 nỏ ra Thường 63%; 2 nỏ: 94/75/46 |
| `LEVELS` 2-8 | 14 | 15 | Khó 57% ở cấp 14; cấp 15: 90/66/46 (100 seed) |

Cấp 2-5 (giữa chương 2) là 14, nên chương 3 mở ở 13…15.

**Chương 3, trước** (cấp chỗ giữ chỗ dời lên 14/15, giftLevel 24): 3-1 94% Thường; **từ 3-2 trở đi
0–1%** ở mọi đường cấp thử (14…23). Thủ phạm là máy bắn đá `luong_mayda`: một con trong bộ (×3) là
đủ thua. Bot giữ anh hùng sát lính đầu, nên đòn lan của máy bắn đá luôn trúng anh hùng, và kỹ năng
cấp `cleave` (2–3 mục tiêu) nhân đòn lan đó lên 2–3 lần. Gióng tụt dưới 30% máu, lui về nhà và không
ra lại. Bỏ lan (giữ cleave) vẫn 4%; công 5 vẫn 26%; đổi `cleave` sang hất lùi + công 12: 33% (ở 3-2
cấp 14, 100 seed), rồi cân bằng bộ quái.

| Dữ liệu chương 3 | Trước | Sau | Vì sao |
| --- | --- | --- | --- |
| `luong_mayda` kỹ năng cấp | `may_bac_da` cleave 2–3 | `da_vang` hất lùi 30–50 | cleave × lan × anh hùng sát lính đầu = thua chắc (trên) |
| `luong_mayda` công | 26 | 12 | hất lùi + 26: 1%, + 12: 33% (3-2, cấp 14) |
| Máy bắn đá trong bộ | ×3 từ 3-2 | qua `EXTRA` 1–2 lần ở 3-2…3-5 và 3-7; ×3 ở 3-6, 3-8, 3-10; ×3 + 1 ở 3-9 | thêm hay bớt một con dịch 15–30 điểm (3-7: ×3 ra 81/59/35, ×1 ra 99/94/85 ở cấp 17–18, 100 seed) |
| `LEVELS` | 11…20 (giữ chỗ) | 15, 15, 15, 17, 18, 18, 19, 19, 21, 21 | 3-1 = giữa chương 2 + 1; Gióng 24…26 suốt chương |
| `POOLS`/`EXTRA` | giữ chỗ | xem `src/content/chapter3/stages.ts` | dò từng màn; bộ nhiều khiên nén dải Dễ–Khó và sinh hết giờ (bot lui anh hùng, hai bên giằng co tới 600 s), nên 3-7…3-9 thêm giáo |
| `giftLevel` | 17 (giữ chỗ) | **24** | cấp Gióng trong profile kỳ vọng khi tới 3-1 (cột Level bảng chương 3) |
| `GOLD` | 950…1200 | giữ nguyên | tăng dần, màn đầu trên 2-10 (900); với nó dân binh của profile lên 17 → 23 trong chương |
| Mai Thúc Loan `price` | 3000 | giữ nguyên | ≈ 2,5 × vàng 3-10 (1200), như Sơn Tinh 1500 ≈ 2,5 × 600 và Bà Triệu 2500 ≈ 2,8 × 900 |
| Vạn Xuân | 45 năng lượng, hồi 13 s, sát thương 40, bán kính 60 | 40, 9 s, **400**, **120** | sàn Lý Bí (dưới) |

**Sàn Lý Bí** (Thường ≥ 45%, 40 seed, chương 3 chơi Lý Bí từ 3-1): với Vạn Xuân giữ chỗ là
**5% / 0% / 2,5%** ở 3-1 / 3-5 / 3-10. Lý do không nằm ở chỉ số anh hùng (công 34–40, máu 900: 3-10
vẫn 7,5–10%) mà ở bot: bot luôn gọi lính rẻ nhất có thể ngay khi đủ năng lượng. Với Gióng đó là đội
tre (15, cleave, lính ★ của Gióng); với Lý Bí đội tre và ngựa sắt rời đội hình, nên bot chỉ gọi dân
binh (10 trận 3-10: 995 dân binh, 27 cung thủ, không một lính ★ nào). Vạn Xuân bán kính 60 gần như
không được tung (bot đòi 3 quái trong bán kính; một lần trong 80 s ở 3-1). Đã thử:

| Vạn Xuân: sát thương, bán kính, năng lượng, hồi | 3-1 | 3-5 | 3-10 |
| --- | --- | --- | --- |
| 40, 60, 45, 13 s (giữ chỗ) | 5% | 0% | 2,5% |
| 40, 120, 45, 13 s | 5% | 0% | 5% |
| 220, 60, 45, 13 s | 27,5% | 10% | 7,5% |
| 220, 120, 45, 13 s | 77,5% | 60% | 10% |
| 160, 120, 40, 9 s | 75% | 55% | 10% |
| 360, 120, 40, 9 s | 97,5% | 92,5% | 27,5% |
| **400, 120, 40, 9 s** | **97,5%** | **95%** | **67,5%** |
| 450, 120, 40, 9 s | 97,5% | 95% | 67,5% |
| 400, 100, 40, 9 s | 95% | 92,5% | 55% |
| 400, 120, 45, 13 s | 75% | 75% | 30% |
| 200 / 160, bán kính 200 / 260, 40, 9 s | 100% | 97,5% | 22,5–27,5%, 13–26 hết giờ |

3-10 nhảy bậc giữa 360 và 400, khoảng chỗ một đòn hạ máy bắn đá cấp 21 (180 máu × 2,2); 450 không
hơn, nên 400 không nằm ở mép bậc. Giảm máy bắn đá ở 3-10 cho Lý Bí qua được với 220 (một con qua
`EXTRA`: 65%) thì Gióng ở 3-10 lên 79–92,5% Thường ngay cả ở cấp 22–29: Gióng chỉ sợ máy bắn đá, Lý Bí
sợ cả máy bắn đá lẫn cấp. Nên giữ 3-10 cân cho Gióng và mạnh Vạn Xuân lên.

Sàn Hai Bà Trưng sau khi chia lại chương 2 (40 seed): 2-1 90% · 2-5 87,5% · 2-10 75%.

**Quyết định từ review Task 6:**
- **Chỉ số quái chương 3 so với chương 2:** giáo/cung/thầy tướng/kỵ/khiên Lương–Đường mạnh hơn
  bản Hán cùng giá 2–6%. Đã **đặt đúng bằng chỉ số Hán** (`han_kich`, `han_no`, `han_quansai`, `han_ky`,
  `han_khien`) thay vì tính lại giá: ADR-0012 để chỉ số gốc trung lập theo chương, bước chương nằm ở
  cấp màn; chênh 2–6% là một bước chương giấu trong chỉ số gốc. Máy bắn đá, đô úy, đô hộ không có
  bản Hán nên giữ (đô úy 600/20 giá 75 so với hiệu úy 567/19,2 giá 70 đã tính giá).
- **`lay_no_dong` nhắm `unitClass: "archer"`** (thiết kế §4.6 nói "lính tầm xa"): giữ. `ModTarget`
  chỉ có `unitClass`/`unitId`, không có vai (`role`); nhắm theo vai là đổi lõi, ngoài việc cân bằng.
  Lẫy nỏ là bộ phận của cung nỏ, nên dân phu khiêng đá (bộ binh ném đá) không hưởng là đúng nghĩa.
  Profile kỳ vọng không có gear, nên quyết định này không dịch số nào ở trên.
- **`nghia_binh_hoan_chau` vai `reach`** (thiết kế nói cận chiến): giữ. Không bảng nào cho bot chơi
  Mai Thúc Loan, nên cân bằng không cho lý do đổi; tầm 70 giống nữ binh, lính rẻ của Hai Bà Trưng
  (lần 5: ở tầm 30 sàn bà còn 25/0/0%).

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

`pnpm sim 200 --chapter 2` (lần 6), cùng bot và cùng dải với chương 1. Profile kỳ vọng đi theo vị
trí chiến dịch (thắng mọi màn trước ở Thường, nhận Hai Bà Trưng khi thắng 1-10); bot vẫn chơi
**Thánh Gióng** (`docs/specs/chapter-2/design.md` §3). Cột Level là cấp của Gióng. Gate: `pnpm test:balance`
(`src/sim/balance/chapter2-stage-*.test.ts`); thêm sàn Hai Bà Trưng (`chapter2-haibatrung-*`, Thường ≥ 45% ở 2-1/2-5/2-10, 40 seed). Bot chỉ nâng cấp và chọn thẻ cho anh hùng nó đem ra trận.

| Stage | Terrain | Cấp quái | Level | Easy | Normal | Hard | Timeouts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c2s1 | village | 8 | 17 | 90% | 66% | 40% | 0 |
| c2s2 | plain | 12 | 18 | 91% | 68% | 32% | 0 |
| c2s3 | mountain | 13 | 19 | 90% | 71% | 41% | 0 |
| c2s4 | river | 14 | 20 | 85% | 67% | 41% | 0 |
| c2s5 | plain | 14 | 21 | 91% | 67% | 40% | 0 |
| c2s6 | mountain | 14 | 22 | 90% | 71% | 46% | 0 |
| c2s7 | village | 14 | 23 | 92% | 75% | 45% | 0 |
| c2s8 | river | 15 | 23 | 89% | 67% | 46% | 0 |
| c2s9 | mountain | 15 | 24 | 91% | 76% | 42% | 0 |
| c2s10 | plain | 16 | 24 | 89% | 73% | 44% | 0 |

Lần 6: cấp quái chia lại theo quy tắc chồng chương (ADR-0015), xem mục Lần 6. Lần 5: cấp 11…20 thay ×1,25 mỗi chương (ADR-0012).
**Đã chỉnh (lần 4):** chỉ bộ quái `POOLS` trong `src/content/chapter2/stages.ts` (dò từng id một quanh
một đạo quân gốc). Từ lần 5 cấp quái thay `CHAPTER_SCALING` (xem mục Lần 5).

**Bảng này chưa nói:**
- Lần 5 Gióng chạm trần 20 từ 2-4; lần 6 (trần 30) Gióng lên 17…24 trong chương và cấp quái 2-5…2-7
  đứng ở 14 vì profile mạnh lên kịp. Gióng 24 khi tới 3-1.
- Hai Bà Trưng chỉ được đo bằng sàn (trên), không bằng dải.
- Tỷ lệ rất nhạy với một id trong bộ quái (lâu thuyền `han_thuy` và cung nỏ `han_no` dịch 10–30
  điểm); coi các bộ quái là đã dò, không phải đã thiết kế.

## Chương 3

`pnpm sim 200 --chapter 3` (lần 6), cùng bot, cùng dải. Bot vẫn chơi **Thánh Gióng** (thiết kế
chương 3 §4.7); Lý Bí nhận ở 3-1 với `giftLevel` 24. Gate: `src/sim/balance/chapter3-stage-*.test.ts`
và sàn Lý Bí `chapter3-lybi-c3s{1,5,10}` (Thường ≥ 45%, 40 seed, bot để dành cho lính ★ từ lần 7):
100% / 97,5% / 45% (lần 6, bot cũ: 97,5% / 95% / 67,5%).

| Stage | Terrain | Cấp quái | Level | Easy | Normal | Hard | Timeouts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c3s1 | citadel | 15 | 24 | 91% | 76% | 45% | 0 |
| c3s2 | plain | 15 | 24 | 89% | 72% | 43% | 0 |
| c3s3 | village | 15 | 24 | 90% | 76% | 44% | 0 |
| c3s4 | mountain | 17 | 25 | 94% | 77% | 45% | 0 |
| c3s5 | citadel | 18 | 25 | 91% | 73% | 43% | 0 |
| c3s6 | plain | 18 | 25 | 92% | 73% | 48% | 0 |
| c3s7 | village | 19 | 26 | 88% | 73% | 48% | 0 |
| c3s8 | mountain | 19 | 26 | 89% | 74% | 45% | 0 |
| c3s9 | plain | 21 | 26 | 90% | 74% | 45% | 0 |
| c3s10 | citadel | 21 | 26 | 87% | 68% | 41% | 0 |

**Bảng này chưa nói:**
- **Lý Bí mạnh hơn Gióng nhiều** ở 3-1/3-5 (sàn 95–97,5% so với Gióng 73–76% Thường): Vạn Xuân 400
  là cái giá để bot, vốn chỉ spam dân binh, qua được 3-10. Người chơi thật có lính ★ và lũy dùng được;
  cần chơi thử rồi hạ Vạn Xuân nếu Lý Bí làm chương 3 quá dễ.
- **Máy bắn đá là nút nặng nhất chương**, nặng hơn cấp: Gióng ở 3-10 bớt máy bắn đá thì 79–92,5%
  Thường dù cấp 22–29.
- Mai Thúc Loan không có sàn và không được đo.
- Từ lần 7 sàn Lý Bí để dành cho lính ★, nhưng luật hòa giá chỉ gọi quân Vạn Xuân (khiên, công 0);
  nỏ thành chưa bao giờ được bot gọi, và khi được gọi thì Lý Bí thắng chắc (lần 7). Chỉ số lính ★
  chương 3 chưa cân.

## Chương 4

`pnpm sim 200 --chapter 4` (lần 9, cấp dồn theo ADR-0017), cùng bot, cùng dải. Bot vẫn chơi **Thánh Gióng**. Ngô Quyền được
tặng ở 4-1 với `giftLevel` 26. Cổng: `src/sim/balance/chapter4-stage-*.test.ts` và sàn Ngô Quyền
`chapter4-ngoquyen-c4s{1,5,10}` (Thường ≥ 45%, 40 seed, bot để dành cho lính ★): 100% / 100% / 100% (lần 9).

| Stage | Terrain | Cấp quái | Level | Easy | Normal | Hard | Timeouts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c4s1 | river | 18 | 26 | 92% | 70% | 39% | 0 |
| c4s2 | plain | 19 | 27 | 97% | 78% | 41% | 0 |
| c4s3 | village | 19 | 27 | 92% | 74% | 41% | 0 |
| c4s4 | mountain | 20 | 27 | 94% | 78% | 39% | 0 |
| c4s5 | river | 21 | 27 | 91% | 71% | 37% | 0 |
| c4s6 | plain | 22 | 28 | 97% | 76% | 35% | 0 |
| c4s7 | village | 23 | 28 | 91% | 76% | 33% | 0 |
| c4s8 | river | 24 | 28 | 94% | 74% | 34% | 0 |
| c4s9 | mountain | 25 | 28 | 96% | 72% | 36% | 0 |
| c4s10 | river | 25 | 28 | 93% | 72% | 28% | 0 |

**Bảng này chưa nói:**
- Tỷ lệ chạy theo **tỷ lệ quân đánh xa** (thuyền nỏ, kỵ cung) trong bộ, gần như không theo cấp. Bộ
  chỉ có cận chiến là 100% ở mọi cấp (lần 8).
- Ngô Quyền mạnh hơn Gióng nhiều (lần 9: sàn 100% so với Gióng 70–78% Thường). Trần Hưng Đạo không có sàn.
- Gióng chỉ lên 26 → 28 trong chương. Lần 8 bù bằng cấp quái (nhảy ở 4-4 và 4-6); từ lần 9 cấp chỉ còn
  18 → 25 (ADR-0017) và phần bù nằm ở bộ quái: khiên và thiết kỵ vào qua `EXTRA`.
- Dễ ở 4-2 và 4-6 (đồng bằng, sân của Gióng) là 97%, sát mép dải.

## Chương 5

`pnpm sim 200 --chapter 5` (lần 9, cấp dồn theo ADR-0017), cùng bot, cùng dải. Bot vẫn chơi **Thánh Gióng**. Quang Trung được
tặng ở 5-1 với `giftLevel` 28. Cổng: `src/sim/balance/chapter5-stage-*.test.ts` và sàn Quang Trung
`chapter5-quangtrung-c5s{1,5,10}` (Thường ≥ 45%, 40 seed, bot để dành cho lính ★): 100% / 100% / 80% (lần 9; lần 8: 95% / 98% / 95%).

| Stage | Terrain | Cấp quái | Level | Easy | Normal | Hard | Timeouts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c5s1 | plain | 22 | 28 | 96% | 73% | 32% | 0 |
| c5s2 | mountain | 22 | 29 | 86% | 67% | 36% | 0 |
| c5s3 | village | 23 | 29 | 92% | 77% | 38% | 0 |
| c5s4 | citadel | 23 | 29 | 89% | 74% | 42% | 0 |
| c5s5 | plain | 25 | 29 | 97% | 69% | 41% | 0 |
| c5s6 | mountain | 25 | 30 | 88% | 68% | 28% | 0 |
| c5s7 | village | 26 | 30 | 93% | 74% | 31% | 0 |
| c5s8 | citadel | 27 | 30 | 92% | 77% | 50% | 0 |
| c5s9 | mountain | 27 | 30 | 90% | 77% | 48% | 0 |
| c5s10 | plain | 28 | 30 | 91% | 69% | 41% | 0 |

**Bảng này chưa nói:**
- Profile chạm trần 30 từ 5-6. Từ lần 9 cấp Thường dừng ở 28 (ADR-0017), nên chương 5 và 6 cân bằng
  bằng bộ quái và `EXTRA`, không bằng cấp.
- Hết giờ (pháo tầm 280 + khiên mây phản đòn) chỉ được dọn **ở seed 1…200**, bằng cách chọn bộ. Chưa
  dọn bằng cơ chế: một bộ khác có thể sinh lại hết giờ, nên đo lại khi đổi bộ quái chương 5.
- Lần 9: Dễ ở 5-5 là 97%, Khó ở 5-8 là 50%, sát mép dải.
- Quang Trung mạnh hơn Gióng nhiều (lần 9: sàn 80–100% so với Gióng 67–77% Thường). Người chơi đem anh hùng
  được tặng sẽ thấy chương 4–5 ở Thường dễ hơn bảng này (cả Ngô Quyền, xem chương 4).
- Lê Lợi không có sàn và không được đo.

## Chương 6

`pnpm sim 200 --chapter 6` (lần 9), cùng bot, cùng dải. Bot vẫn chơi **Thánh Gióng**. Lý Thường Kiệt
được tặng ở 6-1 với `giftLevel` 30. Cổng: `src/sim/balance/chapter6-stage-*.test.ts` và sàn Lý Thường
Kiệt `chapter6-lythuongkiet-c6s{1,5,10}` (Thường ≥ 45%, 40 seed, bot để dành cho lính ★): 100% / 100% / 100%.

| Stage | Terrain | Cấp quái | Level | Easy | Normal | Hard | Timeouts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c6s1 | citadel | 25 | 30 | 97% | 64% | 31% | 0 |
| c6s2 | river | 26 | 30 | 96% | 66% | 27% | 0 |
| c6s3 | citadel | 26 | 30 | 96% | 75% | 38% | 0 |
| c6s4 | mountain | 27 | 30 | 95% | 75% | 30% | 0 |
| c6s5 | plain | 28 | 30 | 96% | 80% | 43% | 0 |
| c6s6 | river | 28 | 30 | 93% | 73% | 33% | 0 |
| c6s7 | mountain | 29 | 30 | 86% | 65% | 40% | 0 |
| c6s8 | plain | 29 | 30 | 97% | 75% | 43% | 0 |
| c6s9 | citadel | 30 | 30 | 95% | 78% | 44% | 0 |
| c6s10 | river | 30 | 30 | 92% | 73% | 31% | 0 |

**Bảng này chưa nói:**
- Gióng ở trần 30 suốt chương. Mọi khác biệt giữa các màn đến từ bộ quái: tỷ lệ nỏ, sàng nỏ, và số
  khiên / kỵ / giáo (làm màn dễ hơn với bot, xem lần 9).
- Dễ ở 6-1 và 6-8 là 97%, Thường ở 6-5 là 80%, Khó ở 6-2 là 27%: sát mép dải.
- Lý Thường Kiệt mạnh hơn Gióng nhiều (sàn 100% so với Gióng 64–80% Thường). Lê Hoàn không có sàn và
  không được đo.

## Chương 7

`pnpm sim 200 --chapter 7` (lần 10), cùng bot, cùng dải. Bot vẫn chơi **Thánh Gióng**, ở trần 30.
Phùng Hưng được tặng ở 7-1 với `giftLevel` 30. Mọi màn cấp Thường 30 (Dễ 25, Khó 35); sức mạnh tăng
qua `enemyPower` (ADR-0018). Cổng: `src/sim/balance/chapter7-stage-*.test.ts` và sàn Phùng Hưng
`chapter7-phunghung-c7s{1,5,10}` (Thường ≥ 45%, 40 seed, bot để dành cho lính ★): 100% / 100% / 100%.

| Stage | Terrain | Uy lực | Level | Easy | Normal | Hard | Timeouts |
| --- | --- | --- | --- | --- | --- | --- | --- |
| c7s1 | village | 1,00 | 30 | 92% | 71% | 30% | 0 |
| c7s2 | plain | 1,02 | 30 | 95% | 70% | 32% | 0 |
| c7s3 | village | 1,03 | 30 | 92% | 73% | 34% | 0 |
| c7s4 | mountain | 1,05 | 30 | 91% | 76% | 35% | 0 |
| c7s5 | village | 1,06 | 30 | 93% | 76% | 34% | 0 |
| c7s6 | river | 1,08 | 30 | 91% | 73% | 34% | 0 |
| c7s7 | plain | 1,09 | 30 | 87% | 69% | 28% | 0 |
| c7s8 | river | 1,11 | 30 | 91% | 73% | 36% | 0 |
| c7s9 | citadel | 1,12 | 30 | 91% | 75% | 37% | 0 |
| c7s10 | citadel | 1,14 | 30 | 90% | 73% | 35% | 0 |

**Bảng này chưa nói:**
- Gióng ở trần 30, cấp quái phẳng 30: mọi khác biệt giữa các màn đến từ bộ quái và `enemyPower`. Bộ
  quái bù răng cưa của địa hình; uy lực +14% qua chương được bù bằng giáo (làm màn dễ hơn với bot).
- Lầu tên (một bản mỗi màn) là núm mạnh nhất của chương (lần 10). Đổi chỉ số lầu tên thì đo lại cả
  chương.
- Dễ ở 7-2 là 95%, Khó ở 7-7 là 28%: gần mép dải nhất.
- Phùng Hưng mạnh hơn Gióng nhiều (sàn 100% so với Gióng 69–76% Thường). Khúc Thừa Dụ không có sàn
  và không được đo.
