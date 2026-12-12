# ADR-0010 · Màu bậc cho ô đồ và ô nhân vật; bảng thông tin vẽ trên scene, giữ để xem trên cảm ứng

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-40 · FR-41 · FR-42 · NFR-A11Y-01 · NFR-A11Y-03 · ADR-0005

## 1. Bối cảnh

Owner duyệt: ô đồ đổi màu theo +N (+3 xanh lá, +6 xanh dương, +9 bậc trên cùng viền vàng), ô nhân
vật theo cấp (6 xanh lá, 11 xanh dương, 16 bậc trên cùng, 20 vàng), và một bảng thông tin khi rê
chuột hoặc giữ lên kỹ năng/vật phẩm. Yêu cầu gốc gọi bậc trên cùng là "tím", nhưng MASTER
(ADR-0005) dành tím cho phe địch. HUD bấm kỹ năng ngay lúc chạm xuống.

## 2. Quyết định

- Bậc là **nền nhạt + viền trong 2 px** bên trong viền mực 3 px; bậc trên cùng thêm **vòng đặc**
  ngoài (không blur). Token mới ở MASTER §2b; `tiers.ts` là hàm thuần, test kiểm tương phản chữ.
- Bậc trên cùng là **hồng sen** (`tierRose` `#EFC6D6`, viền `#B3476F`), không phải tím (phán quyết
  khi review): ngả đỏ (R > B) còn tím địch ngả lam, nên luật "tím chỉ phe địch" giữ nguyên. Nền hồng
  sen tối hơn nền xanh dương ≥ 0,08 độ sáng để người mù màu đỏ vẫn tách được hai bậc.
- Bảng thông tin là **một đối tượng mỗi scene** (`Popover.for(scene)`), vẽ thẳng lên scene, không
  nằm trong layer của panel: Hub vẽ lại panel mỗi lần đổi, layer bị hủy, bảng thì Hub ẩn chủ động.
- Nội dung lấy từ `describeGear` (thuần) theo đúng công thức của core (`skillPower`,
  `skillCooldownMs`, item `pct × (1 + plus × plusPct)`); trong trận truyền thêm `cfg.mods`.
- Cảm ứng: **giữ 400 ms** mở bảng và nuốt lần nhả. Nút kỹ năng trên cảm ứng lún xuống ngay khi
  chạm nhưng **bấm khi nhả**, trừ khi lần giữ đã mở bảng; ngón tay xê dịch trên nút không hủy. Chuột
  vẫn bấm khi nhấn xuống, rê chỉ xem. Nhấc tay ở bất kỳ đâu cũng hủy lần giữ đang chờ.
- Đếm giờ giữ bằng đồng hồ thật (`setTimeout`, `performance.now`), không bằng `scene.time`:
  đồng hồ Phaser chạy theo delta khung bị chặn, khung chậm làm 400 ms thành hơn 1 s.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Tím hoa cà nhạt cho bậc trên cùng (bản đầu) | Trái luật màu phe (MASTER §2); review chốt đổi sang hồng sen |
| Đổi cả viền mực ngoài sang màu bậc | Mất nét mực chữ ký (MASTER §4); ô cạnh nhau trông như hai phong cách |
| Bậc chỉ bằng huy hiệu chữ ("Hiếm") | Owner muốn nhìn màu; thêm chữ vào ô 92 px làm chữ dưới sàn 12 px |
| Bảng thông tin làm DOM overlay | Phải đồng bộ tỷ lệ canvas và font; e2e đọc chữ qua `__duckUi` của Phaser |
| Giữ bấm kỹ năng khi chạm xuống và mở bảng sau 400 ms | Kỹ năng đã bấm rồi mới hiện bảng: giữ để xem lại tốn năng lượng |

## 4. Hệ quả

**Được:** một nguồn số liệu cho cửa hàng, lò rèn và HUD; bậc đọc được ở mọi panel với cùng token.

**Mất / phải chấp nhận:** trên cảm ứng kỹ năng bắn chậm hơn bằng thời gian ngón tay còn trên nút
(nhả mới bấm; nút lún ngay để báo đã nhận). Ô được chọn không còn nền vàng `nghe-hi`; chọn chỉ còn
vòng `son`.

**Điều kiện xem lại quyết định này:** chơi thử thấy bấm kỹ năng trên điện thoại bị trễ, hoặc người
chơi lẫn bậc hồng sen với bậc xanh dương hay với phe địch.
