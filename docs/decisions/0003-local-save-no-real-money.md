# ADR-0003 · Chỉ dùng vàng trong game, lưu tiến trình trên máy người chơi

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-12 · FR-14

## 1. Bối cảnh

Anh hùng, skill và item có thể "mua". Mua bằng tiền thật sẽ kéo theo tài khoản,
máy chủ chống gian lận, cổng thanh toán Việt Nam và thủ tục phát hành game.
Người dùng muốn public miễn phí cho cộng đồng.

## 2. Quyết định

Chỉ có vàng kiếm được trong game. Không tài khoản, không máy chủ. Tiến trình lưu
trong localStorage dưới dạng một bản lưu có trường `version` và hàm chuyển đổi
giữa các phiên bản, để sau này có thể gắn tài khoản hoặc đồng bộ mà không phải
đổi cấu trúc dữ liệu.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Nạp tiền thật | Cần backend, thanh toán, pháp lý; nhiều việc gấp nhiều lần, không cần để public |
| Có tài khoản nhưng không nạp tiền | Thêm máy chủ và chi phí chỉ để đồng bộ tiến trình, chưa cần ở bản đầu |

## 4. Hệ quả

**Được:**
- Đặt tĩnh miễn phí; ra mắt nhanh; không giữ dữ liệu cá nhân.

**Mất / phải chấp nhận:**
- Xóa dữ liệu trình duyệt là mất tiến trình; người chơi sửa được bản lưu (không quan trọng vì không có tiền thật).
- Không chơi tiếp được trên thiết bị khác.

**Điều kiện xem lại quyết định này:** khi cần chơi nhiều thiết bị hoặc có kế
hoạch kiếm tiền.
