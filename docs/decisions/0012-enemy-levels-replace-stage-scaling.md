# ADR-0012 · Cấp quái từng màn thay hệ số màn và hệ số chương; quái dùng chung đường cấp với lính

> **Ngày:** 2026-12-13
> **Trạng thái:** accepted
> **Liên quan:** FR-48 · FR-46 · supersedes phần hệ số của ADR-0009 · `docs/specs/unit-roles/design.md`

## 1. Bối cảnh

Owner (2026-12-12): cấp quái theo bản đồ, màn sau và độ khó cao thì cấp cao hơn; cấp quái
**thay** `STAGE_SCALING.hpAtkPerStage`. ADR-0009 đã báo trước phần hệ số (`×1,053`/màn ×
`×1,25`/chương) sẽ bị thay. `StageDef.enemyLevel` đã có trong dữ liệu nhưng lõi chưa đọc.

## 2. Quyết định

- Chỉ số quái = chỉ số gốc × `enemyLevelMultiplier(cấp)`: máu/công theo **đúng đường cấp của
  lính** (`1 + 0,06 × (cấp − 1)`), **không chặn ở 20**; tốc độ +2%/cấp (trần +20%), kích thước
  +3%/cấp (trần +25%). Nhà địch cũng nhân theo cấp. Không còn hệ số chương.
- Cấp quái của trận = `enemyLevel` của màn + `DIFFICULTY[d].enemyLevelOffset` (Dễ −2, Khó +2; từ cấp 17 là ±3 vì `round(cấp × 0,15)`: càng lên cao một cấp càng nhỏ),
  tối thiểu 1 (`enemyLevelFor`). Độ khó do cấp gánh; hồi năng lượng địch còn Dễ 1,0 · Thường 1,0
  · Khó 1,03 (một nút phụ, xem `balance-sim.md` lần 5).
- Chỉ số gốc của quái chương 2 đưa về **trung lập theo chương** (cùng thang với chương 1);
  bước nhảy giữa hai chương nằm hết ở cấp màn. Cấp màn là dữ liệu, dò bằng `pnpm sim`,
  không giảm dọc chiến dịch.
- Từ cấp 8 quái có kỹ năng theo vai (cùng cơ chế kỹ năng cấp của lính, FR-45). Kỹ năng quái tính
  theo **cấp Thường của màn** (độ khó chỉ đổi chỉ số), và số đếm (mục tiêu xuyên/quét, phát thứ N)
  **nội suy** từ cấp 8 tới 15 thành số lẻ (`s.enemySkillLevel`, `smooth`): không còn bậc nhảy ở cấp 15.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Đường cấp riêng cho quái, nhân dồn 5,3%/cấp (giữ y số cũ) | Người chơi so "quái cấp 12" với "lính cấp 12" của mình: cùng đường cấp thì con số nói thật. Nhân dồn tới cấp 22 là ×2,7, vượt xa lính chặn ở 20 |
| Giữ hệ số chương ×1,25 bên cạnh cấp | Hai nút cùng làm một việc; owner đã chốt cấp thay hệ số |
| Độ khó chỉ bằng hồi năng lượng như cũ (0,915 / 1 / 1,12) cộng thêm ±2 cấp | Đo được Dễ/Khó lệch 25+ điểm ra ngoài dải: hai nút chồng nhau |

## 4. Hệ quả

**Được:** một con số (cấp) cho người chơi đọc ở bước "Quân địch"; chương 3–5 chỉ cần thêm cấp
màn; độ khó hiện ra thành con số.

**Mất / phải chấp nhận:**
- Mỗi cấp là ~5% máu và công ở cấp thấp: một bậc cấp dịch Thường 15–20 điểm, nên bộ quái
  (`POOLS`) vẫn là nút tinh. Vài màn liền nhau chung một cấp.
- Dễ ở màn đầu chỉ hạ được tới cấp 1, nên `enemyLevel` mọi màn ≥ 3.
- Khó của chương 2 vượt cấp 20 (tới 22) — cần owner gật (ghi ở design.md). Bản đầu để kỹ năng quái
  theo cấp đã cộng độ khó và nhảy số đếm ở cấp 15: Khó của màn quanh cấp 13–14 sụp, nên đã đổi như trên.

**Điều kiện xem lại:** khi bỏ trần cấp 20 của người chơi, hoặc chương 3 cần cấp quái > 30.
