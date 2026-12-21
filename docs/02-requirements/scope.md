# Danh mục chức năng

> **Trả lời:** Hệ thống có những chức năng nào, mỗi cái đang ở trạng thái gì?
> **Trạng thái:** 🟡 một phần — chương 1 đến chương 7 xong
> **Cập nhật:** 2026-12-21 · FR-70…FR-73 → xong (chương 7, `docs/specs/chapter-7/`); FR-66…FR-69 → xong (chương 6, `docs/specs/chapter-6/`); FR-61…FR-65 → xong (chương 4–5); 2026-12-18 · thêm FR-61…FR-65 (chương 4–5, `docs/specs/chapters-4-5/design.md`)
> **Cập nhật khi:** brainstorm ra chức năng mới (cấp FR mới) · một FR chuyển trạng thái

<!-- CÁCH ĐIỀN
Chỉ LIỆT KÊ. Một dòng một chức năng, tên ngắn. Cách làm thuộc tài liệu thiết kế
của feature, không thuộc đây.

ID cấp tăng dần, không tái dùng, không xoá. Bỏ một chức năng thì đổi trạng thái
thành (bỏ) và giữ số — vì commit và test cũ vẫn tham chiếu ID đó.

Trạng thái: chưa · đang · xong · (bỏ)

KHÔNG chứa: cách hiện thực, ngưỡng phi chức năng (-> nfr.md), lý do chọn giải pháp
(-> decisions/).
-->

| ID | Chức năng | Thuộc luồng | Trạng thái |
| --- | --- | --- | --- |
| FR-01 | Trận đánh trên làn ngang: nhà hai phe, lính tự đi và đánh, thắng/thua | US-02 | xong |
| FR-02 | Camera bám anh hùng, nền nhiều lớp, bản đồ thu nhỏ, cảnh báo ở mép | US-02 | xong |
| FR-03 | Điều khiển anh hùng: di chuyển, tự đánh, hồi sinh | US-02 | xong |
| FR-04 | Hai thanh năng lượng (lính, kỹ năng) tự hồi | US-02 | xong |
| FR-05 | Triệu lính: dãy lính chung + lính đặc thù, giá, thời gian hồi | US-02 | xong |
| FR-06 | Skill riêng của anh hùng + 3 ô skill chung | US-02 | xong |
| FR-07 | Máy địch: năng lượng riêng, tung quân ngẫu nhiên theo round, trùm | US-02 | xong |
| FR-08 | Độ khó Dễ/Thường/Khó chọn trước màn | US-02 | xong |
| FR-09 | Quái mạnh dần theo màn và theo chương (nay bằng cấp quái, FR-48) | US-02 | xong |
| FR-10 | Địa hình: nền + mặt đất riêng, tăng sức mạnh anh hùng/lính hợp địa hình | US-02 | xong |
| FR-11 | Nhiệm vụ nhỏ → chọn 1 trong 3 thẻ nâng cấp vĩnh viễn, có cấp tối đa | US-02 | xong |
| FR-12 | Vàng: thưởng qua màn theo độ khó | US-03 | xong |
| FR-13 | Cửa hàng: mua anh hùng, skill chung, item | US-03 | xong |
| FR-14 | Lưu tiến trình trên máy, có phiên bản | US-01 | xong |
| FR-15 | Hình vector kiểu Đông Hồ + đổ bóng, nhân vật ghép bộ phận có chuyển động (rig chạy từ bảng bộ phận, ADR-0006; người cưỡi voi/ngựa dùng mẫu `rider`, ADR-0013; chương 1 đủ 20 id, chương 2 đủ 14 id; chương 3 đủ 14 id có bảng bộ phận trừ máy bắn đá `luong_mayda` chạy hình toàn thân + rig-lite; chương 4+ còn chờ bảng AI) | US-02 | đang |
| FR-16 | Bản đồ chương, màn hình chuẩn bị (anh hùng, skill, item, độ khó), kết quả | US-01 | xong |
| FR-17 | Phím tắt máy tính: 1–0 lính, J K L skill, Space skill riêng | US-02 | xong |
| FR-18 | Tùy chỉnh phím | US-02 | chưa |
| FR-19 | Item trang bị cho anh hùng | US-03 | xong |
| FR-20 | Mở khóa lính chung bằng vàng; nâng level cho lính và anh hùng bằng vàng (trần 20; nâng lên 30 ở chương 3, ADR-0015) | US-03 | xong |
| FR-21 | Cường hóa skill/item +0…+10, tỷ lệ thành công, ép tối đa 5 nguyên liệu (tab Lò rèn trong Hub) | US-03 | xong |
| FR-22 | Trùm rơi skill/item kèm cấp cường hóa ngẫu nhiên; màn chuẩn bị hiện bảng đồ rơi, bảng kết quả hiện món rơi và "Mới!" (phần "chỉ trùm rơi" và +0…+2 cố định thay bằng FR-60) | US-02 | xong |
| FR-23 | Hiệu ứng kỹ năng: đạn bay, tia lửa va chạm, giảm hạt 30% khi giảm chuyển động | US-02 | xong |
| FR-24 | Hiện buff địa hình ở màn chuẩn bị, bản đồ, thanh trên của trận và Doanh trại | US-02 | xong |
| FR-25 | Cài đặt: giảm chuyển động (Tự động/Bật/Tắt), ngôn ngữ, danh sách phím chỉ đọc, xóa dữ liệu hai bước (chưa có âm lượng: chưa có âm thanh) | US-01 | xong |
| FR-26 | Địa hình Sông: nền nước, mặt đất bè tre; màn 1-6 ở Sông | US-02 | xong |
| FR-27 | Thẻ hồi năng lượng lính nhanh, hồi năng lượng kỹ năng nhanh, giảm thời gian chờ triệu lính, giảm thời gian chờ kỹ năng (một thẻ mỗi thanh; thay hai thẻ năng lượng cấp 5 cũ) | US-02 | xong |
| FR-28 | Thẻ cấp tối đa 20 với lợi ích giảm dần sau cấp 10 (4 thẻ FR-27 và thẻ vàng) | US-02 | xong |
| FR-29 | Thẻ hiện giá trị hiện tại → sau khi chọn, và "tối đa" khi đã đạt cấp tối đa | US-02 | xong |
| FR-30 | Nền có hoạt ảnh theo địa hình (mây, nắng, cò bay, cây cỏ đung đưa, khói/đèn lồng, lá rơi, sương, sóng nước) + trời động ở màn tiêu đề và Hub; đứng yên khi giảm chuyển động | US-02 | xong |
| FR-31 | Nhiều chương: bản đồ có tab chương, mở khóa tuần tự xuyên chương (màn 2-1 mở khi thắng 1-10), thắng xong một chương thì bản đồ nhảy sang chương mới | US-01 | xong |
| FR-32 | Anh hùng tặng khi mở chương; anh hùng chương sau (tặng hay mua) vào ở `giftLevel` của chương, không vượt anh hùng mạnh nhất, kèm lính ★; chỉ bán khi chương đó đã mở | US-03 | xong |
| FR-33 | Quái mạnh thêm ×1,25 máu/công mỗi chương (CHAPTER_SCALING, ADR-0009) — thay bằng FR-48 | US-02 | (bỏ) |
| FR-34 | Nội dung chương 2: 10 màn (làng, đồng bằng, núi, sông), quân Hán 6 loại + hiệu úy + trùm Thái thú; Hai Bà Trưng (tặng) và Bà Triệu (mua), 4 lính ★, 2 kỹ năng ★ (Hịch Mê Linh, Voi xung trận), 2 kỹ năng chung, 2 vật phẩm, 4 thẻ | US-02 | xong |
| FR-35 | Nhập hình PNG toàn thân của AI: tự xóa nền giấy kem, thu về tối đa 512 px | US-02 | xong |
| FR-40 | Bảng thông tin kỹ năng/vật phẩm khi rê chuột hoặc giữ ~0,4 s: tên, +N, loại, hiệu ứng cấp hiện tại và cấp sau, năng lượng, hồi chiêu (Hub và nút kỹ năng trong trận) | US-03 | xong |
| FR-41 | Màu bậc cho ô đồ theo +N và ô anh hùng/lính theo cấp (Doanh trại, Chuẩn bị, Cửa hàng, Lò rèn, ô lính trong trận) | US-03 | xong |
| FR-42 | Lọc Doanh trại: Tất cả / Anh hùng / Lính | US-03 | xong |
| FR-43 | Danh sách dài trong Hub (kho Lò rèn, Doanh trại, Cửa hàng, đồ ở Chuẩn bị) cuộn dọc bằng bánh xe / kéo có quán tính, thay phân trang | US-03 | xong |
| FR-44 | Vai trò và tầm đánh: cận chiến 30, đánh với 70, tầm xa 220, thầy lang 170 (không đánh, hồi máu người yếu nhất), trống đồng 150 (đánh nhẹ, hào quang +công +giảm sát thương theo cấp), khiên mây giơ khiên khi địch trong tầm; lính hỗ trợ không vượt quá tiền tuyến | US-02 | xong |
| FR-45 | Kỹ năng theo cấp của lính (mở ở cấp 8, mạnh hơn ở cấp 15) và hiệu ứng trận của chúng (tia phản, đường xuyên, tên chùm, hồi máu bùng, hất lùi, sao choáng) | US-02 | xong |
| FR-46 | Màn chuẩn bị có bước "Quân địch": các loại quân của màn với chân dung, tên, cấp (màu bậc), vai và tầm, tỷ lệ ra quân, kỹ năng; rê/giữ để xem bảng thông tin | US-02 | xong |
| FR-47 | Doanh trại và bảng thông tin lính hiện kỹ năng cấp, cấp mở và số hiện tại; dấu kỹ năng trên ô khi đã mở | US-03 | xong |
| FR-48 | Cấp quái từng màn thay hệ số màn/chương (ADR-0012); Dễ −2 cấp, Khó +2 cấp; quái từ cấp 8 có kỹ năng theo vai | US-02 | xong |
| FR-55 | Giao diện vẽ bằng bộ ảnh Đông Hồ (khung bảng, nút thường/nhấn/tắt, tab, ô đồ thường/đang chọn, dải tiêu đề, huy hiệu, thanh, nút tròn) và ảnh sân đình làm nền Hub; thiếu ảnh thì vẽ code như cũ | US-01 | xong |
| FR-56 | Trần cấp anh hùng và lính lên 30 (trần hiện tại, nâng tiếp khi chương mới cần); màu bậc 16–29 hồng, 30 vàng; cấp quái chia theo quy tắc chồng chương, chương 2 chia lại (ADR-0015) | US-03 | xong |
| FR-57 | Nội dung chương 3: 10 màn, quân Lương + quân Đường 6 loại + đô úy + trùm đô hộ; Lý Bí (tặng) và Mai Thúc Loan (mua), 4 lính ★, 2 kỹ năng ★ (Vạn Xuân, Nghĩa quân Hoan Châu), 2 kỹ năng chung, 2 vật phẩm, 4 thẻ | US-02 | xong |
| FR-58 | Địa hình Thành lũy: nền tường đất, rào gỗ, tháp canh; mây và cờ có hoạt ảnh | US-02 | xong |
| FR-59 | Hai hiệu ứng kỹ năng mới: hồi máu nhà; gọi lính tạm có thời hạn (không tính nhiệm vụ triệu lính, không cho địch điểm giết) | US-02 | xong |
| FR-60 | Đồ rơi theo tỷ lệ ở mọi màn (Dễ 10 · Thường 20 · Khó 30%, trùm luôn rơi), cấp cường hóa và trọng số món mới tăng theo chương; màn chuẩn bị hiện dòng đồ rơi ở mọi màn (ADR-0016) | US-02 | xong |
| FR-61 | Nội dung chương 4: 10 màn (sông, đồng bằng, làng, núi), quân Nam Hán + quân Nguyên 6 loại + vạn hộ + trùm nguyên soái; Ngô Quyền (tặng) và Trần Hưng Đạo (mua), 4 lính ★, 2 kỹ năng ★ (Cọc Bạch Đằng, Hịch tướng sĩ), 2 kỹ năng chung, 2 vật phẩm, 4 thẻ | US-02 | xong |
| FR-62 | Nội dung chương 5: 10 màn (đồng bằng, núi, làng, thành lũy), quân Minh + quân Thanh 6 loại + đề đốc + trùm tổng đốc; Quang Trung (tặng) và Lê Lợi (mua), 4 lính ★, 2 kỹ năng ★ (Thần tốc, Lam Sơn tụ nghĩa), 2 kỹ năng chung, 2 vật phẩm, 4 thẻ | US-02 | xong |
| FR-63 | Bốn hiệu ứng kỹ năng mới: làm chậm quái trúng đòn; thêm máu tối đa tạm và hồi theo phần trăm cho lính; hồi chiêu triệu lính chạy nhanh trong một lúc; gọi lính tạm phía trước anh hùng | US-02 | xong |
| FR-64 | Nền xa Sông bằng ảnh AI (nhìn dọc dòng sông), mây và cò có hoạt ảnh | US-02 | xong |
| FR-65 | Hàng biểu tượng "Có thể rơi" ở màn chuẩn bị gọn khi bảng rơi dài: biểu tượng món của chương đang chọn, phần còn lại gộp thành "+N" | US-02 | xong |
| FR-66 | Nội dung chương 6: 10 màn (thành lũy, sông, núi, đồng bằng), quân Tống 6 loại + tướng Tống + trùm chủ tướng Tống; Lý Thường Kiệt (tặng) và Lê Hoàn (mua), 4 lính ★, 2 kỹ năng ★ (Nam quốc sơn hà, Phục kích Chi Lăng), 2 kỹ năng chung, 2 vật phẩm, 4 thẻ | US-02 | xong |
| FR-67 | Giữ trần cấp 30 khi thêm chương: dồn cấp quái Thường chương 4–5 xuống và cân lại (ADR-0017) | US-02 | xong |
| FR-68 | Hai hiệu ứng kỹ năng mới: làm yếu (quái trong vùng giảm công một lúc) và choáng từ kỹ năng gây sát thương (trùm choáng nửa thời gian) | US-02 | xong |
| FR-69 | Tab chương trên bản đồ chỉ ghi số để vừa sáu chương; nhãn trợ năng vẫn đọc "Chương N" | US-02 | xong |
| FR-70 | Nội dung chương 7: 10 màn (làng, đồng bằng, núi, sông, thành lũy), quân Đường 6 loại + tướng giữ thành + trùm Đô hộ Tống Bình; Phùng Hưng (tặng) và Khúc Thừa Dụ (mua), 4 lính ★, 2 kỹ năng ★ (Đánh hổ vật trâu, Dựng quyền tự chủ), 2 kỹ năng chung, 2 vật phẩm, 4 thẻ | US-02 | xong |
| FR-71 | Hiệu ứng kỹ năng mới: tháo chạy (quái trúng đòn quay về nhà mình, không đánh một lúc; trùm nửa thời gian) | US-02 | xong |
| FR-72 | Sau trần cấp 30: cấp quái Thường đứng ở 30, mỗi màn có hệ số uy lực nhân máu/công quái; bước Quân địch hiện "uy lực +N%" (ADR-0018) | US-02 | xong |
| FR-73 | Hàng tab vừa bảy chương trở lên: tiêu đề bản đồ rút còn tên nhân vật khi tab chiếm chỗ trên màn hình nhỏ, và khi vẫn chật thì hàng tab đổi thành bộ bước "‹ N ›" | US-02 | xong |
