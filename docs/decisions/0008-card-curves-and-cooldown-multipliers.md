# ADR-0008 · Thẻ cấp 20 đi theo đường cong khai báo trong dữ liệu; hồi năng lượng cộng chung một tổng, hồi chiêu nhân một hệ số có sàn

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-04 · FR-05 · FR-06 · FR-11 · FR-14 · FR-27 · FR-28 · FR-29

## 1. Bối cảnh

Đợt `cards-wave` thêm thẻ hồi năng lượng và giảm hồi chiêu, và cho một số thẻ lên **cấp 20 với
lợi ích giảm dần** (+3%/cấp tới 10, +1,5%/cấp tới 20; thẻ hồi chiêu −2%/cấp rồi −1%/cấp). Thẻ
cũ chỉ có `perLevel.pct × cấp`. Phải chọn: đường cong nằm ở đâu, và hệ số mới ghép với hệ số
cũ (item, thẻ năng lượng cấp 5) ra sao.

## 2. Quyết định

- `CardDef.curve = { kneeLevel, pctAfterKnee }` (tùy chọn). Tổng một thẻ ở cấp L là
  `cardLevelPct(def, L)`; bước chọn giữa trận là đúng phần chênh của bậc đó (`cardLevelDelta`),
  nên tổng các bước vẫn bằng `cardModifiers` (bất biến 7). Thẻ không có `curve` giữ nguyên.
- **Hồi năng lượng**: thẻ mới dùng lại stat `unitEnergyRegen` / `skillEnergyRegen`, cộng vào
  **cùng một tổng** với item: `regen = gốc × (1 + Σpct)`. Mỗi thanh chỉ có **một** thẻ (thẻ
  năng lượng cấp 5 cũ được gộp vào), nên thẻ chặn thanh ở +45%.
- **Hồi chiêu**: hai stat mới `unitCooldown` / `skillCooldown` trên đích `economy`, pct âm.
  `hồi chiêu = cooldownMs × max(COOLDOWN_MIN_MUL, 1 + Σpct)`, `COOLDOWN_MIN_MUL = 0.5`. Hệ số
  áp lúc **bắt đầu** một hồi chiêu; hồi chiêu đang chạy giữ nguyên khi chọn thẻ giữa trận.
  Phần thưởng cấp tối đa của thẻ không bao giờ là stat hồi năng lượng hay hồi chiêu, nên trần
  +45% / −30% của thẻ giữ. Mỗi hồi chiêu nhớ độ dài lúc bắt đầu (`cooldowns.unitTotals` /
  `skillTotals`) để HUD đo vòng đúng khi hệ số đổi giữa chừng.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Bảng giá trị theo từng cấp trong dữ liệu (20 số mỗi thẻ) | Dài, dễ gõ sai; hai tham số đủ tả đường cong owner chốt |
| Hệ số nhân riêng cho thẻ mới (`× (1 + thẻ mới)` sau tổng cũ) | Hai nguồn cùng chữ "hồi năng lượng lính" mà cộng khác nhau thì mô tả thẻ phải giải thích; cộng chung dễ đoán |
| Giữ thẻ năng lượng cấp 5 cũ bên cạnh thẻ cấp 20 | Hai thẻ một việc, trần thanh thành +20% +45% +8%; review gộp chúng (cards-wave design.md §5 ruling b) |
| Hồi chiêu cộng dồn không sàn | Item hay chương sau thêm nguồn giảm hồi chiêu là chạm 0, triệu lính liên tục |
| Rút ngắn cả hồi chiêu đang chạy khi chọn thẻ | Phải nhớ hồi chiêu gốc từng ô; thẻ giữa trận vốn chỉ áp cho lần sau (ADR-0004) |

## 4. Hệ quả

**Được:** đường cong và trần là dữ liệu, `content.test.ts` khóa cả hai; HUD đo vòng hồi chiêu
theo độ dài hồi chiêu lúc bắt đầu nên vòng không bắt đầu ở giữa, không đứng khi chọn thẻ.

**Mất / phải chấp nhận:** item vẫn cộng thêm vào thanh ngoài trần +45% của thẻ. Đưa
`card_gold` sang đường cong và gộp hai thẻ năng lượng làm save đổi nghĩa: save lên v3 (v2 là
của ADR-0007), `MIGRATIONS[2]` đổi cấp cũ sang cấp mới không thấp tổng giá trị hơn; thưởng
`killEnergy` của thẻ năng lượng lính cấp 5 cũ mất (game chưa phát hành).

**Điều kiện xem lại quyết định này:** khi một item hay chương sau cần giảm hồi chiêu sâu hơn
50%, hoặc khi chơi thử thấy thanh năng lượng lính chồng quá mạnh.
