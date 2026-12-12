# Cài đặt · Đồ rơi của trùm · Địa hình Sông: thiết kế

> **Liên quan:** FR-10 · FR-14 · FR-17 · FR-22 · FR-25 · FR-26 · ADR-0007 · chương 1 §5.11, §5.12, §7, §8
> **Ngày:** 2026-12-12
> **Trạng thái:** đã làm (đợt 4 của lộ trình product owner)

Ba việc còn sót từ buổi brainstorm chương 1. Product owner đã chốt phạm vi: **không có âm
thanh**, nên Cài đặt không có thanh âm lượng.

## 1. Cài đặt (FR-25)

**Đặt ở đâu.** Thêm tab thứ năm "Cài đặt" trên thanh trên của Hub, cùng kiểu với bốn tab cũ.
Một nút bánh răng riêng cần vẽ biểu tượng bằng code và không có chữ (e2e tìm nút theo chữ),
còn tab thì dùng lại `drawButton` và khung panel sẵn có. Năm tab thu từ 158 xuống 144 px
vẫn vừa giữa nút "Tiêu đề" và số vàng, kể cả trên điện thoại nằm ngang.

**Nội dung.**
- *Giảm chuyển động*: Tự động (theo `prefers-reduced-motion` của máy) / Bật / Tắt, kèm dòng
  nói đang ở trạng thái nào và vì sao.
- *Ngôn ngữ*: Tiếng Việt, cố định (bản này chỉ có một file ngôn ngữ).
- *Phím trên máy tính*: danh sách chỉ đọc (1–0, J K L, Space, A D / ← →, Esc / P). Đổi phím
  vẫn là FR-18, chưa làm. Test chạy từng phím trong danh sách qua `InputMapper` thật, nên
  danh sách không lệch được khỏi bàn phím của trận.
- *Xóa dữ liệu*: chạm lần đầu chỉ hiện ô xác nhận ngay trong panel ("Xóa hẳn" / "Giữ lại"),
  không dùng hộp thoại trình duyệt. Xóa = ghi một profile mới (`resetProfile`), anh hùng tặng
  quay lại.
- Hiện số sát thương: game chưa có tính năng này, nên không có công tắc.

**Giảm chuyển động nối vào đâu.** Mọi chỗ đã kiểm giảm chuyển động đều gọi
`prefersReducedMotion()` (trận, HUD, thẻ, kết quả, lò rèn). Hàm đó giờ trả
`resolveReducedMotion(lựa chọn, máy)`; lựa chọn được nạp vào `platform/device` mỗi lần đọc
save (màn tiêu đề, Hub) và mỗi lần đổi trong Cài đặt. Không phải sửa từng nơi gọi. Lò rèn
đọc giá trị mỗi khung hình, nên đổi xong là có hiệu lực ngay, không cần dựng lại Hub.

| Cách đã cân nhắc | Đánh đổi | Kết quả |
| --- | --- | --- |
| Truyền lựa chọn xuống mọi nơi gọi | Đụng hàng chục chỗ, dễ sót | Loại |
| Biến trạng thái trong `platform/device`, hàm cũ đọc nó | Một chỗ sửa; trạng thái toàn cục nhỏ, có test | **Chọn** |

**Lưu.** `settings` thêm `reducedMotion: "auto" | "on" | "off"`. Đổi hình dạng nên save lên
**v2**, có `MIGRATIONS[1]` (giữ nguyên mọi thứ, thêm `reducedMotion: "auto"`). `volume` vẫn
giữ trong save để khi có âm thanh không phải lên phiên bản lần nữa. Giá trị lạ được sửa về
`auto` và báo `migrated`, như các trường khác.

## 2. Đồ rơi của trùm (FR-22)

Lõi đã có sẵn từ kế hoạch 1: `applyStageResult` bốc một món theo trọng số từ `stage.drops`
bằng RNG có seed, cấp cường hóa ngẫu nhiên trong khoảng của món đó. Đợt này chỉ thêm phần
**đọc** dữ liệu đó, không đổi luật:
- `core/drops.ts`: `dropTable(stage)` (từng món, tỷ lệ theo trọng số, khoảng cấp chung, số
  skill/item) và `isNewDrop(gear, drop)` (người chơi chưa có bản nào khác của món này).
- Màn chuẩn bị của màn trùm có ô "Trùm có thể rơi": biểu tượng từng món trong bảng và dòng
  "Rơi 1 trong 12 món (6 kỹ năng, 6 vật phẩm), +0 đến +2". Trên điện thoại bỏ hàng biểu tượng, giữ chữ.
- Bảng kết quả: đồ rơi thành một khung nổi bật riêng (nền vàng sáng, biểu tượng trong ô giấy,
  "Đồ rơi · Vật phẩm", tên + cấp cỡ lớn, dấu "Mới!" đỏ son khi là món mới), bật lên sau bảng
  trừ khi giảm chuyển động.

Bản đồ chương không thêm gì: nút màn trùm đã có nhãn "Trùm", chi tiết đồ rơi nằm ở màn chuẩn
bị, nơi người chơi quyết định vào trận.

## 3. Địa hình Sông (FR-26)

`river` đã có trong kiểu `TerrainId`, tên "Sông" và lớp nền xa (dải nước, nhà sàn, thuyền),
nhưng chưa màn nào dùng và mặt đất chỉ là dải đất nâu. Đợt này:
- Mặt đất riêng cho sông: **bè tre** (hai cây tre buộc dây, mặt trên đúng đường đứng) nổi trên
  dải nước có gợn sóng; phần dưới dải đất là nước (`groundUnderToken`). Vẫn vẽ bằng code, ảnh AI
  sau này vào qua `SCENERY_ART` (`river_far`) như các địa hình khác.
- **Màn 1-6 đổi từ Làng sang Sông.** Địa hình chỉ ảnh hưởng luật chơi qua `hero.affinity`, và
  chương 1 không có anh hùng nào hợp Làng hay Sông, nên không màn nào được/mất buff và dải tỷ
  lệ thắng không đổi (`pnpm test` chạy lại 10 band test, đều qua). Màn 1-1 giữ Làng để chương
  vẫn đủ 4 địa hình ban đầu cộng Sông.
- Chữ buff địa hình (`ui/terrainBuff.ts`) đã phủ Sông: không anh hùng nào hợp thì báo "Không có
  buff địa hình ở màn này"; test giả lập một anh hùng hợp Sông để chắc các dòng chữ đúng khi
  chương sau có (ví dụ một anh hùng thủy chiến).

## 4. Không làm

- Âm thanh và thanh âm lượng (product owner hoãn).
- Đổi phím (FR-18).
- Thêm anh hùng hợp Sông: thuộc nội dung chương 2+.
