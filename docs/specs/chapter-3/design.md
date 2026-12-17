# Chương 3 · Lý Bí: thiết kế

> **Liên quan:** FR-56 · FR-57 · FR-58 · FR-59 · FR-60 · FR-15 · FR-22 · FR-41 · FR-48 · ADR-0009 · ADR-0012 · ADR-0013 · NFR-PERF-05 · NFR-I18N-01 · NFR-A11Y-05
> **Nội dung gốc (chốt):** `docs/specs/chapters-2-5/design.md` §1 và §Chương 3
> **Ngày:** 2026-12-17 · **Trạng thái:** chờ owner duyệt

Thiết kế gốc chốt **ai và cái gì** của chương. File này ghi những chỗ gốc để ngỏ, một quyết định
lớn owner vừa chốt (trần cấp 30), và các lựa chọn của Claude (ghi rõ "Claude chọn"). Số liệu
cân bằng không ghi ở đây: chúng nằm trong `src/content/chapter3/` và được dò bằng `pnpm sim`.

## 1. Vì sao và thế nào là xong

Owner đã chơi chương 1–2 và mở chương 3, đúng Non-Goal "làm trọn một chương rồi mới mở rộng"
(`overview.md` §4). Chương 3 xong khi:

- Thắng 2-10 thì Lý Bí gia nhập, tab "Chương 3" mở, chơi được 3-1 → 3-10 ở cả ba độ khó.
- Mọi id chương 3 hiện bằng hình đã vẽ (không còn hình vẽ code tạm). 13 id chạy rig từ bảng bộ
  phận, máy bắn đá chạy hình toàn thân + rig-lite.
- `pnpm test:balance` xanh cho cả **ba** chương: chương 1–2 vẫn trong dải sau khi nâng trần cấp,
  chương 3 trong dải Dễ 85–97 · Thường 60–80 · Khó 25–50, 0 timeout, và sàn chơi được cho Lý Bí.

**Không làm:** âm thanh; tùy chỉnh phím (FR-18); chương 4–5; đổi luật các chương cũ ngoài trần cấp
(§2) và đồ rơi ở mọi màn (§5); đổi cấp quái chương 1–2; vẽ lại hình chương 1–2.

**Hỏng dù chạy được (anti-goal):** chương 1–2 trôi ra ngoài dải vì bot mô phỏng nay nâng cấp
quá 20; một lính chương cũ cấp 20 mất màu vàng "tối đa" mà người chơi không hiểu vì sao; quân
địch mang tên quốc gia hiện đại hoặc Lý Bí / Mai Thúc Loan bị vẽ hay viết thiếu trang trọng.

## 2. Trần cấp người chơi lên 30 (FR-56) — owner chốt 2026-12-17

**Bối cảnh.** ADR-0012 cho quái chung đường cấp với lính và ghi sẵn điều kiện xem lại "khi bỏ
trần cấp 20 của người chơi, hoặc chương 3 cần cấp quái > 30". Chương 2 Thường đã là cấp 11–20;
nối tiếp thẳng thì chương 3 là 21–30 và chương 5 vượt xa 30.

**Các cách đã cân nhắc:**

| Cách | Đánh đổi | |
| --- | --- | --- |
| 1. Nâng trần người chơi lên 30 | Giữ "quái cấp 25 so được với lính cấp 25" (lý do của ADR-0012); phải nới kinh tế vàng và cân lại mô phỏng cả ba chương | **owner chọn** |
| 2. Giữ trần 20, quái vượt cấp | Ít việc nhất; người chơi chỉ còn thẻ, lò rèn và lính ★ để theo kịp, chương 4–5 chênh tới 20 cấp | loại |
| 3. Quái chương 3 quanh cấp 18–22, tăng chỉ số gốc | Đi ngược "chỉ số gốc trung lập theo chương" của ADR-0012; con số cấp ở bước "Quân địch" nói sai sức mạnh | loại |

**Quyết định.** `LEVEL.max` = 30 cho anh hùng và lính. Giá nâng cấp giữ công thức hiện có
(`levelPriceBase × priceGrowth^(cấp − 1)`), không đổi hệ số. Kỹ năng cấp vẫn mở ở 8, mạnh ở 15
(không thêm bậc thứ ba). Save **không lên phiên bản**: chỉ nới khoảng hợp lệ của `level`, save cũ
(≤ 20) vẫn hợp lệ. Ghi thành **ADR-0015** (cập nhật "điều kiện xem lại" của ADR-0012).

**Đường cấp quái giữa các chương — owner chốt 2026-12-17.** 30 là trần của **mọi thứ**: người
chơi lẫn cấp quái Thường của màn cuối chương 5. Trong một chương cấp tăng dần theo màn. Chương sau
**bắt đầu cao hơn điểm đầu của chương trước nhưng chồng lên nó**, không nối tiếp từ điểm cuối
(owner: "chương 1 là 1, 2, 3… thì chương 2 bắt đầu bằng 3, 4, 5, 6…"). Mục đích: chương sau
không dễ đi khi người chơi đã nâng cấp lính và có thẻ, mà đường cấp vẫn nằm trong 30 tới chương 5.

| Chương | Cấp quái Thường (màn 1 → 10) | |
| --- | --- | --- |
| 1 | 3 → 10 | đã có, giữ nguyên |
| 2 | 11 → 20 | đã có, giữ nguyên |
| 3 | khoảng 15 → 23 | chương này; số cuối do sim |
| 4 · 5 | khoảng 19 → 26 · 22 → 28 | dự kiến, chốt khi làm chương đó |

Khó cộng thêm cấp theo `enemyLevelFor` (±3 từ cấp 17, ±4 từ cấp 24), nên Khó cuối chương 5
chạm khoảng 30–32: chấp nhận được, Khó vốn là thử thách vượt cấp như Khó chương 2 (owner đã
nêu ở backlog). Ghi bảng này vào **ADR-0015**.

**Bot mô phỏng giả định người chơi đã nâng cấp** (owner: chương sau phải tính lính đã nâng và
thẻ đã có). Hồ sơ kỳ vọng (`src/sim/expectedProfile.ts`) tiêu vàng nâng cấp tới trần 30 như người
chơi thật. Chương 1–2 **chạy lại** `pnpm test:balance` với hồ sơ mới: vàng của chương 1–2 khó đủ
cho cấp 21+ nên dự kiến không trôi; nếu một ô trôi khỏi dải, báo owner kèm số đo trước khi chỉnh
dữ liệu chương cũ (không tự chỉnh).

**Màu bậc theo cấp (FR-41, ADR-0010) — Claude chọn, không thông báo riêng:** 1–5 thường · 6–10
xanh lá · 11–15 xanh lam · **16–29 hồng** · **30 vàng**. Vàng vẫn nghĩa là "tối đa"; lính cấp 20
của save cũ chuyển từ vàng sang hồng và Doanh trại/Cửa hàng hiện nút nâng tiếp lên 21, đủ để
hiểu trần đã nâng. Không thêm thông báo một lần (sẽ cần cờ "đã xem" trong save, tức lên phiên bản
save). Quái dùng cùng thang (bước "Quân địch").

**Hệ quả phải xử lý:**
- Vàng thưởng chương 3 phải đủ cho đường giá tới quanh cấp 23–25 (giá nhân 1,15 mỗi cấp). Dò bằng
  sim.
- `giftLevel` của chương 3 đo bằng `pnpm sim --chapter 3` như chương 2 (cấp Gióng trong hồ sơ kỳ
  vọng khi tới 3-1), không vượt anh hùng mạnh nhất.

## 3. Địa hình Thành lũy (FR-58)

`TerrainId` thêm `"citadel"`: nền xa là ảnh AI `citadel_far` (tường đất, rào gỗ, tháp canh, cổng
thành), mặt đất đất nện. Có bản vẽ code dự phòng như các địa hình khác (`src/art/terrain.ts`).
Hoạt ảnh nền (FR-30): mây trôi và cờ trên tháp phấp phới — Claude chọn; trong ngân sách
`AMBIENT_CAP` (NFR-PERF-05), đứng yên khi giảm chuyển động (NFR-A11Y-05). Vị trí cờ trên ảnh đo
tay theo pixel như khói bếp (bất biến #8) và ghi ở `spec.ts`.

Hai mép ảnh nền chưa chắc nối liền khi lặp: kiểm lúc nhập; nếu lộ vết nối thì làm mờ chéo hai
mép lúc `pnpm art:import` thay vì vẽ lại.

## 4. Nội dung (FR-57)

### 4.1 Id (trùng tên file hình, như chương 2)

| Thiết kế gốc | Id | Rig |
| --- | --- | --- |
| Lý Bí · Mai Thúc Loan | `lybi` · `maithucloan` | humanoid |
| Quân Vạn Xuân · Nỏ thành | `quan_van_xuan` · `no_thanh` | humanoid |
| Nghĩa binh Hoan Châu · Dân phu khiêng đá | `nghia_binh_hoan_chau` · `dan_phu_da` | humanoid |
| lính giáo Lương · cung Lương · máy bắn đá · thầy tướng | `luong_giao` · `luong_cung` · `luong_mayda` · `luong_thaytuong` | humanoid ×3 · máy bắn đá rig-lite |
| kỵ Đường · khiên Đường · đô úy · đô hộ | `duong_ky` · `duong_khien` · `duong_douy` · `duong_doho` | rider · humanoid ×3 |
| nền thành lũy | `citadel_far` | — |

Phe: quân **Lương** giáp đen vải đỏ sẫm, quân **Đường** giáp thép vải xanh xám. Tên hiển thị theo
sách giáo khoa ("quân Lương", "quân Đường", "đô hộ"), không tên quốc gia hiện đại.

### 4.2 Anh hùng (theo gốc)

- **Lý Bí** — quà khi thắng 2-10, hợp **thành lũy**. Kỹ năng ★ **Vạn Xuân**: dựng lũy gỗ chắn
  trước mặt (cơ chế `wall` sẵn có) **và** hồi máu nhà mình.
- **Mai Thúc Loan** — mua bằng vàng (khóa tới khi chương 3 mở), hợp **đồng bằng**. Kỹ năng ★
  **Nghĩa quân Hoan Châu**: gọi 3 Nghĩa binh Hoan Châu tạm thời đứng trước anh hùng.

### 4.3 Hai cơ chế mới (FR-59)

- **Hồi máu nhà** (Vạn Xuân): hồi một lượng máu cho nhà phe ta, không vượt máu tối đa. Lõi hiện
  chỉ hồi máu lính (`heal`); thêm phần hồi nhà vào hiệu ứng của Vạn Xuân. Hiện số hồi trên nhà
  như số hồi máu lính.
- **Gọi lính tạm** (Nghĩa quân Hoan Châu): thêm 3 combatant phe ta theo định nghĩa
  `nghia_binh_hoan_chau`, ở cấp của lính đó trong save (chưa sở hữu thì cấp anh hùng), có thời hạn
  sống (dùng `lifeMs` sẵn có như lũy), **không** tính vào nhiệm vụ "triệu N lính", không tốn năng
  lượng lính. Hết hạn thì biến mất, không tính là bị giết (không cho địch điểm giết/năng lượng).

Cả hai đi qua hàm sẵn có cho sát thương/hồi máu (bất biến #13) và bốc ngẫu nhiên (nếu có) qua
`s.rng` theo thứ tự cố định (bất biến #1).

### 4.4 Lính ★

| Id | Vai (FR-44) | Ghi chú |
| --- | --- | --- |
| `quan_van_xuan` | khiên (guard, giơ khiên) | khiên + giáo, đỡ đòn |
| `no_thanh` | tầm xa, chậm, mạnh | "tầm xa mạnh, chậm" |
| `nghia_binh_hoan_chau` | cận chiến rẻ, nhanh | "bộ binh đông" — lính rẻ để dồn |
| `dan_phu_da` | tầm xa đánh lan (`splash`) | "ném đá, đánh lan" |

Mỗi lính có kỹ năng cấp (FR-45) chọn từ các hiệu ứng sẵn có — Claude chọn khi làm, ghi ở plan.

### 4.5 Quân địch và màn

**Claude chọn:** quân Lương trước, quân Đường đến dần, đúng thứ tự lịch sử (Lý Bí 544 đánh
Lương, Mai Thúc Loan 722 đánh Đường):

- 3-1…3-3: chỉ quân Lương (giáo, cung, thầy tướng; máy bắn đá từ 3-2).
- 3-4…3-7: Lương + Đường (kỵ, khiên vào dần).
- 3-8…3-10: nghiêng về Đường; trùm **đô hộ** ở 3-10.
- Tinh nhuệ **đô úy** ở mọi màn như chương 2 (một tinh nhuệ mỗi chương, theo gốc §1).

Địa hình (Claude chọn): thành lũy ×3 (3-1, 3-5, 3-10, là màn của Lý Bí) · đồng bằng ×3 (3-2, 3-6,
3-9, là màn của Mai Thúc Loan) · làng ×2 · núi ×2. Trùm ở thành lũy, địa hình anh hùng tặng.
Cấp quái Thường theo bảng §2 (khoảng 15 → 23), số cuối dò bằng sim (ADR-0012).

### 4.6 Kỹ năng chung, vật phẩm, thẻ (gốc §1 cho số lượng; tên và hiệu ứng: Claude chọn)

| Loại | Id | Tên | Hiệu ứng (cơ chế sẵn có) |
| --- | --- | --- | --- |
| Kỹ năng chung | `da_lan` | Đá lăn | đá lăn dọc làn, gây sát thương và đẩy lùi (`trample`, yếu hơn Voi xung trận) |
| Kỹ năng chung | `phong_hoa_dai` | Phong hỏa đài | đốt đài báo hiệu: cộng ngay năng lượng lính (`unitEnergy`) |
| Vật phẩm | `lay_no_dong` | Lẫy nỏ đồng | +công cho lính tầm xa |
| Vật phẩm | `giap_la` | Giáp lá | +máu cho anh hùng |
| Thẻ | `card_van_xuan`, `card_nghia_quan_hoan_chau` | — | thẻ kỹ năng ★, như thẻ kỹ năng ★ chương 2 (`repeatSkill` ở cấp tối đa) |
| Thẻ | `card_no_thanh`, `card_dan_phu_da` | — | thẻ lính ★, như thẻ lính ★ chương 2 |

Thẻ đặt `requires` theo anh hùng; vật phẩm và kỹ năng chung vào bảng đồ rơi của chương 3 (§5) và
Cửa hàng như chương 2.

### 4.7 Cân bằng

Cùng dải và cùng quy trình như chương 2 (`docs/specs/chapter-1/balance-sim.md`): bảng chương 3
thêm vào file đó; test cân bằng từng màn `src/sim/balance/chapter3-stage-*.test.ts`; sàn chơi
được cho Lý Bí ở 3-1, 3-5, 3-10 (Thường ≥ 45%), như sàn của Hai Bà Trưng. Mô phỏng vẫn chơi Thánh
Gióng cho chương 3 trừ khi số đo cho thấy phải đổi (lý do ở `chapter-2/design.md` §3).

## 5. Đồ rơi ngẫu nhiên ở mọi màn (FR-60, thay phần "chỉ trùm" của FR-22) — owner chốt 2026-12-17

Hiện chỉ màn trùm có bảng đồ rơi và luôn rơi một món. Owner: đồ rơi nên ngẫu nhiên, không nhất
thiết phải là trùm. Áp cho **mọi chương** (1–3), không chỉ chương 3.

- **Màn thường:** thắng thì có **tỷ lệ** rơi một món. Claude chọn mặc định Dễ 10% · Thường 20% ·
  Khó 30% (số nằm trong `src/core/balance.ts`, bất biến #6), cường hóa +0…+1.
- **Màn trùm:** giữ như cũ, luôn rơi, +0…+2.
- **Bảng đồ rơi theo chương:** mỗi màn dùng bảng của chương mình (kỹ năng chung và vật phẩm của
  chương đó và các chương trước, như bảng trùm hiện nay), nên đồ chương mới chỉ rơi khi đã tới
  chương đó.
- Thua không rơi gì. Bốc tỷ lệ và bốc món đi qua `rng` của kết quả màn theo thứ tự cố định.
- **Màn chuẩn bị** hiện dòng đồ rơi ở mọi màn, kèm tỷ lệ của độ khó đang chọn; bảng kết quả hiện
  món rơi và "Mới!" như FR-22.

```
 Màn chuẩn bị · cột phải (đã có ở màn trùm, nay ở mọi màn)
 ┌──────────────────────────────────┐
 │ ĐỒ RƠI                            │
 │ 20% rơi 1 trong 8 món · +0…+1     │   ← màn thường, độ khó Thường
 │ (màn trùm: chắc chắn · +0…+2)     │
 └──────────────────────────────────┘
```

Mô phỏng cân bằng không tính đồ rơi (như hiện nay), nên tỷ lệ thắng không đổi; đồ rơi là phần
thưởng thêm.

## 6. Giao diện

Không có màn hình mới. Tab "Chương 3" trên bản đồ, quà chương, khóa Mai Thúc Loan trong Cửa hàng
và bước "Quân địch" đều tự có từ khung nhiều chương (FR-31, FR-32, FR-46). Chỗ đổi nhìn thấy:
màu bậc theo cấp (§2), số cấp tới 30 ở Doanh trại/Cửa hàng, dòng đồ rơi ở mọi màn (§5), nhãn
i18n cho mọi id mới (NFR-I18N-01). Không cần mockup (dòng đồ rơi dùng lại khối đã có); kiểm bằng
ảnh chụp trên app thật ở 375/768/1024/1440.

## 7. Để lại cho người làm

- Mọi con số: chỉ số, giá, cấp màn, vàng, bộ quái, thời hạn lính tạm, lượng hồi nhà.
- Kỹ năng cấp của 4 lính ★ và 8 quân địch, chọn từ hiệu ứng sẵn có.
- `<id>_rig.json` cho bảng nào cắt lệch (ít nhất `duong_ky`: thân ngựa sát mép ô, bắp tay mang
  giáp vai đầu thú của đô úy) và `config.ts` cho người cưỡi.
- Tên hiển thị tiếng Việt cho id, kỹ năng, vật phẩm, thẻ.
