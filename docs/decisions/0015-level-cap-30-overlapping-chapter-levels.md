# ADR-0015 · Trần cấp người chơi 30; cấp quái chia theo quy tắc chồng chương, không theo dải cố định

> **Ngày:** 2026-12-17
> **Trạng thái:** accepted
> **Liên quan:** FR-56 · FR-48 · FR-41 · ADR-0012 (thay "điều kiện xem lại") · ADR-0010 · `docs/specs/chapter-3/design.md` §2
> **Xem thêm:** ADR-0017 thay "Điều kiện xem lại"; ADR-0018 đo quy tắc chồng chương bằng sức mạnh cho các chương sau trần

## 1. Bối cảnh

ADR-0012 cho quái chung đường cấp với lính, lính chặn ở 20. Chương 1 Thường là cấp 3→10, chương 2
nối tiếp 11→20: cứ nối tiếp thì chương 3 là 21–30, và mỗi chương mới đẩy thêm 10 cấp, trần nào
cũng hết. Owner (2026-12-17): sẽ có thêm chương, mỗi chương có thể nhiều hơn 10 màn, nên không
được đóng khung "hết chương 1 là 10, chương 2 phải từ 11".

## 2. Quyết định

- `LEVEL.max` = **30** cho anh hùng và lính, giá nâng cấp giữ công thức cũ. Save không lên phiên
  bản (chỉ nới khoảng hợp lệ). 30 là trần **hiện tại**: khi cấp Thường màn cuối của một chương mới
  vượt trần, nâng trần trong cùng đợt làm chương đó.
- `enemyLevel` của màn là cấp **Thường**; Dễ/Khó chỉ dịch cấp (`enemyLevelFor`).
- Cấp không giảm trong một chương. Điểm đầu chương N+1 ≈ cấp ở giữa chương N: lớn hơn điểm đầu
  chương N, không lớn hơn điểm cuối chương N. Một test nội dung giữ quy tắc cho mọi chương.
- Chương 1 giữ 3→10 làm mốc; chương 2 chia lại theo quy tắc (bắt đầu khoảng 7) và cân lại.
- Hồ sơ kỳ vọng của mô phỏng nâng cấp tới trần như người chơi thật: chương sau được cân trên một
  người chơi đã nâng lính và có thẻ.
- Màu bậc theo cấp: 16–29 hồng, 30 vàng ("tối đa"), không thông báo riêng.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Giữ trần 20, quái vượt cấp | Người chơi chỉ còn thẻ, lò rèn, lính ★ để theo kịp; chương 4–5 chênh hàng chục cấp |
| Quái quanh cấp 18–22, tăng chỉ số gốc | Đi ngược "chỉ số gốc trung lập theo chương" (ADR-0012); con số cấp nói sai sức mạnh |
| Dải cố định theo chương, nối tiếp (chương N = 10N+1…10N+10) | Hết trần sau vài chương; không chịu được chương dài hơn 10 màn |
| Thông báo một lần "trần cấp nay là 30" | Cần cờ "đã xem" trong save, tức lên phiên bản save, cho một việc màu bậc đã nói được |

## 4. Hệ quả

**Được:** cấp quái và cấp lính vẫn so thẳng được; thêm chương hay thêm màn chỉ là dữ liệu theo một
quy tắc có test.

**Mất / phải chấp nhận:**
- Chương 2 phải cân lại (bộ quái và cấp từng màn) dù đã cân xong.
- Chương sau trùng nửa dải cấp với chương trước: độ khó tăng chậm hơn, phần còn lại do bộ quái
  và quân mới gánh.
- Lính cấp 20 của save cũ đổi từ vàng sang hồng.

**Điều kiện xem lại:** khi một chương cần cấp quái Thường vượt trần người chơi, hoặc khi cân bằng
cho thấy chồng nửa chương làm chương sau dễ hơn chương trước.
