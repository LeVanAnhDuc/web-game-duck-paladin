# ADR-0001 · Dùng Phaser + TypeScript + Vite, luật chơi tách khỏi phần vẽ

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-01 · FR-02

## 1. Bối cảnh

Game thủ thành theo làn ngang, chạy trên trình duyệt điện thoại (màn ngang) và
máy tính, đặt tĩnh không có backend. Cần có camera bám nhân vật, nền nhiều lớp,
cảm ứng và bàn phím, hàng chục đơn vị trên sân ở 60 fps, và số liệu cân bằng
chỉnh được nhiều lần. Workspace dùng pnpm 10 và TypeScript.

## 2. Quyết định

Dùng Phaser làm engine, TypeScript và Vite để build, pnpm để quản lý gói. Toàn
bộ luật chơi nằm trong `src/core/`, viết TypeScript thuần, không import Phaser,
chạy bước cố định với RNG có seed. Các scene Phaser chỉ đọc trạng thái core để
vẽ và gửi lệnh vào core.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| PixiJS + React | Phải tự viết camera, input, âm thanh, vòng lặp: khoảng gấp đôi phần nền móng trước khi chơi được |
| Canvas/SVG tự viết | Làm lại mọi thứ Phaser có sẵn; SVG chậm khi đông đơn vị trên điện thoại yếu |
| Godot/Unity xuất web | Bản tải hàng chục MB, chậm trên điện thoại, lệch hệ pnpm/TS của workspace |

## 4. Hệ quả

**Được:**
- Có sẵn camera, scale manager, input, tween, particle, âm thanh.
- Core thuần TS test được bằng Vitest, và chạy được mô phỏng cân bằng không cần màn hình.

**Mất / phải chấp nhận:**
- Màn hình nhiều chữ (cửa hàng, chọn thẻ) làm trong Phaser cực hơn làm bằng HTML.
- Phải giữ kỷ luật không để logic lọt vào scene.

**Điều kiện xem lại quyết định này:** nếu menu/cửa hàng trong Phaser quá tốn
công, có thể chuyển riêng phần đó sang lớp HTML phủ lên. Khi đó cần ADR mới.
