# Đợt thẻ năng lượng và hồi chiêu (cards-wave): thiết kế

> **Liên quan:** FR-11 · FR-27 · FR-28 · FR-29 · FR-14 · ADR-0008 · `docs/specs/chapter-1/design.md` §5.10
> **Ngày:** 2026-12-12
> **Trạng thái:** đã làm, đã sửa theo review (rulings a–d ở §5); chưa chơi thử

## 1. Ý định

Product owner muốn thêm hướng nâng cấp **nhịp trận**, không chỉ chỉ số: hồi năng lượng lính
nhanh hơn, hồi năng lượng kỹ năng nhanh hơn, chờ triệu lính ngắn hơn, chờ kỹ năng ngắn hơn.
Các thẻ này đi tới **cấp 20 với lợi ích giảm dần**, để người chơi lâu năm còn thứ để luyện mà
hai thanh năng lượng không phình vô hạn. Mọi thẻ phải hiện rõ **giá trị hiện tại → sau khi
chọn**, vì "+3% mỗi cấp" không còn đúng khi bước sau cấp 10 nhỏ đi.

## 2. Các cách đã cân nhắc

| Cách | Đánh đổi | Kết quả |
| --- | --- | --- |
| **Đường cong là dữ liệu của thẻ** (`curve: { kneeLevel, pctAfterKnee }`) | Thêm một trường tùy chọn; thẻ cũ không đổi | **Chọn** (ADR-0008) |
| Bảng 20 giá trị cho từng thẻ | Linh hoạt nhất nhưng dài và dễ gõ sai | Loại |
| Giữ thẻ năng lượng cấp 5 cũ bên cạnh thẻ cấp 20 mới | Hai thẻ cùng chữ "hồi năng lượng lính", trần thanh không rõ | Loại sau review (ruling b): gộp |
| Thẻ hồi chiêu nhân riêng, không sàn | Đơn giản, nhưng nguồn giảm hồi chiêu sau này đưa hồi chiêu về 0 | Loại: có sàn `COOLDOWN_MIN_MUL = 0.5` |

## 3. Quyết định

**Bốn thẻ cấp 20** (FR-27), không cần sở hữu gì, **một thẻ cho mỗi thanh và mỗi hồi chiêu**:

| id | Tên | Mỗi cấp 1–10 · 11–20 | Cấp 10 · 20 | Thưởng cấp 20 |
| --- | --- | --- | --- | --- |
| `card_unit_regen` | Thẻ nguồn năng lượng lính | +3% · +1,5% hồi năng lượng lính | +30% · +45% | mỗi địch bị hạ +2 năng lượng lính |
| `card_skill_regen` | Thẻ nguồn năng lượng kỹ năng | +3% · +1,5% hồi năng lượng kỹ năng | +30% · +45% | +10% máu anh hùng |
| `card_unit_cooldown` | Thẻ triệu lính nhanh | −2% · −1% thời gian chờ triệu lính | −20% · −30% | +5% máu mọi lính |
| `card_skill_cooldown` | Thẻ kỹ năng hồi nhanh | −2% · −1% thời gian chờ kỹ năng | −20% · −30% | +8% công anh hùng |

Thưởng cấp tối đa **không bao giờ là stat hồi năng lượng hay hồi chiêu**, nên thẻ một mình
chặn mỗi thanh ở +45% và mỗi hồi chiêu ở −30% (`content.test.ts` khóa điều này). Thưởng
`killEnergy` của thẻ năng lượng lính cũ sống tiếp ở `card_unit_regen`.

**Thẻ cũ lên cấp 20** (FR-28): chỉ `card_gold`, theo +3%/+1,5%, giữ thưởng +10% vàng (giờ ở cấp
20). Vàng chỉ bớt cày (spec §2), không thổi phồng sức đánh. `card_base_hp` giữ cấp tối đa 5 và
+6% mỗi cấp (ruling a). Mọi thẻ khác giữ cấp tối đa cũ.

**Thẻ năng lượng cấp 5 cũ** `card_unit_energy` / `card_skill_energy` được **gộp** vào
`card_unit_regen` / `card_skill_regen` (ruling b): bỏ khỏi nội dung, offer, bot và `vi.json`.
ID của chúng **nghỉ hưu tại chỗ**: không dùng lại cho thẻ khác; save cũ mang chúng được đổi.

**Ghép hệ số** (ADR-0008): hồi năng lượng cộng chung một tổng với item; hồi chiêu
`cooldownMs × max(0.5, 1 + Σpct)`, áp khi bắt đầu hồi chiêu, thẻ chọn giữa trận chỉ tác dụng
từ lần triệu / tung kế tiếp. Mỗi hồi chiêu nhớ độ dài lúc bắt đầu (`cooldowns.unitTotals` /
`skillTotals`), và vòng hồi chiêu trên HUD đo theo nó, nên chọn thẻ giữa lúc đang hồi không làm
vòng nhảy hay đứng.

**Save v3** (FR-14; v2 là cài đặt của ADR-0007), `MIGRATIONS[2]`: cấp cũ sang cấp mới đầu tiên
có tổng mọi stat (kể cả thưởng cấp tối đa) không thấp hơn. Vàng 1–4 → 2, 4, 5, 10. Năng lượng lính
/ kỹ năng cấp L → `ceil(4L/3)` trên thẻ mới, cấp 5 → 10 (30% ≥ 20% + 8%); `killEnergy` cũ của thẻ
năng lượng lính cấp 5 mất (game chưa phát hành, chấp nhận). `parseCards` bỏ thẻ cấp 0 thay vì
nâng lên cấp 1.

**Mô tả thẻ** (FR-29): `describeCard` thêm dòng `value`, ví dụ "Hồi năng lượng lính +27% → +30%",
ở cấp tối đa "… +45% (tối đa)". Bảng chọn thẻ hiện dòng này thay dòng "mỗi cấp". Thanh cấp vẽ
20 ô cho thẻ cấp 20.

**Biểu tượng:** bốn glyph vẽ bằng code cùng khung giấy/mực với `iconSvg` (`art/icons.ts`): giọt
năng lượng có hai mũi lên (vàng nghệ cho lính, chàm cho kỹ năng) và đồng hồ cát có vệt tốc độ
(cát son cho lính, chàm cho kỹ năng).

**Mô phỏng:** bot cân bằng giờ **chọn 1 trong 3 thẻ được bốc thật** (`rollCardOffer` có seed)
theo giá trị `CARD_VALUE × độ lớn bước` thay cho rải vòng tròn; tách riêng tác động và phần chỉnh
dữ liệu ở `docs/specs/chapter-1/balance-sim.md` "Lần 4".

## 4. Không làm

- Không cho item giảm hồi chiêu. Sàn 0.5 dành sẵn cho việc đó.
- Không rút ngắn hồi chiêu đang chạy khi chọn thẻ giữa trận.

## 5. Rulings sau review

- Ruling (a): `card_base_hp` giữ cấp tối đa 5 và giá trị cũ; chỉ `card_gold` và 4 thẻ mới lên 20.
  Test save so tổng mọi stat kể cả thưởng cấp tối đa.
- Ruling (b): gộp `card_unit_energy` / `card_skill_energy` vào `card_unit_regen` /
  `card_skill_regen`; v2→v3 cấp 5 → 10, còn lại `ceil(4L/3)`; bỏ `killEnergy` cũ.
- Ruling (c): tách tác động của bot chọn theo giá trị khỏi thẻ mới trước khi giữ hệ số quái mới;
  kết quả ở `balance-sim.md` "Lần 4"; bảng 100 seed phải nằm trọn trong dải.
- Ruling (d): lịch sử commit dựng lại thẳng trên `origin/main`, commit trích FR-27…29.
