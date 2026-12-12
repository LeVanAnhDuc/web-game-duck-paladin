# ADR-0013 · Mẫu rig `rider`: người ngồi một khối, tay vũ khí hai xương, điểm gắn khai trong code

> **Ngày:** 2026-12-13
> **Trạng thái:** accepted
> **Liên quan:** FR-15 · ADR-0006

## 1. Bối cảnh

Hai Bà Trưng, Bà Triệu (cưỡi voi) và kỵ binh Hán (cưỡi ngựa) không biểu diễn được bằng ba mẫu của ADR-0006: `quadruped` không có người, `chariot` có xe. Bảng 4 × 3 chỉ có 12 ô, không đủ cho một thú bốn chân hai đoạn và một người đủ tay chân. Hai Bà còn ngồi chung một thú.

## 2. Quyết định

Thêm mẫu thứ tư `rider`: thân thú, đầu, đuôi, **người ngồi vẽ liền một khối không có tay cầm vũ khí**, tay vũ khí hai xương (cánh tay, cẳng tay + bàn tay), vũ khí, phụ kiện (cờ), bốn chân thú mỗi chân một mảnh. Người là con của thân thú (ngồi trên lưng), tay vũ khí là con của người; cờ cầm ở chân cán. Thú bước chéo chân như ngựa kéo xe, chân đang bước lên nhấc khỏi đất. Khi tay vung ra sau (lúc giơ kiếm) tay được vẽ sau khối người để không che mặt, vung lên trước thì vẽ trước. Chỗ ngồi trên lưng (`seat`), vai tay vũ khí (`shoulder`), tay cầm cờ (`hold`) và màu nhuộm thú (`mountTint`) là tùy chọn theo id trong `src/scenes/battle/rig/config.ts`, tính trên ảnh đã quay mặt sang phải; `<id>_rig.json` vẫn chỉ chỉnh cắt ảnh (anchors, keepWhite, cells, rotate, scale).

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Người đủ tay chân (mẫu humanoid đặt trên thú) | 12 ô không đủ; chân người ngồi không chuyển động, tách ra chỉ thêm khớp lộ |
| Người và thú vẽ liền, chỉ lắc cả khối | Không vung được vũ khí, giống rig-lite |
| Thêm khóa `seat`/`shoulder` vào `<id>_rig.json` | `rig.json` là thông tin cắt ảnh, sinh lại khi nhập; điểm gắn là cách ráp lúc chơi, cùng chỗ với `mount`/`mirror` |

## 4. Hệ quả

**Được:**
- Ba id chương 2 có rig thật; vũ khí vung theo kiểu đánh (kiếm chém, giáo đâm); một bảng cho cả hai người cưỡi chung.

**Mất / phải chấp nhận:**
- Người ngồi không cúi người khác ngoài nghiêng cả khối; tay không cầm vũ khí đứng yên.
- Đổi chỗ ngồi hay vai cần sửa code (`config.ts`), không chỉ file JSON.
- Chân thú một mảnh: không gập gối.

**Điều kiện xem lại quyết định này:** khi cần người cưỡi xuống ngựa giữa trận, hoặc khi bảng bộ phận có thêm ô.
