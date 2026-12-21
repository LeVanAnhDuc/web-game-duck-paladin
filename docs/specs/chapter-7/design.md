# Chương 7 · Phùng Hưng: thiết kế

> **Liên quan:** FR-70 · FR-71 · FR-72 · FR-73 · FR-15 · FR-32 · FR-44 · FR-45 · FR-46 · FR-48 · FR-56 · FR-59 · FR-60 · FR-69 · ADR-0012 · ADR-0015 · ADR-0016 · ADR-0017 · ADR-0018 · NFR-PERF-05 · NFR-I18N-01
> **Khuôn:** `docs/specs/chapter-6/design.md` (luật chương mới ở `docs/specs/chapters-2-5/design.md` §1)
> **Ngày:** 2026-12-21 · **Trạng thái:** owner đã duyệt hướng 2026-12-21; chi tiết là lựa chọn của Claude

Owner đã chốt khi mở đợt, ghi như đã quyết:

- Chương 7 về **Phùng Hưng** (tặng khi mở chương) và **Khúc Thừa Dụ** (bán ở cửa hàng, khóa tới
  khi mở chương 7), đánh **quân Đường** thời An Nam đô hộ phủ (cuối thế kỷ 8 – đầu thế kỷ 10;
  nghĩa quân Phùng Hưng chiếm Tống Bình khoảng năm 791, Khúc Thừa Dụ giành quyền tự chủ năm 905).
- Giọng sách giáo khoa: phe địch chỉ gọi "quân Đường", trùm gọi theo chức, không theo tên người thật.
- **Trần cấp giữ 30.** Chương 7–10 đánh ở cấp quái Thường 30 trên mọi màn; độ khó đến từ chỉ số
  quái, bộ quái, `EXTRA`, tinh nhuệ và cơ chế mới. Dữ liệu chương 1–6 không đổi. ADR-0018 mới.
- **Một** cơ chế chiến đấu mới, có gốc lịch sử.
- Hình giữ chỗ, chưa vẽ Gemini.
- Luật chương như chương 6: 2 anh hùng, 4 lính ★, khoảng 8 quân địch có quân tầm xa trong bộ gốc
  của **mọi** màn từ 7-1, tinh nhuệ, trùm; 10 màn; 2 kỹ năng chung, 2 vật phẩm, 4 thẻ; kỹ năng và
  vật phẩm vào bảng rơi (ADR-0016).
- Dải cân bằng không đổi, thêm sàn anh hùng Phùng Hưng ở c7s1/5/10.

Ngoài các điểm trên, mọi lựa chọn trong file là của Claude và được ghi "Claude chọn". Số ghi
"khởi điểm" là điểm bắt đầu để dò bằng `pnpm sim`, chưa phải số đã đo.

## 1. Vì sao và thế nào là xong

**Vì sao:** chiến dịch đi tiếp sau Lý Thường Kiệt, nhưng cấp quái đã chạm trần 30 ở 6-9. Chương 7
phải chứng minh rằng chiến dịch vẫn khó dần được khi cấp đứng yên, và vẫn có thứ mới để chơi.

Xong khi đủ các điều sau:

- Thắng 6-10 thì mở chương 7. Phùng Hưng được tặng ở cấp 30, Khúc Thừa Dụ được bán ở cửa hàng.
- Có 10 màn, đi theo luật chương mới, cấp Thường 30 ở cả 10 màn, `enemyPower` tăng dần (§5).
- Cơ chế **tháo chạy** (§4) chạy trong trận và có test; chương 1–6 giống hệt từng tick.
- `pnpm test:balance` xanh cho 7 chương:
  - dải Dễ 85–97, Thường 60–80, Khó 25–50, không trận nào hết giờ ở seed 1…200;
  - đủ sáu mức sàn anh hùng (thêm Phùng Hưng ở c7s1/5/10, Thường ≥ 0,45);
  - mọi ô chương 1–6 vẫn xanh.
- Hàng tab chương vừa 7 tab cạnh tiêu đề ở mọi ngưỡng chạm (§6).

**Mã chức năng mới:**
- FR-70: nội dung chương 7;
- FR-71: hiệu ứng kỹ năng tháo chạy;
- FR-72: hệ số uy lực quái sau trần cấp, hiện ở bước Quân địch (ADR-0018);
- FR-73: tab chương vừa 7 chương, tiêu đề bản đồ rút gọn khi chật.

**Không làm:**
- âm thanh;
- bảng bộ phận / rig đầy đủ (rig-lite như chương 4–6), hình Gemini;
- địa hình mới;
- đổi bất kỳ số nào của chương 1–6 (cấp, bộ quái, chỉ số, vàng, quà).

## 2. Anh hùng và lính ★ (Claude chọn)

| | Phùng Hưng (tặng) | Khúc Thừa Dụ (mua) |
| --- | --- | --- |
| id | `phunghung` | `khucthuadu` |
| Địa hình hợp | làng (quê Đường Lâm) | đồng bằng (hào trưởng Hồng Châu) |
| Kỹ năng ★ | **Đánh hổ vật trâu** (`danh_ho_vat_trau`): tục truyền anh em Phùng Hưng khỏe đánh được hổ, vật được trâu. Một đòn mạnh phía trước, gây sát thương và làm quân trúng đòn **tháo chạy** (§4) | **Dựng quyền tự chủ** (`tu_chu`): hào trưởng Hồng Châu dấy quân, gọi 3 Quân Hồng Châu tạm thời phía trước (hiệu ứng `summon` có sẵn, FR-59/FR-63) |
| Lính ★ 1 | **Tráng sĩ Đường Lâm** (`trang_si_duong_lam`): cận chiến, chém nhiều người (`cleave`) | **Quân Hồng Châu** (`quan_hong_chau`): giáo, xuyên (`pierce`), rẻ |
| Lính ★ 2 | **Cung thủ Phong Châu** (`cung_phong_chau`): tầm xa, tên chùm (`volley`) | **Trống Hồng Châu** (`trong_hong_chau`): hỗ trợ, hào quang trống (FR-44) |

- Lính ★ có vai trò (FR-44) và kỹ năng theo cấp (FR-45), chỉ dùng loại kỹ năng đã có.
- Chỉ số: nhỉnh hơn anh hùng chương 6 một bậc. Phùng Hưng nghiêng về công (sức khỏe), Khúc Thừa Dụ
  về máu. Khởi điểm: Phùng Hưng máu 920 công 37, Khúc Thừa Dụ máu 980 công 35.
- Khúc Thừa Dụ giá 5000 vàng (thang +500 mỗi chương, Lê Hoàn 4500).
- Kỹ năng ★ của Khúc Thừa Dụ cố ý dùng lại `summon`: chương chỉ có **một** cơ chế mới.

## 3. Quân Đường, màn và địa hình (Claude chọn)

Chương 3 đã có quân Đường (`duong_*`: Kỵ binh Đường, Khiên Đường, Đô úy Đường, Đô hộ Đường). Chương
7 là quân Đường hơn một thế kỷ sau, nên dùng id mới tiền tố `annam_` (An Nam đô hộ phủ) và tên
khác với chương 3 để bước Quân địch không có hai quân trùng tên.

| id | Tên hiện | Vai trò | Ra từ | Chỉ số khởi điểm ("as X") |
| --- | --- | --- | --- | --- |
| `annam_giao` | Lính giáo Đường | cận chiến | 7-1 | as `tong_giao` |
| `annam_cung` | Cung thủ Đường | **tầm xa** | 7-1, mọi bộ gốc | as `tong_no` |
| `annam_giapsi` | Giáp sĩ Đường | đỡ đòn (`stoneskin`) | 7-2 | as `tong_khien` |
| `annam_trong` | Lính trống Đường | hỗ trợ, hào quang tốc độ | 7-3 | as `luong_thaytuong` |
| `annam_ky` | Thiết kỵ Đường | nhanh, húc | 7-4 | as `tong_ky` |
| `annam_lauten` | Lầu tên Đường | tầm rất xa, đánh lan | 7-5 (có thể sớm hơn qua `EXTRA`) | as `tong_sangno` |
| `annam_tuong` | Tướng giữ thành Đường | tinh nhuệ | mọi màn, vòng cuối (`eliteId`) | as `tong_tuong` |
| `annam_doho` | Đô hộ Tống Bình | trùm | 7-10 | as `tong_chutuong` |

- Trùm gọi theo chức và nơi đóng (Tống Bình), không phải tên người thật. Khác tên "Đô hộ Đường" của
  chương 3.
- Lính trống Đường là quân hỗ trợ đầu tiên của phe địch từ chương 3: một núm độ khó mới mà không
  phải cơ chế mới (hào quang `aura` đã có).

**Thứ tự địa hình 10 màn:**

| Màn | 7-1 | 7-2 | 7-3 | 7-4 | 7-5 | 7-6 | 7-7 | 7-8 | 7-9 | 7-10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Địa hình | làng | đồng bằng | làng | núi | làng | sông | đồng bằng | sông | thành | thành |

- Câu chuyện: dấy binh ở Đường Lâm (làng), xuống đồng bằng, theo sông Hồng tới thành Tống Bình. Trận
  trùm ở thành.
- Ba màn làng là 7-1, 7-3, 7-5, đều ≤ 3500 px (độ dài khởi điểm `{ start: 3100, span: 900 }`):
  màn làng dài nhất đã đo trong ngân sách vật cảnh là 5-7, 3500 px, còn dư 4 trên trần 64 (backlog).
  Đặt làng ở màn sau là vượt độ dài đã đo.
- Vàng: tiếp trên chương 6 (2100): 2150…2400. Hạn ngạch lượt `{ start: 300, step: 20 }`.

## 4. Cơ chế mới: tháo chạy (`rout`, FR-71)

**Vì sao không phải đẩy lùi.** Đẩy lùi đã có ba bản: `trample` (Đá lăn, Tiên phát chế nhân), kỹ
năng cấp `knockback` của kỵ binh, máy bắn đá. Thêm một bản đẩy nữa không phải cơ chế mới. Claude chọn
giữ ý "sức mạnh của Phùng Hưng đẩy giặc lùi" nhưng làm thành **tháo chạy**: sử chép đô hộ Cao Chính
Bình lo sợ mà chết khi nghĩa quân vây Tống Bình; trong game, quân Đường trúng đòn quay lưng bỏ chạy
về phía nhà mình một lúc. Đẩy lùi là dịch chuyển tức thì; tháo chạy là quân địch **tự đi lùi** bằng
chân của nó, không đánh. Lính ta không đuổi theo (không có luật đuổi): quân chạy đi về phía nhà
mình tới hết thời gian rồi quay lại; lính ta chỉ đánh được kẻ còn nằm trong tầm đánh của mình.

- Hiệu ứng `damage` có thêm tùy chọn `rout?: { ms }`, đứng cạnh `slow?` và `stun?`.
- Quân địch trúng đòn và còn sống: `routMs = max(routMs, ms)` (trùm: `ms × BOSS_SKILL_ROUT_SHARE`,
  0,5, như choáng của chương 6). Dùng lại khi đang chạy thì giữ thời gian dài hơn, không cộng dồn.
- Trong `updateField`, sau dòng choáng: quân đang tháo chạy **không đánh** (lính, anh hùng, nhà) và
  đi về phía nhà mình với tốc độ đi của nó (cộng hào quang tốc độ, trừ làm chậm, cùng `stepOf`),
  không bao giờ quá nhà mình (`flee` kẹp ở x căn cứ phe nó, không kẹp ở rào chắn
  `BARRIER_OFFSET`). Choáng thắng tháo chạy (choáng thì đứng yên).
- Quân đang tháo chạy dừng mọi việc thường ngày, kể cả **lính chữa thương không chữa** (nhánh
  chữa nằm sau lệnh `flee`) và hết hồi tính giờ đánh: đồng hồ đòn đứng yên tới khi hết tháo chạy.
- Chỉ trúng quân phe địch, nên anh hùng và tường không bao giờ tháo chạy. Quân chết vì chính đòn đó
  không tháo chạy.
- Sát thương nhận vào không đổi, vẫn qua `dealDamage` (bất biến #13). Không đụng RNG (#1), không đổi
  thứ tự tick (#2).
- Thêm `routMs` vào `Combatant` (mặc định 0, đếm lùi trong `tickStatus`); sự kiện `unitSkill` loại
  `"rout"` từ anh hùng liệt kê quân trúng, như `"stun"`.
- Hình: quân tháo chạy quay mặt về nhà mình, có vài giọt mồ hôi nhỏ trên đầu. Bật "giảm chuyển
  động" thì chỉ quay mặt. Khi đang chạy không phát dáng gồng đòn/đánh (hình coi như không giao
  chiến), và nếu chết giữa lúc chạy thì ngã theo hướng nó đang quay mặt.
- Khởi điểm Đánh hổ vật trâu: sát thương 260, bán kính 100, trước mặt 160, tháo chạy 2,5 s, giá 45,
  hồi chiêu 14 s.

Kỹ năng chung có thể dùng tháo chạy (một bản ngắn), nhưng khởi điểm §8 không dùng: tháo chạy là dấu
riêng của Phùng Hưng ở chương này.

## 5. Độ khó sau trần cấp (ADR-0018, FR-72)

Thay "điều kiện xem lại" của ADR-0017:
- Cấp Thường của mọi màn chương 7 là 30. Dễ/Khó vẫn dịch cấp như cũ (25 / 35).
- Mỗi màn có `enemyPower` (mặc định 1). Nó nhân máu và công của mọi quái ở màn đó và máu nhà địch,
  ở cả ba độ khó. Chương 1–6 không khai trường này nên giống hệt từng tick.
- Quy tắc chồng chương đo bằng sức mạnh `E = hệ số cấp × enemyPower` (ADR-0018). Chỗ nối 6→7: 7-1
  mở ở `enemyPower` 1,00, tức E bằng đúng 6-9/6-10.
- Bước Quân địch hiện "uy lực +N%" bên cạnh cấp khi hệ số > 1; bảng thông tin quái hiện chỉ số đã
  nhân. Không có thông báo riêng.
- `giftLevel` chương 7 = 30: bot đã ở trần từ giữa chương 5.

Khởi điểm:

| Màn | 7-1 | 7-2 | 7-3 | 7-4 | 7-5 | 7-6 | 7-7 | 7-8 | 7-9 | 7-10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cấp Thường | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 |
| `enemyPower` | 1,00 | 1,02 | 1,03 | 1,05 | 1,06 | 1,08 | 1,09 | 1,11 | 1,12 | 1,14 |

- +14% qua cả chương, gần bằng 25→30 của chương 6 (E 2,44 → 2,74, +12%). Mỗi +0,02 ≈ một cấp ở 30.
- Thứ tự núm khi cân: bộ quái → `EXTRA` → `enemyPower` (trong quy tắc) → chỉ số quân `annam_*` →
  vàng. Không đụng quân chương 1–6 dù quân chương 7 chép chỉ số của chúng.
- Chương 8 sẽ mở quanh `enemyPower` giữa chương 7 (7-5: 1,06 ± 0,02).

**Kết quả cân (2026-12-21, `pnpm sim 200 --chapter 7`, chi tiết ở
`docs/specs/chapter-1/balance-sim.md` lần 10):**

| Màn | 7-1 | 7-2 | 7-3 | 7-4 | 7-5 | 7-6 | 7-7 | 7-8 | 7-9 | 7-10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cấp Thường | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | 30 |
| `enemyPower` (chốt) | 1,00 | 1,02 | 1,03 | 1,05 | 1,06 | 1,08 | 1,09 | 1,11 | 1,12 | 1,14 |
| Dễ / Thường / Khó (%) | 92/71/30 | 95/70/32 | 92/73/34 | 91/76/35 | 93/76/34 | 91/73/34 | 87/69/28 | 91/73/36 | 91/75/37 | 90/73/35 |

- Mảng `enemyPower` giữ khởi điểm: các màn lệch theo hình răng cưa (7-2, 7-4, 7-7 quá dễ; 7-6,
  7-8, 7-10 quá khó), một mảng không giảm không sửa được răng cưa, nên núm là bộ quái.
- Bộ chỉ có cung ở cấp 30 là một vách: 7-1 `[giáo, cung ×4]` cho Thường 72% mà Khó 5% (100 seed; bộ khởi điểm của Task 4 ở 200 seed:
  77/6, balance-sim lần 10). Khoảng
  Dễ–Khó chỉ hẹp lại khi bộ trộn, nên giáo vào bộ gốc theo trọng số (7-1: 5 giáo, 4 cung).
- `annam_lauten` không còn chép đúng `tong_sangno`: công 12 → 19. Lầu tên là núm "khó": đúng một bản
  qua `EXTRA` ở mọi màn (hai ở 7-7), không màn nào có lầu tên trong bộ gốc. Khác §3 (lầu tên trong bộ
  gốc từ 7-5): với công 19, các bộ khởi điểm có lầu tên trong bộ gốc (7-5, 7-6, 7-8, 7-9, 7-10; ba bản mỗi màn) cho Thường 8–27%.
- Thứ tự ra quân của §3 giữ nguyên (giáp sĩ 7-2, trống 7-3, kỵ 7-4). Vàng, chỉ số lính ★ và anh
  hùng không đổi. `giftLevel` 30. Sàn Phùng Hưng ở 7-1 / 7-5 / 7-10: xem balance-sim lần 10.

## 6. Giao diện: hàng tab 7 chương (FR-73)

Đo trên `chapterTabRects` (`hubModel.ts`) và test `chapters.test.ts` (tiêu đề rộng nhất "Chương 6 ·
Lý Thường Kiệt", ước 0,65 em mỗi ký tự cỡ 32, cộng đuôi dải 80; mép phải tiêu đề ≈ 668 px):

| Ngưỡng chạm | Màn hình | Mép trái tab đầu, 7 tab | Tiêu đề đầy đủ |
| --- | --- | --- | --- |
| 48 | máy tính | 776 | vừa |
| 62 | 915×412 | 758 | vừa |
| 85 | 667×375 | 597 | **đè** (thiếu ~70 px) |
| ~100 | 568×320 | ~492 | **đè** |

Tab không thể hẹp hơn ngưỡng chạm, và bớt khoảng cách tab hay lề phải chỉ được ~30 px. Mã chọn
ba bậc, do `chapterHeaderLayout` (`hubModel.ts`) quyết định và `stageMap.ts` vẽ:
1. **Tiêu đề đầy đủ** `ui.chapter.N` ("Chương N · …") khi nó vừa trước mép trái của hàng điều khiển.
2. **Tiêu đề rút gọn** `ui.chapterShort.N`: chỉ tên nhân vật ("Lý Thường Kiệt"). Tab đang chọn đã
   ghi số chương, nên không mất thông tin. Bậc này chọn theo nhãn đầy đủ của chính chương đang xem.
3. **Bộ bước "‹ N ›"** (`chapterStepperRects`): ba ô (lùi, số chương, tiến) căn phải như tab, mỗi ô
   rộng ít nhất bằng ngưỡng chạm, thay cho hàng tab. Dùng khi ngay cả tiêu đề rút gọn rộng nhất
   của mọi chương (`widestShort`) cũng chạm hàng tab. Hàng được chọn theo `widestShort` nên không
   nhảy qua lại khi người chơi đổi chương. Chương khoá vẫn bị vô hiệu ở cả hai chế độ.
- Hàm thuần `chapterTitleFits(label, titleX, tabsLeft, fontPx)` dùng đúng phép ước của test.
- Máy tính và 915×412 giữ tiêu đề đầy đủ ở 7 tab (e2e đọc "Chương N · …" vẫn đúng).
- Không cuộn ngang, không hai hàng.
- Kết quả đã khoá trong `chapters.test.ts` (vùng bản đồ rộng 1200, chọn theo ngưỡng chạm 48/62/85/100):

  | Số chương | 48 | 62 | 85 | 100 |
  | --- | --- | --- | --- | --- |
  | 6 | tab, đầy đủ | tab, đầy đủ | tab, đầy đủ | tab, rút gọn |
  | 7 | tab, đầy đủ | tab, đầy đủ | tab, rút gọn | tab, rút gọn |
  | 10 | tab, rút gọn | tab, rút gọn | bộ bước, đầy đủ | bộ bước, đầy đủ |

- Từ tính trên mã: ở ngưỡng ~100 (568×320), 8 tab bắt đầu ở x = 388 còn tiêu đề rút gọn rộng nhất
  ("Lý Thường Kiệt") cần tới x = 439, nên 8 chương đã dùng bộ bước ở đó. Chưa có test riêng cho 8
  và 9 tab.
- Mỗi chương mới phải thêm cả `ui.chapter.N` lẫn `ui.chapterShort.N` vào `vi.json`; thiếu một khoá
  thì test `chapters.test.ts` ("every chapter has both titles") báo đỏ.
- Chưa làm: nhìn trên màn thật với 8–10 chương (xem backlog).

## 7. Hình (Claude chọn)

- Hình giữ chỗ cho cả 14 id nhân vật (2 anh hùng, 4 lính ★, 8 quân Đường): `src/art/placeholder.ts`
  tự vẽ id không có file.
- 6 biểu tượng (`danh_ho_vat_trau`, `tu_chu`, 2 kỹ năng chung, 2 vật phẩm) vào `PENDING_ART`
  (`src/art/icons.test.ts`), số id cần biểu tượng 44 → 50.
- Ghi nợ hình giữ chỗ chương 7 vào backlog như chương 6.

## 8. Để lại cho người làm

- Chỉ số từng quân và từng lính ★ sau khi cân.
- Mảng `enemyPower` cuối cùng, sau khi cân (trong quy tắc §5).
- Số FX tối đa của tháo chạy, giữ trong ngân sách NFR-PERF-05.

### Khởi điểm (Claude chọn; người làm được đổi, ghi lý do ở đây)

Kỹ năng chung (chỉ loại có sẵn):
- **Trống hội Đường Lâm** (`trong_hoi_duong_lam`), `haste` 0,4 trong 6 s, không kèm `summonCdPct`:
  lính ta đi nhanh; khác Thần tốc (không giục triệu lính).
- **Lũy tre làng** (`luy_tre_lang`), `shield` 350 trong 7 s: lũy tre che cả đội.

Vật phẩm:
- **Đại đao** (`dai_dao`): +25% công anh hùng, bậc sau +20% của chương 5.
- **Ấn tiết độ** (`an_tiet_do`): thanh năng lượng kỹ năng đầy nhanh hơn 15%, bậc trên +12% của
  chương 1. Khúc Thừa Dụ xưng Tiết độ sứ năm 905.

Thẻ (gắn với anh hùng như chương 5–6):
- **Thẻ Đánh hổ vật trâu**: +sức mạnh kỹ năng mỗi cấp (chỉ nhân sát thương); cấp tối đa đánh hai lần
  (tháo chạy giữ thời gian dài hơn, không cộng dồn).
- **Thẻ tráng sĩ Đường Lâm**: +sức mạnh mỗi cấp, cấp tối đa +15% máu.
- **Thẻ Dựng quyền tự chủ**: +sức mạnh kỹ năng mỗi cấp (kéo dài lính gọi); cấp tối đa gọi hai lần.
- **Thẻ quân Hồng Châu**: +sức mạnh mỗi cấp, cấp tối đa +15% công.
