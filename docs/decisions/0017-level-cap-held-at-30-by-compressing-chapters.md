# ADR-0017 · Giữ trần cấp 30 bằng cách dồn dải cấp các chương sau cùng

> **Ngày:** 2026-12-21
> **Trạng thái:** accepted
> **Liên quan:** FR-67 · ADR-0015 (thay "Điều kiện xem lại") · ADR-0012 · `docs/specs/chapter-6/design.md` §5
> **Xem thêm:** ADR-0018 thay "Điều kiện xem lại" (độ khó các chương sau trần cấp)

## 1. Bối cảnh

Chương 6 là chương đầu tiên mà cấp Thường màn cuối theo quy tắc chồng chương của ADR-0015 sẽ vượt
trần 30: chương 5 đã chạm 30 ở màn 10, chương 6 nối tiếp theo quy tắc thì cần 31 trở lên. ADR-0015
dặn "nâng trần trong cùng đợt làm chương đó". Owner quyết định giữ trần 30 và không nâng.

## 2. Quyết định

- `LEVEL.max` vẫn là **30**; cấp Thường của quái không bao giờ vượt 30.
- Dồn dải cấp của các chương sau cùng, vẫn theo quy tắc chồng chương của ADR-0015 (không giảm trong
  chương, điểm đầu chương sau nằm quanh giữa chương trước): chương 4 thành 18→25, chương 5 thành
  22→28, chương 6 dành 25→30. Chương 1–3 không đổi.
- Từ khoảng giữa chương 5, người chơi mô phỏng đã ở cấp 30, nên độ khó từ đó chỉ còn đến từ bộ
  quái, quân tầm xa và cơ chế, không còn đến từ cấp.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Nâng trần lên 40 | Owner không đồng ý; kéo theo giá nâng cấp, màu bậc và cân lại toàn bộ lính |
| Chương 6 phẳng ở 27–30, chương 4–5 giữ nguyên | Owner yêu cầu đo lại xuyên các chương; dải 25–30 của chương 5 và 27–30 của chương 6 gần như trùng nhau |
| Nhân chỉ số theo từng chương | Đi ngược "chỉ số gốc trung lập" của ADR-0012; con số cấp nói sai sức mạnh |

## 4. Hệ quả

**Được:** trần và giá nâng cấp giữ nguyên, save không đổi; thêm chương vẫn chỉ là dữ liệu.

**Mất / phải chấp nhận:**
- Chương 4–5 phải cân lại vì bộ quái đã dò trên cấp cũ; ba quà chương (`giftLevel`) đo lại.
- Hồ sơ mô phỏng chạm cấp 30 sớm, nên các chương sau khác nhau chủ yếu ở bộ quái và cơ chế.

**Điều kiện xem lại quyết định này:** khi bộ quái và cơ chế không còn đủ để tăng độ khó cho một
chương mới, hoặc owner quyết định nâng trần.
