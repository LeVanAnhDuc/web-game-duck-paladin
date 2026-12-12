# ADR-0005 · Token thiết kế theo Đông Hồ + bóng mềm, chữ Baloo 2 + Be Vietnam Pro

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-15 · NFR-A11Y-01 · NFR-A11Y-03 · ADR-0002

## 1. Bối cảnh

Trước mọi giao diện cần một nguồn token duy nhất (`docs/design-system/duck-paladin/MASTER.md`).
Người dùng đã duyệt phong cách "tranh Đông Hồ + đổ bóng mềm" và bố cục HUD v4 trong buổi
brainstorm. Bước 1 của `design-bootstrap` (`ui-ux-pro-max`) trả về gợi ý chung cho thể loại
"arcade game".

## 2. Quyết định

Giữ nguyên các ràng buộc a11y/UX của bước 1 (tương phản 4.5:1, vùng bấm 44 px, focus thấy
được, reduced-motion, không emoji làm icon). Thay toàn bộ lựa chọn thẩm mỹ: bảng màu dân gian
(giấy dó, mực, đỏ son, vàng nghệ, chàm, lục; tím chỉ cho phe địch), chữ **Baloo 2** 800 cho tiêu
đề/số và **Be Vietnam Pro** cho nội dung (cả hai có dấu tiếng Việt), yếu tố chữ ký là "khung gỗ
sơn son thếp vàng + nét mực 3 px có bóng".

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Đề xuất bước 1: Pixel Art, nền tối `#0F172A`, đỏ `#DC2626` + xanh `#2563EB` + xanh lá neon, font Press Start 2P / VT323 | Mặc định chung của "game arcade"; trái với phong cách đã duyệt; font pixel không có dấu tiếng Việt đầy đủ |
| Một họ chữ cho mọi vai trò | Quy tắc dự án yêu cầu ≥ 2 họ; tiêu đề cần chất "khắc gỗ" mà font nội dung không có |
| Paytone One cho tiêu đề | Đậm nhưng góc cạnh, hợp poster hơn nhân vật chibi tròn |

## 4. Hệ quả

**Được:**
- Nhận ra chất Việt ngay từ ảnh chụp màn hình; một bộ token cho cả vector giai đoạn 1 và hướng dẫn vẽ giai đoạn 2.

**Mất / phải chấp nhận:**
- Mockup HUD v4 phải sửa nút 38–40 px lên ≥ 44 px và thay emoji bằng icon SVG.
- Phải tự host 2 họ chữ (tăng dung lượng tải ~150–250 KB với subset Latin + Việt).

**Điều kiện xem lại quyết định này:** khi hình vẽ giai đoạn 2 (AI/họa sĩ) đổi tông màu đáng kể.
