# ADR-0004 · Chốt các luật chơi chương 1 mà spec để ngỏ

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-01 · FR-03 · FR-06 · FR-07 · FR-11 · FR-13 · FR-21

## 1. Bối cảnh

Khi dựng lõi luật chương 1 (`plan.md`), nhiều chỗ spec chỉ tả ý. Từng chỗ đã được quyết
lúc làm nhưng chỉ nằm trong sổ tiến độ ngoài git; file này đưa chúng vào repo.

## 2. Quyết định

- **Khắc chế lớp** (`COUNTER` trong `balance.ts`): giáo → kỵ, kỵ → cung, cung → bộ binh, ×1.5 sát thương.
- **`pierce`**: không có chỉ số giáp, nên là +pct sát thương phe ta lên quái lớp khiên. **`killEnergy`**: mỗi quái chết cộng `amount` năng lượng lính, cộng dồn.
- **Nhiệm vụ giữ nhà (`holdBase`)** xong ở lần **đầu tiên** kết thúc round (hoặc thắng) mà máu nhà ≥ mục tiêu.
- **Nghỉ giữa round** chỉ dừng máy tung quân; lính trên sân vẫn đánh (spec 5.2 "lính giữ nguyên").
- **Hai nhà cùng vỡ trong một tick** là **thua**. **Quái được đánh anh hùng**; anh hùng ngã rồi hồi sinh (spec 5.4).
- **`repeatSkill` với skill dựng tường** chạy hiệu ứng hai lần, tức dựng **hai** bức tường.
- **Skill riêng** (`signature`) không mua được ở cửa hàng và không cường hóa được.
- **Thước đo giá lính**: `unitPower = hp × dps` (dps = atk × 1000 / atkIntervalMs).
- **`quotaPerRound`** là lượng năng lượng máy địch tiêu trong một round, không phải số quái.
- **Thẻ chọn giữa trận** áp ngay cho anh hùng (giữ tỷ lệ máu), nhà, tốc độ hồi năng lượng và lính triệu sau đó; lính đã ra sân giữ chỉ số cũ.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Thêm chỉ số giáp để `pierce` "bỏ qua giáp" | Thêm một chỉ số cho mọi lính chỉ vì một thẻ |
| `holdBase` phải giữ qua mọi round | Spec ví dụ "giữ nhà trên X% máu qua một round" |
| Dừng cả trận khi nghỉ giữa round | Trái spec 5.2; lính đang đánh dở bị đóng băng |
| Thẻ giữa trận cập nhật cả lính đang trên sân | Phải tính lại từng lính; dễ cộng trùng khi lính bị buff khác |

## 4. Hệ quả

**Được:** mọi luật trên có test trong `src/core`; đổi luật là test đỏ, không lệch âm thầm.

**Mất / phải chấp nhận:** `pierce` và tường đôi có thể quá mạnh; `balance-sim.md` chưa đo riêng hai thứ này.

**Điều kiện xem lại quyết định này:** khi chơi thử (kế hoạch 2) thấy một luật trái cảm giác người chơi.
