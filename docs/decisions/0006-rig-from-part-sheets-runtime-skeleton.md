# ADR-0006 · Rig ghép từ bảng bộ phận, bộ xương chạy lúc chơi

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-15 · ADR-0002

## 1. Bối cảnh

ADR-0002 chốt hình giai đoạn 2 là ảnh bộ phận do AI hoặc họa sĩ vẽ, cùng tên bộ phận và điểm khớp với rig. AI chỉ trả được một ảnh có lưới, không trả được từng bộ phận kèm điểm khớp chuẩn. Cần một hợp đồng giữa ảnh AI và code mà một người không biết lập trình chỉnh được khi bảng vẽ lệch.

## 2. Quyết định

Mỗi nhân vật có một bảng PNG nền trắng, lưới 4 cột × 3 hàng ô vuông, theo một trong ba mẫu (`humanoid`, `quadruped`, `chariot`, khai báo ở `src/art/rig/templates.ts`). `pnpm art:import` cắt bảng, xóa nền, đóng gói atlas và sinh `rig.json`. Tư thế (đứng, đi, đánh) tính lúc chơi từ một bộ xương theo mẫu, không có khung hình dựng sẵn. Bảng vẽ lệch chỉnh bằng `<id>_rig.json` (`anchors`, `keepWhite`, `cells`, `rotate`, `scale`), không sửa ảnh hay code. Id nào thiếu bảng dùng hình toàn thân với rig-lite cũ.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Spine/DragonBones hoặc khung hình dựng sẵn | AI không xuất được; thêm công cụ và định dạng mà người dùng không có |
| Yêu cầu AI vẽ bộ phận rời trên canvas tự do | Vị trí bộ phận không đoán trước, khó cắt tự động |
| Một mẫu bộ xương cho mọi id | Ngựa, voi và xe không có tay chân kiểu người |

## 4. Hệ quả

**Được:**
- Một hợp đồng lưới đơn giản cho AI; chỉnh lệch bằng JSON nhỏ; id chưa có bảng không làm vỡ trận.

**Mất / phải chấp nhận:**
- Chỉ ba mẫu bộ xương; hình dạng lạ (rồng, tàu) cần mẫu mới.
- Chuyển động tạo bằng công thức nên kém sinh động hơn hoạt họa vẽ tay; vũ khí dài bị kéo giãn, dây cung không cong (xem `backlog.md`).

**Điều kiện xem lại quyết định này:** khi cần nhân vật mà ba mẫu không biểu diễn được, hoặc khi có họa sĩ giao hoạt họa thật.
