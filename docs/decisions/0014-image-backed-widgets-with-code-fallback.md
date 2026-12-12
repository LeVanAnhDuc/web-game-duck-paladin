# ADR-0014 · Widget vẽ bằng ảnh 9-slice, giữ bản vẽ code làm dự phòng

> **Ngày:** 2026-12-13
> **Trạng thái:** accepted
> **Liên quan:** FR-55 · FR-41 · NFR-A11Y-01 · NFR-A11Y-03 · ADR-0002 · ADR-0005 · ADR-0010

## 1. Bối cảnh

Owner vẽ bằng AI một bộ UI kiểu Đông Hồ: khung bảng son viền vàng có hoa văn ở góc, bảng 4×3 widget
(nút thường/nhấn/tắt, nút tròn, tab đang chọn/không, ô đồ thường/đang chọn, dải tiêu đề, huy hiệu
vàng, khung và ruột thanh) và ảnh sân đình cho Hub. Mọi widget hiện vẽ bằng code (`drawButton`,
`paperPlate`, `cellPlate`/`tierPlate`, `Bar`) và được gọi từ hàng chục chỗ, kể cả panel của nhánh
song song (bước "Quân địch", dòng kỹ năng ở Doanh trại).

## 2. Quyết định

- `pnpm art:import` cắt bảng widget theo lưới, xóa nền trắng (giữ giấy bên trong khung), dựng
  khung bảng đối xứng từ góc trên-trái, **đo inset 9-slice** và hộp trong của từng phần, đóng gói
  một atlas `public/art/ui/ui.png` + `UI_ART` trong manifest (`src/art/uiKit.ts`, thuần, có test).
- Widget dùng chung tự chọn: có `UI_ART` + texture đã nạp + WebGL → vẽ bằng `NineSlice`; không thì
  vẽ code như cũ. Chữ ký hàm không đổi, nên mọi panel (kể cả panel mới) tự có ảnh.
- Các hàm vẽ "tấm" nhận một `Graphics` mà caller thêm vào layer **sau khi** vẽ. Ảnh được buộc vào
  Graphics đó qua một handle (`underlay` → `PlateArt`): nằm ngay dưới nó trong container nó rơi vào, hủy cùng nó, bỏ khi nó
  `clear()`. Graphics vẫn vẽ phần theo token lên trên: nền bậc, viền trong bậc, vòng chọn, vầng.
- Màu bậc (FR-41) giữ là màu token vẽ code lên trên ảnh ô; chữ luôn nằm trên màu token đã kiểm
  tương phản. Ruột thanh nhập dạng xám rồi `setTint` màu phe (son / tím / nghệ / mana).
- `?ui=code` ép bản vẽ code để so sánh và kiểm thử dự phòng.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Thêm tham số `scene/layer` cho mọi hàm vẽ tấm | Sửa hàng chục chỗ gọi; nhánh song song phải rebase khó; panel mới quên tham số là mất ảnh |
| Tô màu bậc bằng `setTint` lên ảnh ô | Nhân màu làm khung son đục và tối; khó giữ tương phản chữ đã kiểm |
| Ảnh riêng cho mỗi phần (13 file) | 13 request, 13 texture; atlas một lần nạp, một texture |
| Bỏ hẳn bản vẽ code | Mất đường lui khi thiếu ảnh, khi chạy Canvas, và cho test/so sánh |

## 4. Hệ quả

**Được:** UI theo bộ ảnh đã duyệt ở mọi tab Hub, tiêu đề, bảng tạm dừng/kết quả, thanh và nút tạm
dừng trong trận mà không đổi bố cục hay vùng chạm; panel mới tự có ảnh.

**Mất / phải chấp nhận:** ảnh dưới một Graphics chỉ vào đúng chỗ từ khung vẽ kế tiếp (một lượt
đồng bộ mỗi scene trước khi vẽ: đặt chỗ, theo ẩn/alpha của Graphics, bỏ khi Graphics bị hủy hay
`clear`); không có method nào của Graphics bị vá. Hub tải thêm ~640 KB lần đầu (atlas 305 KB + ảnh sân
đình JPEG 343 KB). Hoa văn góc khung bảng có thể nằm dưới chữ sát góc.

**Điều kiện xem lại quyết định này:** khi cần widget đổi trạng thái có hoạt ảnh (tween ảnh), hoặc
khi có bộ UI thứ hai (đổi giao diện) — lúc đó nên có lớp widget đối tượng thay cho hàm vẽ.
