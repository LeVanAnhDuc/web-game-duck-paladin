# ui-restyle — thiết kế

> FR-55 · FR-41 · FR-30 · ADR-0014 · ADR-0005 · ADR-0010 · MASTER §6b

## 1. Nguồn ảnh

`assets/incoming/ui/` (commit cùng repo): `panel_frame.png` (khung bảng vuông, giấy dó trong, viền
son dày + chỉ vàng, hoa văn chỉ ở góc), `ui_kit.png` (lưới 4×3 trên nền trắng, mỗi ô một phần, không
chữ), `hub_bg.png` (sân đình 16:9, giữa để trống).

## 2. Nhập (`pnpm art:import`, `src/art/uiKit.ts` thuần)

- Bảng widget: cắt ô (bỏ 16 px mép ô cho đường lưới) → xóa nền trắng bằng loang từ mép qua điểm
  sáng, tách màu trắng thành độ trong (vầng vàng của ô đang chọn giữ được độ mờ) → tab bỏ đường đất
  thừa hai bên → cắt sát → thu 50%. Ruột thanh chuyển xám để tô màu lúc chạy.
- Khung bảng: dựng lại từ góc trên-trái lật ra bốn góc (ảnh gốc lệch và có góc giấy quăn), xóa
  giấy ở giữa (game tự vẽ giấy token, nên bảng có thể trong suốt), thu về 512 px.
- Mỗi phần: inset 9-slice đo tự động (cột/hàng đầu tiên khác cột/hàng giữa) + hộp trong.
- Đóng gói atlas `public/art/ui/ui.png` (màu 6 bit, ~286 KB) + `ui.json` → `UI_ART` trong
  `manifest.generated.ts`. Ảnh sân đình → `public/art/ui/hub_bg.jpg` 1536 px, chất lượng 74 (~343 KB).

## 3. Widget (ADR-0014)

| Widget | Ảnh | Trạng thái |
| --- | --- | --- |
| `paperPlate` (bảng ≥ 200 px) | khung bảng trên giấy token | bảng nhỏ trong trận giữ vẽ code |
| `drawButton` | nút son (chính) · nút xám tô `da` (phụ) · nút xám mờ 60% (tắt) | nhấn: ảnh nút nhấn / tô `da-lo`, chữ lún 2 px |
| `drawButton` `kind: "tab"` | tab đang chọn / không | thanh tab Hub |
| `cellPlate` / `tierPlate` | ô đồ; ô đang chọn khi vòng chọn `son` | nền + viền trong bậc + vầng vẽ token lên trên |
| `plusBadge` | huy hiệu vàng, số mực | |
| `ribbonBehind` / `drawPanelTitle` | dải tiêu đề, chữ `da` | tiêu đề bản đồ, Cài đặt, khẩu hiệu màn tiêu đề |
| `Bar` | khung thanh + ruột xám tô màu phe | khung vượt 3 px để ruột giữ độ cao cũ |
| nút tạm dừng | nút tròn | |

Không có ảnh (thiếu `UI_ART`, chưa nạp, Canvas, `?ui=code`) → mọi widget vẽ code như trước.

## 4. Hub

Ảnh sân đình phủ nền Hub thay trời vẽ code (ảnh đã có trời, núi): bỏ mặt trời và đồi; mây trôi và
đàn cò của FR-30 vẫn chạy nhưng nằm dưới giấy trong suốt của bản đồ nên chỉ thấy mờ (dịu đi), đứng yên
khi giảm chuyển động. Bản đồ là bảng trong suốt (giấy 82%) để thấy sân đình; các tab khác
giấy đặc. Thanh tab trên giữ nền `da`.

## 5. Chữ và chạm

Chữ luôn trên màu token: mực trên nút phụ ≥ 4,5:1, giấy trên son ≥ 3:1 (chỉ Baloo 800 cỡ lớn),
`da` trên dải son ≈ 4,3:1 (tiêu đề cỡ lớn), mực trên huy hiệu nghệ ≈ 7,7:1. Kích thước và vùng chạm
không đổi; sàn chữ 12 px CSS giữ nguyên (`textStyleFor`).

## 6. Không làm

Thẻ chọn giữa trận, ô lính và nút kỹ năng trong trận (đọc nhanh quan trọng hơn trang trí), bảng
thông tin (popover), tab chương trên bản đồ dùng tab ảnh.
