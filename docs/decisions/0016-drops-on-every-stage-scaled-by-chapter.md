# ADR-0016 · Đồ rơi theo tỷ lệ ở mọi màn, chất lượng tăng theo chương

> **Ngày:** 2026-12-17
> **Trạng thái:** accepted
> **Liên quan:** FR-60 · FR-22 · `docs/specs/chapter-3/design.md` §5

## 1. Bối cảnh

Từ FR-22, chỉ màn trùm có bảng đồ rơi và luôn rơi một món +0…+2, cùng một khuôn cho mọi chương.
Owner (2026-12-17): đồ nên rơi ngẫu nhiên không cần trùm, và chương sau phải rơi đồ xịn hơn.

## 2. Quyết định

- Thắng màn thường: rơi một món với tỷ lệ theo độ khó (Dễ 10% · Thường 20% · Khó 30%). Trùm luôn
  rơi. Thua không rơi.
- Cấp cường hóa khi rơi theo chương N: màn thường +(N−1)…+N, trùm +N…+(N+1), chặn ở trần lò rèn.
- Bảng bốc của chương N: kỹ năng chung và vật phẩm của chương N và trước đó; món chương N trọng
  số 3, món cũ trọng số 1.
- Tỷ lệ, công thức cấp và trọng số nằm trong `src/core/balance.ts`; bảng của chương dựng từ nội
  dung, không khai tay từng màn.
- Mô phỏng cân bằng không tính đồ rơi.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Giữ chỉ trùm rơi | Owner muốn đồ ngẫu nhiên ở mọi màn |
| Mọi màn luôn rơi | Kho đầy nhanh, lò rèn (ép nguyên liệu) mất giá; tỷ lệ giữ món rơi còn là phần thưởng |
| Một khuôn +0…+2 cho mọi chương | Owner: chương sau phải rơi đồ xịn hơn |
| Khai bảng đồ rơi tay ở từng màn | Dễ sót khi thêm chương; công thức theo chương tự đúng cho chương mới |

## 4. Hệ quả

**Được:** đồ rơi đều đặn hơn, chương mới có lý do cày; chương thêm sau không phải khai bảng.

**Mất / phải chấp nhận:**
- Người chơi có nhiều đồ hơn mà mô phỏng không tính: tỷ lệ thắng thật cao hơn bảng một chút.
- Trùm 1-10 nay rơi +1…+2 thay +0…+2.
- Màn chuẩn bị ở mọi màn có thêm dòng đồ rơi.
