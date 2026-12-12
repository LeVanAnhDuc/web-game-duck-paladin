# Vai trò lính, kỹ năng theo cấp, cấp quái — thiết kế

> Brief owner duyệt: [`owner-brief.md`](owner-brief.md) (2026-12-12). Phán quyết owner: kỹ năng
> mở ở cấp 8, mạnh hơn ở cấp 15; cấp quái **thay** `hpAtkPerStage` và `CHAPTER_SCALING`
> (ADR-0012); giữ cân bằng. Mục 5–7 của brief (popover, màu bậc, lọc Doanh trại) đã xong ở
> FR-40…FR-42 nên đợt này chỉ dùng lại. FR: FR-44…FR-48.

## 1. Vai trò và tầm (FR-44)

| Vai | Lính | Tầm | Hành vi |
| --- | --- | --- | --- |
| melee | dân binh, lính đá (`son_binh`), ngựa sắt 35, voi chín ngà 40, voi Mê Linh 40 | 30 | đứng lại khi địch trong tầm; kỵ binh giữ tầm cũ vì thân ngựa/voi |
| reach | giáo binh, đội tre, nghĩa binh Cửu Chân, **nữ binh** | 70 | đánh qua đầu hàng trước |
| ranged | cung thủ, cung nỏ núi | 220 | bắn từ tầm |
| healer | thầy lang | 170 | công 0; hồi người có **tỷ lệ máu thấp nhất** trong tầm, lượng hồi × đường cấp |
| drummer | trống đồng | 150 | công 6 (bắn quả cầu khói); hào quang +công 12% và giảm sát thương 5%, mỗi cấp +0,4% cả hai |
| guard | khiên mây | 30 | công 0; giáp 20%, có địch trong tầm thì giơ khiên thêm 30% (trần chung 75%) |

- **Lính hỗ trợ** (healer, drummer, cả phe địch) không đi quá `ROLES.supportHoldOffset` = 40 sau
  lính melee/reach/guard đứng đầu (anh hùng tính là melee), nhưng không lùi sát cổng hơn 60
  (`max(home, front − 40)`); không có ai thì đợi ở chỗ đó. Tiền tuyến lùi thì lính hỗ trợ đi lùi
  theo bằng tốc độ của mình (cả khi đang đánh/hồi), không nhảy.
  Cung thủ **không** phải tiền tuyến và không bị giữ lại (brief "ranged support" hiểu là healer/drummer).
- Tầm dừng = tầm đánh (đã đúng trong lõi); đổi số mới là thấy khác nhau.
- Quái giữ tầm cũ; chỉ luật giữ lùi áp cho phù thủy Ân và quan sai Hán.
- Thước đo giá (`hp × dps` theo năng lượng) chỉ còn áp cho lính đánh: healer/drummer/guard trả
  giá cho hồi máu, hào quang, khiên (test `content.test.ts` sửa có chủ ý).

## 2. Kỹ năng theo cấp (FR-45)

Dữ liệu ở `UnitDef.levelSkill`, lõi thuần ở `src/core/levelSkills.ts`. Tỷ lệ và thời gian nội
suy tuyến tính từ cấp 8 tới cấp 15; số đếm (mục tiêu, phát thứ N) nhảy ở cấp 15.

| Lính | Kỹ năng | Cấp 8 → cấp 15 |
| --- | --- | --- |
| khiên mây | Khiên chông (reflect) | phản 20% → 35% sát thương cận chiến (đòn từ tầm ≤ 80) |
| giáo binh | Đâm xuyên (pierce) | +1 → +2 địch trong 50 phía sau, 60% |
| cung thủ | Tên chùm (volley) | phát thứ 5 → 4: mỗi địch khác nhau trong tầm một mũi ×50% (tối đa 3); chỉ một địch thì bắn thường và loạt tên chờ tới khi có hai |
| dân binh | Đông người (crowd) | +3% → 4% công mỗi dân binh trong 90, trần 15% → 20% |
| thầy lang | Thuốc quý (surge) | mỗi 6 → 4 giây một lần hồi ×2 cho người yếu nhất |
| trống đồng | Trống dồn (tempo) | hào quang +10% → 15% tốc đánh |
| ngựa sắt | Vó lửa (knockback) | cú xung phong đầu hất lùi 40 → 70 |
| đội tre | Quét tre (cleave) | mỗi đòn trúng 2 → 3 địch |
| voi chín ngà | Húc văng (stun) | cú xung phong đầu làm choáng 1 → 1,5 giây |
| lính đá (`son_binh`) | Mình đá (stoneskin) | nhận ít hơn 15% → 25% |
| nữ binh | Đồng lòng (crowd) | như dân binh |
| voi chiến Mê Linh | Voi giày (stun) | như voi chín ngà |
| nghĩa binh Cửu Chân | Xuyên trận (pierce) | như giáo binh |
| cung nỏ núi | Nỏ liên châu (volley) | như cung thủ |

Vó lửa và Húc văng không hất/làm choáng tường (đá Dời non) và anh hùng.
Lượng hồi của thầy lang và hào quang của trống đồng tăng theo cấp từ cấp 1 (`healAt`, `auraAt`).
Lõi báo kỹ năng nổ bằng sự kiện `unitSkill` (reflect, pierce, volley, surge, knockback, stun,
cleave) cho hiệu ứng trận; kỹ năng bị động (crowd, tempo, stoneskin) không báo.

## 3. Cấp quái (FR-48, ADR-0012)

- Cấp trận = `enemyLevel` màn ± độ khó (Dễ −2, Khó +2, tối thiểu 1); máu/công theo đường cấp
  của lính, không trần. Chỉ số gốc quái chương 2 về thang trung lập (× 0,873 so với cũ), chương 1
  × 1,054 (hiệu chỉnh vì tầm 70 của lính đánh với làm phe ta mạnh lên rõ).
- Cấp màn sau dò (seed 1…200): chương 1 `3,3,5,6,7,8,9,9,10,10`; chương 2 `11…20` mỗi màn +1.
  Nút tinh là bộ quái: `POOLS` × 3 + `EXTRA` (`src/content/chapter*/stages.ts`, `balance-sim.md` lần 5).
  Độ khó: Dễ −2 / Khó +2, từ cấp 17 là ±3 (`round(cấp × 0,15)`).
- **Cần owner gật:** Khó ở 2-7…2-10 là cấp **20–23**, vượt trần cấp 20 của người chơi (quái không
  có trần). Giữ như vậy cho tới khi owner duyệt.
- **Kỹ năng quái từ cấp 8**, tính theo **cấp Thường của màn** (Dễ/Khó chỉ đổi chỉ số), số đếm nội
  suy từ cấp 8 tới 15 (số lẻ: mục tiêu cuối nhận phần lẻ sát thương, phát thứ N cộng dồn) nên không
  còn bậc nhảy ở cấp 15. Theo vai, cùng cơ chế với lính:

| Quái | Kỹ năng |
| --- | --- |
| giặc Ân giáo | Bầy đàn (crowd) |
| giặc Ân cung, cung nỏ Hán | Tên loạn / Nỏ bắn loạt (volley) |
| giặc Ân khiên, khiên lớn Hán | Giáp da (stoneskin 10% → 20%) |
| chiến xa Ân, kỵ binh Hán | Xe húc / Kỵ xung (knockback) |
| phù thủy Ân, quan sai Hán | Bùa thúc / Hiệu lệnh (tempo) |
| thú chiến, lâu thuyền Hán, tướng Ân, Thái thú | Vuốt cào / Máy bắn đá / Đao lớn (cleave) |
| lính kích Hán | Kích xuyên (pierce 50%) |
| tinh nhuệ Ân, hiệu úy Hán | Khiên gai (reflect 15% → 25%) |

Khiên thường **không** có phản đòn: thử đầu tiên cho khiên lớn Hán reflect làm 2-1 tụt 0%
(dòng lính tre rẻ của người chơi tự chết vì phản đòn).

## 4. Giao diện (FR-46, FR-47)

- Chuẩn bị: thanh hai nút **Quân địch · Trang bị**; mở một màn từ bản đồ thì vào bước Quân địch.
  Ô mỗi loại quân: chân dung, tên, "Cấp N" (màu bậc FR-41), vai · tầm, tỷ lệ ra quân (hoặc tinh
  nhuệ/trùm round cuối), kỹ năng; dấu ấn vàng khi kỹ năng đã mở (vòng đôi ở cấp 15). Đổi độ khó
  là đổi cấp ngay. Rê/giữ ô → bảng thông tin (`describeUnit`, dùng khung popover FR-40).
- Doanh trại: dấu ấn kỹ năng trên ô, bảng chi tiết có dòng kỹ năng (tên · trạng thái, số hiện tại
  → số ở cấp 15, việc của vai); rê/giữ ô lính → bảng thông tin.
- Trận: khiên mây giơ khiên mây (vẽ bằng code, nghiêng người) khi chặn; hiệu ứng mỗi kỹ năng trên
  pool hạt/đạn chung, giảm 30% khi giảm chuyển động (`unitSkillFx.ts`). Trống đồng bắn cầu khói.

## 5. Hai Bà Trưng

Nữ binh đổi sang reach 70 (vai "dòng lính ★ rẻ" như đội tre), công 10 → 8,5: ở melee 30 bà
còn 25/0/0% ở 2-1/2-5/2-10 (sàn 45%); ở 70 với công 10 là 100/80/85%.
