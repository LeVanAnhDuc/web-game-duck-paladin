# ADR-0007 · Save v2 lưu cài đặt; giảm chuyển động = lựa chọn trong save ghi đè cài đặt của máy

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-14 · FR-25 · ADR-0003

## 1. Bối cảnh

Tab Cài đặt (FR-25) cho chọn giảm chuyển động Tự động / Bật / Tắt. Trước đó mọi chỗ trong game
gọi `prefersReducedMotion()` chỉ đọc `prefers-reduced-motion` của máy, và `settings` trong save
(v1) chỉ có `volume`. Lựa chọn phải lưu qua lần mở sau, và phải áp cho mọi nơi đang kiểm.

## 2. Quyết định

`settings` thêm `reducedMotion: "auto" | "on" | "off"`, save lên **v2** với `MIGRATIONS[1]`
(giữ nguyên tiến trình, đặt `"auto"`). Giá trị lạ được sửa về `"auto"` và báo `migrated`.
Lựa chọn được nạp vào `platform/device` mỗi lần đọc save (màn tiêu đề, Hub) và mỗi lần đổi;
`prefersReducedMotion()` trả `resolveReducedMotion(lựa chọn, máy)` (luật thuần ở
`core/settings.ts`): `auto` theo máy, `on`/`off` ghi đè máy. `volume` vẫn giữ dù chưa có âm thanh.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Thêm trường mà không nâng phiên bản (để `build` tự điền mặc định) | Hình dạng save đổi mà số phiên bản không đổi thì bản build cũ đọc save mới không biết; migration có test rõ ràng hơn |
| Lưu lựa chọn ở một khóa localStorage riêng | Hai nguồn sự thật; "Xóa dữ liệu" và sao lưu phải nhớ cả hai |
| Truyền lựa chọn xuống từng nơi gọi | Hàng chục chỗ, dễ sót; nơi mới thêm sau dễ quên |
| Bỏ `volume` khỏi save | Khi có âm thanh lại phải lên v3 |

## 4. Hệ quả

**Được:**
- Mọi chỗ đã gọi `prefersReducedMotion()` theo lựa chọn mà không phải sửa; chỗ mới chỉ cần gọi hàm đó.
- Save v1 đọc được, tiến trình giữ nguyên (test unit + e2e).

**Mất / phải chấp nhận:**
- Một biến trạng thái toàn cục nhỏ trong `platform/device`; quên nạp lại sau khi đọc save thì dùng lựa chọn cũ.
- Đối tượng tạo một lần với cờ `reduced` cố định (trận, HUD) chỉ đổi ở lần dựng sau; lò rèn đọc mỗi khung hình.
- Save do bản này ghi (v2) bị bản build cũ báo `tooNew` (không ghi đè, đã có sao lưu).

**Điều kiện xem lại quyết định này:** khi có nhiều cài đặt cần áp ngay giữa trận, hoặc khi thêm âm thanh (hiện hoặc bỏ `volume`).
