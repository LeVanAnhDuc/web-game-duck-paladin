# Chương 2 · Hai Bà Trưng: phán quyết khi làm

> **Liên quan:** `docs/specs/chapters-2-5/design.md` §1–§2 (thiết kế gốc, chốt) · `plan.md` · FR-31…FR-35 · ADR-0009
> **Ngày:** 2026-12-12 · **Trạng thái:** đã làm trên `feat/chapter-2`

Thiết kế gốc chốt **nội dung**. File này chỉ ghi những chỗ thiết kế để ngỏ hoặc phải chỉnh khi
làm, kèm lý do. Số liệu nằm trong `src/content/chapter2/`, không chép lại ở đây.

## 1. Id và hình

Id trong dữ liệu đặt **trùng tên file hình** trong `assets/incoming`, nên `pnpm art:import` nhận
thẳng, không cần bảng ánh xạ:

| Thiết kế | Id | Hình |
| --- | --- | --- |
| Hai Bà Trưng · Bà Triệu | `haibatrung` · `batrieu` | có (toàn thân) |
| Nữ binh · Voi chiến Mê Linh | `nu_binh` · `voi_me_linh` | có |
| Nghĩa binh Cửu Chân · Cung nỏ núi | `nghia_binh_cuu_chan` · `cung_no_nui` | có |
| lính kích · cung nỏ · khiên lớn · kỵ binh · lâu thuyền | `han_kich` · `han_no` · `han_khien` · `han_ky` · `han_thuy` | có |
| quan sai · hiệu úy · thái thú | `han_quansai` · `han_hieuuy` · `han_thaithu` | có (thêm sau, cùng đợt) |

Danh sách lính trong thiết kế khớp đúng 4 hình lính đã vẽ, nên **không phải đổi đội hình**.
10 id chạy rig từ bảng bộ phận; `haibatrung`, `batrieu`, `han_ky` (người cưỡi, chờ mẫu `rider`) và `voi_me_linh` (bảng bị cắt hỏng, giữ lại) chạy hình toàn thân + rig-lite (thở,
nhún khi đi, lao khi đánh). Hình PNG của Gemini nằm trên giấy kem đục và rộng ~1250 px, nên
lúc nhập được xóa nền theo màu giấy ở viền và thu về tối đa 512 px (FR-35).

"Quân Ngô" trong tiêu đề chương chưa có quân riêng: cả 8 quân địch là quân Hán (đủ số 6 + tinh
nhuệ + trùm của §1). Để lại cho người duyệt nếu muốn tách.

## 2. Luật

- **Thứ tự và mở khóa** (ADR-0009): 2-1 mở khi thắng 1-10 ở bất kỳ độ khó nào. Bản đồ có tab
  "Chương 1 / Chương 2"; tab khóa ghi điều kiện mở. Vào Hub mặc định ở chương mới nhất đã mở.
- **Quà chương**: Hai Bà Trưng gia nhập ngay khi thắng 1-10 (bảng kết quả báo "… gia nhập!
  Chương 2 đã mở"). Save cũ đã qua chương 1 nhận quà lúc đọc save; không đổi hình dạng save,
  không lên phiên bản (nhánh thẻ đang dùng v3).
- **Cấp khi vào đội** (review, ADR-0009 §5): `ChapterDef.giftLevel` = 17 cho chương 2, không vượt
  anh hùng mạnh nhất đang có; áp cho cả quà lẫn Bà Triệu mua, lính ★ cùng cấp. Vào ở cấp 1 cạnh
  đạo quân cấp ~16 thì không ai dùng (mô phỏng: Hai Bà Trưng cấp 8 thắng 0% ở 2-1). Save sửa
  khi đọc (quà chương) được ghi lại ngay.
- **Bà Triệu** hiện trong Cửa hàng từ đầu nhưng khóa "Mở ở chương 2"; `buyHero` cũng từ chối
  (nên không mua sớm được, kể cả quà giá 0).
- **Địa hình**: Hai Bà Trưng hợp **đồng bằng**, Bà Triệu hợp **núi** ("rừng núi" của thiết kế;
  `bamboo` là rừng tre của chương 1). Mỗi người 3 màn đúng địa hình, trùm ở đồng bằng Mê Linh,
  2 màn Sông có lâu thuyền. Bản đồ chương 1 không nêu tên anh hùng chương sau.
- **Kỹ năng ★** cần 2 hiệu ứng mới trong lõi: `rally` (Hịch Mê Linh: mọi lính +25% công 6 s) và
  `trample` (Voi xung trận: húc 140 sát thương cả đoạn 220 phía trước, đẩy lùi 80). Kỹ năng chung
  mới: Hỏa công (sát thương vùng xa), Khí thế (`rally` 15%). Vật phẩm: Khiên gỗ lim (+15% máu lính
  khiên), Vòng ngọc (−20% thời gian hồi sinh). 4 thẻ: 2 thẻ kỹ năng ★, thẻ Voi chiến Mê Linh, thẻ
  Cung nỏ núi; đặt ở `src/content/chapter2/cards.ts` để không chạm file thẻ của nhánh thẻ.

## 3. Cân bằng

Cùng dải với chương 1 (Dễ 85–97 · Thường 60–80 · Khó 25–50, 0 timeout). Bảng ở
`docs/specs/chapter-1/balance-sim.md` §Chương 2.

**Sàn chơi được cho Hai Bà Trưng** (review): `pnpm test:balance` chạy thêm 3 test
(`chapter2-haibatrung-*`) cho bot chơi bà từ 2-1 (profile nâng cấp bà, lính ★ và thẻ của bà),
Thường ≥ 45% ở 2-1, 2-5, 2-10. Ban đầu bà chỉ thắng 0–18%: bộ của bà không có lính rẻ tầm với
để bot dồn. Đã chỉnh dữ liệu: **Nữ binh** giá 15, tầm 45 (đúng "bộ binh nhanh, rẻ"; hình cầm
giáo), **Hịch Mê Linh** thêm tiếng hô đánh địch phía trước (120, bán kính 90). Kết quả thử:
93 / 55 / 90%. Hai buff tăng công/tốc chồng nhau thì giữ mức mạnh hơn và thời gian dài hơn.

**Mô phỏng vẫn chơi Thánh Gióng ở chương 2** (Claude quyết, `SIM_HERO_BY_CHAPTER` trong
`src/sim/expectedProfile.ts`). Với cùng profile, Hai Bà Trưng thắng ít hơn hẳn: bot này thắng nhờ
kỹ năng đánh vùng (Nhổ tre dọn đám đông), còn Hịch Mê Linh chỉ tăng công lính — đổi riêng kỹ năng
★ của bà sang Nhổ tre là tỷ lệ thắng lên gần bằng Gióng. Cân chương 2 theo bà thì người chơi giữ
Gióng sẽ đi dạo cả chương. Bot chỉ nâng cấp và chọn thẻ cho anh hùng nó đem ra trận.
