# Chương 6 · Lý Thường Kiệt: thiết kế

> **Liên quan:** FR-66 · FR-67 · FR-68 · FR-69 · FR-15 · FR-26 · FR-44 · FR-45 · FR-48 · FR-56 · FR-60 · FR-63 · FR-65 · ADR-0009 · ADR-0012 · ADR-0015 · ADR-0016 · ADR-0017 · NFR-PERF-05 · NFR-I18N-01
> **Khuôn:** `docs/specs/chapters-4-5/design.md` (luật chương mới ở `docs/specs/chapters-2-5/design.md` §1)
> **Ngày:** 2026-12-21 · **Trạng thái:** owner đã duyệt 2026-12-21 (đã duyệt)

Owner đã chốt khi mở đợt, ghi như đã quyết:

- Chương 6 về **Lý Thường Kiệt**, đánh quân Tống.
- Chương có **cơ chế mới** (cách A).
- **Trần cấp giữ 30.** Claude tự dồn lại cấp quái của các chương để chương 6 có chỗ, rồi cân lại.

Ngoài các điểm trên, mọi lựa chọn trong file là của Claude và được ghi "Claude chọn". Số ghi
"khởi điểm" chỉ là điểm bắt đầu để dò bằng `pnpm sim`, chưa phải số đã đo.

## 1. Vì sao và thế nào là xong

**Vì sao:** chiến dịch đi tiếp sau Quang Trung. Mỗi chương phải có thứ mới để chơi, không chỉ đổi
tên và hình.

Xong khi đủ các điều sau:

- Thắng 5-10 thì mở chương 6. Lý Thường Kiệt được tặng, Lê Hoàn được bán ở cửa hàng.
- Có 10 màn, đi theo luật chương mới.
- Hai cơ chế mới (§4) chạy trong trận và có test.
- `pnpm test:balance` xanh cho 6 chương:
  - dải Dễ 85–97, Thường 60–80, Khó 25–50, không trận nào hết giờ;
  - đủ năm mức sàn anh hùng (thêm Lý Thường Kiệt ở c6s1/5/10).
- Cấp quái Thường của mọi màn ≤ 30.
- Hàng tab chương vừa 6 tab ở mọi bề rộng màn hình.

**Mã chức năng mới:**
- FR-66: nội dung chương 6;
- FR-67: dồn cấp quái chương 4–5 và cân lại;
- FR-68: hai cơ chế mới;
- FR-69: tab chương chỉ ghi số.

**Không làm:**
- âm thanh;
- bảng bộ phận / rig đầy đủ (rig-lite như chương 4–5);
- địa hình mới;
- đổi cấp chương 1–3.

## 2. Anh hùng và lính ★ (Claude chọn)

| | Lý Thường Kiệt (tặng) | Lê Hoàn (mua) |
| --- | --- | --- |
| id | `lythuongkiet` | `lehoan` |
| Địa hình hợp | sông (phòng tuyến Như Nguyệt) | núi (Chi Lăng, năm 981) |
| Kỹ năng ★ | **Nam quốc sơn hà** (`nam_quoc_son_ha`): bài thơ vang trên sông, quân địch trong vùng **bị yếu**, giảm công vài giây (§4.1) | **Phục kích Chi Lăng** (`phuc_kich_chi_lang`): đánh một vùng phía trước, gây sát thương và **choáng** (§4.2) |
| Lính ★ 1 | **Quân giữ lũy Như Nguyệt** (`quan_nhu_nguyet`): khiên giáo, đỡ đòn | **Quân Thập đạo** (`quan_thap_dao`): bộ binh đông, rẻ |
| Lính ★ 2 | **Nỏ sông Cầu** (`no_song_cau`): tầm xa | **Kỵ binh Hoa Lư** (`ky_hoa_lu`): kỵ, húc |

- Lính ★ có vai trò (FR-44) và kỹ năng theo cấp (FR-45), dựng từ các hiệu ứng đã có.
- Chỉ số: nhỉnh hơn anh hùng chương 5 một bậc, như các chương trước. Số cụ thể chốt khi cân.
- Lê Hoàn giá 4500 vàng: thang giá anh hùng mua tăng 500 mỗi chương (Lê Lợi 4000).

## 3. Quân Tống, màn và địa hình (Claude chọn)

Phe địch chỉ gọi là "quân Tống", đúng như sách giáo khoa (Non-Goal §4). Chủ tướng gọi theo chức,
không theo tên người thật.

| id | Tên hiện | Vai trò | Ra từ |
| --- | --- | --- | --- |
| `tong_giao` | Lính giáo Tống | cận chiến | 6-1 |
| `tong_no` | Cung nỏ Tống | **tầm xa** | 6-1 (luật "có quân tầm xa từ màn đầu", phán quyết chương 4–5) |
| `tong_khien` | Khiên lớn Tống | đỡ đòn | 6-3 |
| `tong_ky` | Kỵ binh Tống | nhanh | 6-4 |
| `tong_thuyen` | Thuyền chiến Tống | tầm xa, chỉ ra ở màn sông | 6-2 |
| `tong_sangno` | Sàng nỏ Tống | tầm rất xa, đánh lan | 6-2 (một bản qua `EXTRA`; trước khi cân là 6-6, xem §5) |
| `tong_tuong` | Tướng Tống | tinh nhuệ | mọi màn, là tinh nhuệ vòng cuối (mỗi chương một `eliteId`, như chương 4–5) |
| `tong_chutuong` | Chủ tướng Tống | trùm | 6-10 |

**Thứ tự địa hình 10 màn:**

| Màn | 6-1 | 6-2 | 6-3 | 6-4 | 6-5 | 6-6 | 6-7 | 6-8 | 6-9 | 6-10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Địa hình | thành | sông | thành | núi | đồng bằng | sông | núi | đồng bằng | thành | sông |

Câu chuyện đi theo thứ tự: đánh trước ở Ung Châu (thành), rồi giữ Như Nguyệt (sông), xen các màn
Chi Lăng (núi). Trận trùm ở sông Như Nguyệt.

Kỹ năng chung, vật phẩm và thẻ theo luật chương mới:
- 2 kỹ năng chung;
- 2 vật phẩm;
- 4 thẻ (thẻ cho kỹ năng và lính mới).

Tên và hiệu ứng chốt trong plan.

## 4. Hai cơ chế mới (FR-68)

### 4.1 Làm yếu (`weaken`), hiệu ứng mới của kỹ năng

- Kỹ năng có thêm hiệu ứng `{ kind: "weaken", pct, radius, offset, durationMs }`.
- Mọi quái trong vùng bị giảm `pct` công trong `durationMs`.
- Nhận lại hiệu ứng khi đang bị yếu thì giữ mức giảm mạnh hơn và thời gian dài hơn, không cộng dồn. Cùng luật với `slow` của chương 4.
- Thêm `weakenPct`, `weakenMs` vào `Combatant`, đếm lùi trong `tickStatus`.
- Giảm công áp lên **sát thương quái gây ra**, ở chỗ tính sát thương của người đánh, trước
  `dealDamage`. `dealDamage` vẫn lo phần giảm sát thương của người bị đánh (bất biến #13). Nhờ vậy
  mức giảm trúng cả đòn thường lẫn kỹ năng của quái.
- Không đụng tới RNG.
- Hình: quái bị yếu có màu xám và một mũi tên chỉ xuống nhỏ. Bật "giảm chuyển động" thì chỉ đổi
  màu, không có chuyển động.
- Khởi điểm: pct 0,3, bán kính 200, thời gian 5 s.

### 4.2 Choáng từ kỹ năng anh hùng

- Hiệu ứng `damage` có thêm tùy chọn `stun?: { ms }`, giống tùy chọn `slow` của chương 4.
- Quái trúng đòn đứng yên, không đánh trong `ms`.
- Dùng lại trạng thái choáng sẵn có (`stunMs`, `combat.ts`) của kỹ năng cấp lính `stun`.
- Trùm chỉ bị choáng một nửa thời gian. Claude chọn, để trận trùm không bị khóa cứng.
- Chỉ trúng quái; tường và anh hùng không bị choáng, như `chargeImpact`.

## 5. Cấp quái với trần 30 (ADR-0017 mới)

Thay "điều kiện xem lại" của ADR-0015:
- Trần cấp người chơi vẫn là 30.
- Chương mới không được đòi cấp Thường vượt 30.
- Khi hết chỗ, **dồn dải cấp của các chương sau cùng**, rồi để độ khó còn lại dồn vào bộ quái.
- Quy tắc chồng chương của ADR-0015 giữ nguyên, áp cho cả chương 6.

Khởi điểm:

| Chương | Cấp Thường 10 màn | Trước đây |
| --- | --- | --- |
| 1–3 | **không đổi** (3→10, 8→16, 15→21) | |
| 4 | 18,19,19,20,21,22,23,24,25,25 | 18…28 |
| 5 | 22,22,23,24,25,25,26,27,27,28 | 25…30 |
| 6 | 25,26,26,27,28,28,29,29,30,30 | — |

- Chương 4–5 phải **cân lại**, vì bộ quái của chúng đã được dò trên cấp cũ. Trước hết chỉ dời cấp. Nếu chỉ dời cấp không đưa các ô về dải, thì được đổi bộ quái và chỉ số quái chương 4–5 (owner đã cho phép), nhưng phải giữ luật "có quân tầm xa từ màn đầu" của phán quyết chương 4–5.
- Chương 1 giữ luật dừng: nếu một ô nào của chương 1 rời dải, dừng lại và báo owner.
- Ba quà chương (`giftLevel` chương 4, 5, 6) đo lại trên đường cấp mới.
- Từ khoảng giữa chương 5, bot đã ở cấp 30, nên từ đó độ khó chỉ còn đến từ bộ quái, cơ chế và
  quân tầm xa. Điều này được ghi ở ADR-0017 như cái giá phải chấp nhận.

**Kết quả cân (2026-12-21, `pnpm sim 200 --chapter 4|5|6`, chi tiết ở
`docs/specs/chapter-1/balance-sim.md` lần 9):**

| Chương | Cấp Thường 10 màn (chốt) |
| --- | --- |
| 4 | 18,19,19,20,21,22,23,24,25,25 (giữ khởi điểm) |
| 5 | 22,22,23,**23**,25,25,26,27,27,28 (5-4 hạ từ 24 xuống 23) |
| 6 | 25,26,26,27,28,28,29,29,30,30 (giữ khởi điểm) |

- Chỉ dời cấp không đủ: núm chính là bộ quái. Khiên và kỵ trong bộ gốc làm màn **dễ** hơn với
  bot (giáo cũng vậy ở chương 6), nên ở chương 4–6 khiên và kỵ chủ yếu vào qua `EXTRA` (một bản), bộ gốc
  dồn quân đánh xa.
- `tong_no` không còn giữ nguyên chỉ số `minh_hoathuong`: máu 48 → 90, công 22 → 18. Với chỉ số
  cũ, một bộ toàn nỏ nhảy từ Thường 84% / Khó 20% sang 69% / 12% chỉ vì thêm một nỏ (số đo 100 seed), không bộ nào
  giữ được cả hai dải.
- **Sàng nỏ ra từ 6-2** (một bản qua `EXTRA`), không phải 6-6 như §3 dự tính: không có nó, màn chỉ
  có nỏ cho Dễ 99% khi Thường đã trong dải. Có trong bộ gốc từ 6-5 (đồng bằng, sân của Gióng).
- Ba quà chương đo lại: Gióng ở cấp 26 khi tới 4-1, 28 khi tới 5-1, 30 khi tới 6-1, nên
  `giftLevel` là 26 / 28 / 30.

## 6. Giao diện: hàng tab chương (FR-69)

Hiện nay `drawChapterTabs` (`stageMap.ts`) vẽ mỗi tab rộng 150 px, cách nhau 10 px, ghi "Chương N".
Nhãn tên chương bên trái đã chiếm gần nửa hàng, nên tab thứ 6 không còn chỗ.

Claude chọn:
- Tab chỉ ghi **số** và hẹp lại, khoảng 56 px. Sáu tab chiếm khoảng 380 px.
- Không có cuộn ngang. ADR-0011 chỉ có cuộn dọc, viết thêm cuộn ngang là việc thừa.
- Tên đầy đủ "Chương 6 · Lý Thường Kiệt" vẫn ở nhãn bên trái.
- Nhãn trợ năng của tab (tên vùng tương tác, cho tự động hóa) vẫn đọc "Chương 6". Không có tooltip khi rê chuột: tên đầy đủ của chương đang chọn nằm ở nhãn bên trái.
- Tab khóa: tab mờ, có ổ khóa nhỏ bên dưới; câu "Thắng trùm chương N để mở chương N+1" (của chương khóa đầu tiên) nằm ở dòng gợi ý chân bản đồ, không đặt dưới hàng tab vì đè nhãn của các màn trên điện thoại.

Kích thước tính theo px của khung game; canvas tự co giãn theo màn hình.

```
1440 / 1024 / 768 (khung game)
┌ Chương 6 · Lý Thường Kiệt ┐            [1][2][3][4][5][▣6]

máy ngang 915×412: cùng bố cục, chỉ co theo canvas
```

## 7. Hình (Claude chọn)

- Vẽ bằng Gemini trong Chrome của owner, cùng khuôn với chương 4–5:
  - 14 hình toàn thân: 2 anh hùng, 4 lính ★, 8 quân Tống;
  - biểu tượng cho 2 kỹ năng ★, 2 kỹ năng chung và 2 vật phẩm.
- Dấu watermark Gemini được xóa bằng `pnpm art:stage`, bảng `WATERMARKS` có sẵn.
- Hình nào chưa vẽ được (hết lượt) thì dùng hình tạm và ghi vào backlog, như chương 4–5.

## 8. Để lại cho người làm

- Tên và hiệu ứng của 2 kỹ năng chung, 2 vật phẩm, 4 thẻ.
- Chỉ số từng quân.
- Dải cấp cuối cùng, sau khi cân.
- Số FX tối đa của hiệu ứng làm yếu, giữ trong ngân sách NFR-PERF-05.

### Đã chốt ở Task 3 (Claude chọn)

Kỹ năng chung:
- **Tiên phát chế nhân** (`tien_phat_che_nhan`), `trample`: đánh trước để phá thế giặc, một cú xông dọc đường hất lùi tuyến đầu. Mạnh và dài hơn Đá lăn của chương 3.
- **Chiến lũy Như Nguyệt** (`chien_luy_nhu_nguyet`), `wall` có `baseHeal`: dựng lũy chắn ngang đường và vá thành phía sau. Hợp với Lý Thường Kiệt giữ sông.

Vật phẩm:
- **Giáp vảy** (`giap_vay`): +25% máu anh hùng, bậc tiếp theo của dòng máu anh hùng sau Giáp lá (+20%).
- **Lương thảo** (`luong_thao`): thanh năng lượng lính đầy nhanh hơn 15%, bậc trên Bao gạo (+12%). Cuộc giữ phòng tuyến dài nhờ lương thảo.

Thẻ (gắn với anh hùng như chương 5):
- **Thẻ quân giữ lũy Như Nguyệt**: +sức mạnh mỗi cấp, cấp tối đa +15% máu.
- **Thẻ nỏ sông Cầu**: +sức mạnh mỗi cấp, cấp tối đa +15% sát thương lên lính khiên địch (quân Tống có Khiên lớn).
- **Thẻ Phục kích Chi Lăng**: +sức mạnh kỹ năng mỗi cấp, cấp tối đa đánh hai lần (choáng giữ thời gian dài hơn, không cộng dồn).
- **Thẻ kỵ binh Hoa Lư**: +sức mạnh mỗi cấp, cấp tối đa +15% công.
- Không có thẻ cho Nam quốc sơn hà: làm yếu không nhân theo sức mạnh, và dùng lại thì giữ nguyên mức giảm, nên thẻ kỹ năng hay thẻ đánh hai lần đều vô dụng. Hai thẻ của Lý Thường Kiệt dành cho hai lính ★.
