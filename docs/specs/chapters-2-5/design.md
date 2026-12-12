# Chương 2–5 · Thiết kế nội dung

> **Liên quan:** spec gốc `docs/specs/chapter-1/design.md` (§5.1 chiến dịch, §5.12 địa hình, §6 nội dung chương 1) · ADR-0002 · ADR-0004 · ADR-0005
> **Ngày:** 2026-12-12 · **Trạng thái:** chốt theo yêu cầu người dùng (làm tới chương 5, đủ Bà Triệu, Lý Bí, Mai Thúc Loan; thứ tự chương do Claude quyết)

Bộ khung (core, hub, battle, rig) dùng lại nguyên. Mỗi chương chỉ thêm **dữ liệu + hình**.

## 1. Luật chung cho mọi chương mới

- 10 màn/chương, màn 10 là trùm. Mở khóa tuần tự xuyên chương: màn 1 của chương N mở khi thắng màn 10 chương N−1.
- Mỗi chương: **1 anh hùng tặng** khi mở chương + **1 anh hùng mua** bằng vàng; mỗi anh hùng 2 lính ★; **6 quân địch + 1 tinh nhuệ + 1 trùm**; **2 skill riêng ★** (1/anh hùng); thêm **2 skill chung + 2 item + 4 thẻ** mới (thẻ của skill/lính mới).
- Lính chung của chương 1 dùng tiếp mọi chương. Anh hùng các chương trước dùng được ở chương sau (đúng spec §5.4 "chọn anh hùng trước mỗi màn").
- Quái mạnh dần: hệ số chương nhân thêm `CHAPTER_SCALING` trên công thức màn hiện có (Claude đề xuất ×1,25 máu/công mỗi chương, cân bằng lại bằng `pnpm sim` với `expectedProfileAt` mở rộng theo chương).
- Phe địch chỉ gọi bằng tên đạo quân lịch sử như sách giáo khoa; không nhắc quốc gia hiện đại; không miệt thị; trang phục cách điệu.
- Buff địa hình: anh hùng hợp địa hình và lính ★ của người đó **+15% máu và công** (spec §5.12), hiển thị rõ trên Chuẩn bị và HUD.

## 2. Bảng nội dung

### Chương 2 · Hai Bà Trưng — quân Hán, quân Ngô
| Loại | Nội dung |
| --- | --- |
| Anh hùng tặng | **Hai Bà Trưng** (một thẻ đôi cưỡi voi, địa hình mạnh: đồng bằng). Skill ★ **Hịch Mê Linh**: hô hiệu, mọi lính ta +25% công 6 s |
| Lính ★ | **Nữ binh** (bộ binh nhanh, rẻ) · **Voi chiến Mê Linh** (kỵ/húc, đỡ đòn) |
| Anh hùng mua | **Bà Triệu** (cưỡi voi, mạnh ở rừng núi). Skill ★ **Voi xung trận**: voi lao một đường, hất ngã quân địch |
| Lính ★ | **Nghĩa binh Cửu Chân** (giáo) · **Cung nỏ núi** (tầm xa) |
| Quân địch | lính kích Hán · cung nỏ Hán · khiên lớn · kỵ binh · lâu thuyền thủy binh (đi chậm, máu trâu) · quan sai (tăng sức mạnh) · tinh nhuệ: hiệu úy · trùm: **thái thú** |
| Địa hình | làng, đồng bằng, rừng núi, sông |

Đã làm (2026-12-12). Phán quyết khi làm (id trùng tên hình, quà vào ở cấp anh hùng mạnh nhất, mô phỏng vẫn chơi Gióng, hình và bảng bộ phận) ở `docs/specs/chapter-2/design.md`.

### Chương 3 · Lý Bí — quân Lương, quân Đường
| Loại | Nội dung |
| --- | --- |
| Anh hùng tặng | **Lý Bí (Lý Nam Đế)** (thành lũy). Skill ★ **Vạn Xuân**: dựng lũy gỗ chắn, hồi máu nhà |
| Lính ★ | **Quân Vạn Xuân** (khiên giáo) · **Nỏ thành** (tầm xa mạnh, chậm) |
| Anh hùng mua | **Mai Thúc Loan (Mai Hắc Đế)** (đồng bằng). Skill ★ **Nghĩa quân Hoan Châu**: gọi 3 nghĩa binh tạm thời |
| Lính ★ | **Nghĩa binh Hoan Châu** (bộ binh đông) · **Dân phu khiêng đá** (ném đá, đánh lan) |
| Quân địch | lính giáo Lương · cung Lương · kỵ Đường · khiên Đường · máy bắn đá (tầm xa, đánh lan) · thầy tướng (tăng tốc) · tinh nhuệ: đô úy · trùm: **đô hộ** |
| Địa hình | thành lũy, đồng bằng, làng, núi |

### Chương 4 · Ngô Quyền — quân Nam Hán, quân Nguyên Mông
| Loại | Nội dung |
| --- | --- |
| Anh hùng tặng | **Ngô Quyền** (sông/biển). Skill ★ **Cọc Bạch Đằng**: cọc nhọn trồi lên dòng sông, gây sát thương + làm chậm |
| Lính ★ | **Thủy binh thuyền nhẹ** (nhanh) · **Lính đóng cọc** (dựng chướng ngại) |
| Anh hùng mua | **Trần Hưng Đạo** (sông/biển + đồng bằng). Skill ★ **Hịch tướng sĩ**: toàn quân +20% máu và hồi 15% máu |
| Lính ★ | **Cảm tử quân "Sát Thát"** (đánh mạnh, máu thấp) · **Thủy binh nhà Trần** (giáo) |
| Quân địch | lính thủy Nam Hán · thuyền chiến · kỵ cung Nguyên · thiết kỵ Nguyên · lính khiên · pháp sư trống trận · tinh nhuệ: vạn hộ · trùm: **nguyên soái** |
| Địa hình | **sông/biển** (mới), làng, đồng bằng, núi |

### Chương 5 · Quang Trung — quân Minh, quân Thanh
| Loại | Nội dung |
| --- | --- |
| Anh hùng tặng | **Quang Trung (Nguyễn Huệ)** (đồng bằng). Skill ★ **Thần tốc**: toàn quân +60% tốc độ 6 s, lính triệu ra hồi nhanh |
| Lính ★ | **Quân Tây Sơn khiêng võng** (bộ binh nhanh) · **Voi chiến Tây Sơn** |
| Anh hùng mua | **Lê Lợi** (rừng núi). Skill ★ **Lam Sơn tụ nghĩa**: phục binh xuất hiện phía trước, đánh úp |
| Lính ★ | **Nghĩa quân Lam Sơn** (giáo) · **Hỏa hổ** (ống phun lửa, đánh lan) |
| Quân địch | lính giáo Minh · hỏa thương · kỵ Thanh · khiên mây Thanh · pháo binh (tầm rất xa) · tướng trống · tinh nhuệ: đề đốc · trùm: **tổng đốc** |
| Địa hình | đồng bằng, thành lũy, rừng núi, làng |

## 3. Hình

Mỗi nhân vật mới: hình toàn thân (Recraft hoặc Gemini) theo `docs/art/agent-brief.md` + **bảng bộ phận 4×3** theo hợp đồng trong `docs/specs/chapter-1-polish/plan.md` (mẫu `humanoid` / `quadruped` / `chariot`; anh hùng cưỡi voi dùng `quadruped` + người cưỡi gắn trên lưng — mẫu mới `rider`: thân thú như quadruped, ô accessory = người cưỡi nửa thân). Nền xa mỗi địa hình mới (sông). Cổng nhà ta và trại địch mỗi chương đổi màu cờ/biểu tượng (dùng lại 2 hình cơ sở, đổi tông bằng code).

Nếu Gemini hết lượt: chuyển sang công cụ khác qua Claude in Chrome trên máy người dùng (ChatGPT, Bing Image Creator).

## 4. Việc để người làm quyết

Chỉ số, giá, quota từng màn (cân bằng bằng `pnpm sim`), tên hiển thị chi tiết, màu cờ từng chương, thứ tự địa hình trong 10 màn.
