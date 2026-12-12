# ADR-0010 · Màu bậc cho ô đồ và ô nhân vật; bảng thông tin vẽ trên scene, giữ để xem trên cảm ứng

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-40 · FR-41 · FR-42 · NFR-A11Y-01 · NFR-A11Y-03 · ADR-0005

## 1. Bối cảnh

Owner duyệt: ô đồ đổi màu theo +N (+3 xanh lá, +6 xanh dương, +9 tím viền vàng), ô nhân vật theo
cấp (6 xanh lá, 11 xanh dương, 16 tím, 20 vàng), và một bảng thông tin khi rê chuột hoặc giữ lên
kỹ năng/vật phẩm. MASTER (ADR-0005) cấm tím cho phe ta; HUD bấm kỹ năng ngay lúc chạm xuống.

## 2. Quyết định

- Bậc là **nền nhạt + viền trong 2 px** bên trong viền mực 3 px; bậc trên cùng thêm **vòng đặc**
  ngoài (không blur). Token mới ở MASTER §2b; `tiers.ts` là hàm thuần, test kiểm tương phản chữ.
- Tím bậc là **tím hoa cà nhạt** chỉ trên ô giấy của Hub/HUD — một ngoại lệ có giới hạn cho luật
  "tím chỉ phe địch", vì trên chiến trường tím địch là thân lính và chấm bản đồ, không phải ô.
- Bảng thông tin là **một đối tượng mỗi scene** (`Popover.for(scene)`), vẽ thẳng lên scene, không
  nằm trong layer của panel: Hub vẽ lại panel mỗi lần đổi, layer bị hủy, bảng thì Hub ẩn chủ động.
- Nội dung lấy từ `describeGear` (thuần) theo đúng công thức của core (`skillPower`,
  `skillCooldownMs`, item `pct × (1 + plus × plusPct)`); trong trận truyền thêm `cfg.mods`.
- Cảm ứng: **giữ 400 ms** mở bảng và nuốt lần nhả. Vì vậy nút kỹ năng trên cảm ứng chuyển từ
  "bấm khi chạm xuống" sang "bấm khi nhả" (chạm ngắn); chuột vẫn bấm khi nhấn xuống, rê chỉ xem.
- Đếm giờ giữ bằng đồng hồ thật (`setTimeout`, `performance.now`), không bằng `scene.time`:
  đồng hồ Phaser chạy theo delta khung bị chặn, khung chậm làm 400 ms thành hơn 1 s.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Đổi cả viền mực ngoài sang màu bậc | Mất nét mực chữ ký (MASTER §4); ô cạnh nhau trông như hai phong cách |
| Bậc chỉ bằng huy hiệu chữ ("Hiếm") | Owner muốn nhìn màu; thêm chữ vào ô 92 px làm chữ dưới sàn 12 px |
| Bảng thông tin làm DOM overlay | Phải đồng bộ tỷ lệ canvas và font; e2e đọc chữ qua `__duckUi` của Phaser |
| Giữ bấm kỹ năng khi chạm xuống và mở bảng sau 400 ms | Kỹ năng đã bấm rồi mới hiện bảng: giữ để xem lại tốn năng lượng |

## 4. Hệ quả

**Được:** một nguồn số liệu cho cửa hàng, lò rèn và HUD; bậc đọc được ở mọi panel với cùng token.

**Mất / phải chấp nhận:** trên cảm ứng kỹ năng bắn chậm hơn bằng thời gian ngón tay còn trên nút
(nhả mới bấm). Ô được chọn không còn nền vàng `nghe-hi`; chọn chỉ còn vòng `son`.

**Điều kiện xem lại quyết định này:** chơi thử thấy bấm kỹ năng trên điện thoại bị trễ, hoặc người
chơi lẫn tím bậc với phe địch.
