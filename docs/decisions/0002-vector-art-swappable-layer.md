# ADR-0002 · Hình vector kiểu Đông Hồ do Claude dựng trước, lớp hình thay được

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-15

## 1. Bối cảnh

Người dùng không có họa sĩ hay nguồn hình nào, nhưng muốn hình mượt, sắc nét và
mang thương hiệu Việt. Game cần hàng chục nhân vật, mỗi nhân vật có chuyển động
đứng, đi, đánh, trúng đòn, ngã.

## 2. Quyết định

Làm hai giai đoạn. Giai đoạn 1: Claude dựng hình vector theo phong cách tranh
Đông Hồ có đổ bóng mềm. Mỗi nhân vật ghép từ bộ phận và chuyển động bằng rig.
Vector được chuyển thành texture theo mật độ điểm ảnh của thiết bị. Mỗi đơn vị
trỏ tới một "rig id". Giai đoạn 2: viết bộ hướng dẫn vẽ để thay bằng ảnh PNG từng
bộ phận do AI hoặc họa sĩ tạo, cùng tên bộ phận và điểm khớp, không sửa logic.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Kho asset có sẵn (itch.io, CraftPix, Kenney…) | Không có anh hùng Việt; ra chất Nhật hay Trung; nhiều phong cách lẫn lộn |
| AI vẽ ảnh ngay từ đầu | Khó giữ một phong cách cho hàng chục nhân vật; phải tách bộ phận; chặn tiến độ trong lúc chờ hình |
| Thuê họa sĩ ngay | Tốn tiền và thời gian trước khi biết game có vui không |
| Pixel art | Người dùng muốn "mượt và sắc nét"; pixel art khó cho hoạt ảnh mượt |

## 4. Hệ quả

**Được:**
- Không bị chặn vì thiếu hình; một phong cách đồng bộ; nhẹ máy.

**Mất / phải chấp nhận:**
- Độ chi tiết thấp hơn tranh vẽ tay ở giai đoạn 1.
- Rig và tên bộ phận thành hợp đồng mà hình giai đoạn 2 phải tuân theo.

**Điều kiện xem lại quyết định này:** khi có hình AI hoặc họa sĩ đủ cho một
chương thì mở giai đoạn 2.
