# ADR-0018 · Sau trần cấp 30, quái mạnh dần bằng hệ số uy lực từng màn, cấp Thường đứng ở 30

> **Ngày:** 2026-12-21
> **Trạng thái:** accepted
> **Liên quan:** FR-72 · FR-48 · FR-56 · ADR-0012 · ADR-0015 (quy tắc chồng chương, phần sau trần) · ADR-0017 (thay "Điều kiện xem lại") · `docs/specs/chapter-7/design.md` §5

## 1. Bối cảnh

Chương 6 chạm cấp Thường 30 ở 6-9 (ADR-0017). Owner (2026-12-21): trần vẫn 30, chương 7–10 đánh
ở cấp Thường 30 trên **mọi** màn, chương 1–6 không đổi. Quy tắc của ADR-0015 (đầu chương N+1 lớn
hơn đầu chương N, gần giữa chương N) không giữ được khi cấp đã phẳng: chương 8 mở ở 30 thì không
lớn hơn 30 của 7-1. ADR-0017 đã loại "nhân chỉ số theo từng chương" vì con số cấp sẽ nói sai sức
mạnh; khi cấp bị ghim, cấp đã không còn nói gì, nên cần một con số thứ hai, hiện cho người chơi.

## 2. Quyết định

- Từ chương 7, `enemyLevel` (Thường) của mọi màn là `LEVEL.max` (30). Dễ/Khó vẫn dịch cấp như cũ
  (`enemyLevelFor`, 30 → 25 / 35); đường cấp quái vốn không chặn ở 30 (ADR-0012).
- Màn có thêm `enemyPower` (mặc định 1, khai trong `stages.ts` của chương như `LEVELS`). Nó nhân
  **máu và công** của mọi quái sinh ra ở màn đó (thường, tinh nhuệ, trùm) và máu nhà địch, ở cả ba
  độ khó, sau hệ số cấp. Không nhân tốc độ, cỡ, kỹ năng cấp, năng lượng hay vàng.
- Quy tắc chồng chương đo bằng **sức mạnh** `E = hệ số cấp × enemyPower` thay cho cấp: không giảm
  trong chương; E đầu chương N+1 > E đầu chương N và ≤ E cuối chương N; khi cả hai chương đều phẳng
  ở 30, E đầu chương N+1 cách E giữa chương N không quá 0,06 (một cấp của đường cong). Riêng chỗ
  nối 6→7 được miễn điều "gần giữa": chương 6 đã bị dồn (ADR-0017), giữa của nó là cấp 28 mà một
  chương phẳng 30 không chạm được; 7-1 mở ở `enemyPower` 1,00, bằng đúng E của 6-10.
- Bước "Quân địch" và bảng thông tin quái hiện số thật: cấp như cũ, thêm "uy lực +N%" khi
  `enemyPower` > 1, chỉ số trong bảng đã nhân hệ số.
- Anh hùng tặng của chương sau trần vào ở `giftLevel` 30.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Cấp Thường vượt 30 (31, 32…) | Owner không đồng ý; quái cấp 33 trước lính trần 30 đọc như bất công, và đi ngược ý của trần |
| Nâng chỉ số gốc của quân mỗi chương | Mất "chỉ số gốc trung lập" (ADR-0012) và luật "as X" chép chỉ số; sức mạnh ẩn, không ai thấy |
| Một hệ số cho cả chương | Cấp đã phẳng, nên trong chương không còn gì tăng dần ngoài bộ quái; mười màn cùng một sức |
| Chỉ dựa vào bộ quái và cơ chế | Hết núm sau một hai chương; bộ quái chương 4–6 đã sát mép dải (backlog) |

## 4. Hệ quả

**Được:** một núm cân bằng đơn điệu, đọc được, cho bốn chương tới; chương 1–6 giữ nguyên từng tick
(trường vắng mặt = 1, nhân với 1 không đổi số thực); `levels.test.ts` vẫn giữ một quy tắc cho mọi
chương.

**Mất / phải chấp nhận:**
- Người chơi thấy hai con số (cấp, uy lực) thay vì một.
- Đảo phần "nhân chỉ số theo chương" mà ADR-0017 đã loại, nhưng chỉ sau trần và có hiện ra.
- Khó ở chương sau trần là cấp 35 nhân hệ số: khoảng cách Khó–Thường lớn hơn chương 1–6 một chút.

**Điều kiện xem lại:** khi `enemyPower` cần vượt khoảng 1,5 (một chương trần dài gấp rưỡi đường
cấp), hoặc owner nâng trần cấp.
