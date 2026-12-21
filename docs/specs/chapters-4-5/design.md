# Chương 4 · Ngô Quyền và Chương 5 · Quang Trung: thiết kế

> **Liên quan:** FR-61 · FR-62 · FR-63 · FR-64 · FR-65 · FR-15 · FR-26 · FR-30 · FR-32 · FR-48 · FR-56 · FR-59 · FR-60 · ADR-0009 · ADR-0012 · ADR-0013 · ADR-0015 · ADR-0016 · NFR-PERF-05 · NFR-I18N-01 · NFR-A11Y-05
> **Nội dung gốc (chốt):** `docs/specs/chapters-2-5/design.md` §1, §Chương 4, §Chương 5 · khuôn: `docs/specs/chapter-3/design.md`
> **Ngày:** 2026-12-18 · **Trạng thái:** chờ owner duyệt

Thiết kế gốc chốt **ai và cái gì** của hai chương. File này ghi các quyết định owner đã chốt khi mở
đợt (ghi như đã quyết), những chỗ gốc để ngỏ, và lựa chọn của Claude (ghi rõ "Claude chọn"). Số cân
bằng không ghi ở đây: chúng nằm trong `src/content/chapter4/`, `src/content/chapter5/` và được dò
bằng `pnpm sim`. Số nào dưới đây ghi "khởi điểm" là điểm bắt đầu cho bước cân bằng, không phải số
đã đo.

**Owner chốt khi mở đợt:** một nhánh `feat/chapters-4-5` chồng lên `feat/chapter-3` (chưa gộp);
một design, một plan; mỗi chương một task nội dung. Trả ba món nợ (§2) **trước** nội dung.

## 1. Vì sao và thế nào là xong

Chương 3 đã xây xong; bảng gốc còn chương 4–5 là hết chiến dịch đã hứa (Non-Goal "làm trọn một
chương rồi mới mở rộng", `overview.md` §4 — ở đây hai chương vì nội dung đã chốt từ 2026-12-12 và
hình đã vẽ phần lớn). Xong khi:

- Thắng 3-10 thì Ngô Quyền gia nhập, tab "Chương 4" mở; thắng 4-10 thì Quang Trung gia nhập, tab
  "Chương 5" mở. Chơi được 4-1 → 5-10 ở cả ba độ khó. Trần Hưng Đạo và Lê Lợi bán trong Cửa hàng khi
  chương của họ đã mở (FR-32).
- Mọi id có hình toàn thân đã vẽ thì hiện bằng hình đó (rig-lite, §7); 5 id chương 5 chưa có hình
  hiện bằng hình code tạm và nằm trong danh sách "chờ hình" của test (§7.3).
- `pnpm test:balance` xanh cho **năm** chương, mỗi màn trong dải Dễ 85–97 · Thường 60–80 ·
  Khó 25–50, 0 timeout, seed 1..200; sàn ≥ 0,45 Thường cho Ngô Quyền ở 4-1/4-5/4-10 và Quang Trung ở
  5-1/5-5/5-10 (như sàn Lý Bí); sàn Lý Bí ở 3-1/3-5/3-10 vẫn giữ sau khi hạ Vạn Xuân (§2.3).
- Bốn cơ chế lõi mới (§4.3, §5.3) có test lõi riêng; chương 1–3 không đổi hành vi vì các trường mới
  đều tùy chọn.

**Không làm:** âm thanh; tùy chỉnh phím (FR-18); bảng bộ phận (part sheet) cho id chương 4–5 (để
sau, §7); vẽ 5 hình còn thiếu của chương 5 (để sau khi công cụ vẽ hồi lượt); nâng trần cấp người
chơi (giữ 30, §6.1); đổi cấp quái chương 1; mô hình hai địa hình cho một anh hùng (§4.2).

**Hỏng dù chạy được (anti-goal):** đổi id một nhân vật khi bảng bộ phận về sau (save, thẻ,
`requires`, manifest đều gọi theo id); dạy bot gọi lính ★ làm chương 1–3 trôi khỏi dải mà không ai
báo; quân địch mang tên quốc gia hiện đại, quân Thanh vẽ bím tóc, hoặc Ngô Quyền / Trần Hưng Đạo /
Quang Trung / Lê Lợi bị vẽ hay viết thiếu trang trọng.

## 2. Trả nợ trước nội dung

Ba món trong `backlog.md` ghi "phải xong trước chương 4". Làm thành các task đầu của plan, mỗi
món một commit, trước khi thêm id nào của chương 4.

### 2.1 Gom bộ dựng màn

`chapter2/stages.ts` và `chapter3/stages.ts` giống nhau trừ dữ liệu; `chapter1/stages.ts` cũng cùng
khuôn `POOLS`/`EXTRA`/`poolAt`, chỉ khác công thức độ dài (2400 + 800/9 mỗi màn), quota (120) và
`roundsFor`. Gom thành một hàm dùng chung
`buildChapterStages` ở `src/content/stageBuilder.ts` (Claude chọn tên và chỗ), nhận: số chương,
`TERRAINS`, `GOLD`, `POOLS`, `EXTRA`, `LEVELS`, `eliteId`, `bossId`, độ dài khởi đầu, quota khởi đầu
(chương 2 là 2600/200, chương 3 là 2700/220). `poolAt` (POOLS ×3 + EXTRA), `roundsFor` và luật màn 10
là trùm 2 nhiệm vụ nằm trong hàm. Chương 1 có vào hàm hay không là việc người làm quyết (Claude
chọn: để người làm quyết), với điều kiện mảng `StageDef` của chương 1 **bằng nhau sâu** trước và sau
(độ dài/quota/`roundsFor` thành tham số nếu chương 1 vào). Kiểm: mảng `StageDef` của mọi chương được
gom, trước và sau khi gom, bằng nhau sâu (test so với bản chụp tạm trong commit gom, xóa khi xanh) và
`pnpm test:balance` không đổi một ô nào.

### 2.2 Hàng biểu tượng "Có thể rơi" ở màn chuẩn bị (FR-65)

Nay mỗi món trong bảng rơi một biểu tượng, bước = min(26, (pw−24)/số món): chương 3 có 20 món,
chương 5 sẽ có 28, các biểu tượng chồng nhau. Đổi (Claude chọn):

- Luật thu gọn theo **số biểu tượng vừa bề rộng** ở bước đầy 26 px, không theo chương: gọi `k` là
  số ô 26 px vừa trong `pw − 24`. Nếu mọi món vừa (`số món ≤ k`) thì hiện hết như nay.
- Không vừa: hiện `k − 1` biểu tượng rồi một ô chữ `+N` (N = số món không hiện), không biểu tượng
  nào chồng lên biểu tượng khác. Thứ tự: món **của chương màn đang chọn** (trọng số 3 của ADR-0016)
  trước, rồi các món cũ theo thứ tự bảng. Ở màn chương 1 (mọi món cùng chương) thì đó đơn giản là
  các biểu tượng đầu tiên vừa chỗ + `+N`.
- Dòng chữ tỷ lệ bên dưới giữ nguyên (`describeDropPool`). Chuỗi `+N` qua i18n (NFR-I18N-01).
- Không thêm bảng thông tin mới cho `+N` (danh sách đủ có ở Cửa hàng/Lò rèn).

Test (Claude chọn): một hàm thuần tính `{ shown, more }` từ số món, bề rộng và chương, có điểm kiểm
cho **chương 1 ở bố cục hẹp nhất** còn hiện hàng biểu tượng (màn 1-1, 12 món), cho 3-1 và 5-1 (thu
gọn), và cho trường hợp vừa hết. Kèm ảnh chụp trên app thật ở 375/768/1024/1440.

### 2.3 Bot gọi lính ★, rồi hạ Vạn Xuân

**Nguyên nhân:** `summonCommand` (`src/sim/bot.ts`) gọi lính đắt nhất **đang đủ** năng lượng. Năng
lượng vừa tới 15 là bot tiêu ngay, nên không bao giờ dồn được tới 45: lính ★ có trong `rosterFor`
mà không bao giờ ra trận, và Vạn Xuân bị đẩy lên 400 / bán kính 120 / 40 năng lượng / 9 s để Lý Bí
qua sàn chỉ với dân binh.

**Sửa (Claude chọn luật, người làm chỉnh hằng số trong `BOT`):** bot để dành cho lính ★ đắt nhất
của anh hùng đang chơi **bất kể giá** (45, 50, 70, 80… — giá lính ★ đều là số khởi điểm, dò ở bước cân
bằng; hòa giá thì lấy lính đứng trước trong `uniqueUnitIds` của anh hùng) khi lính đó hết hồi chiêu, trừ khi có quái trong `BOT.dangerRange` tính từ
nhà ta (khi đó tiêu như cũ). Sau mỗi lần gọi một lính ★, bot quay lại gọi lính rẻ cho tới khi lính
★ hết hồi chiêu lần nữa. Luật chỉ dùng thông tin người chơi thấy trên màn hình (như ghi chú đầu
`bot.ts`). Hồ sơ kỳ vọng (`expectedProfile.ts`) đã nâng cấp lính ★ của anh hùng được chơi, không
đổi.

**Sàn anh hùng phải giữ sau khi đổi bot** (Thường ≥ 0,45, `describeHeroFloor`): Hai Bà Trưng ở
`c2s1`/`c2s5`/`c2s10`; Lý Bí ở `c3s1`/`c3s5`/`c3s10`; và khi chương 4–5 vào, Ngô Quyền ở
`c4s1`/`c4s5`/`c4s10`, Quang Trung ở `c5s1`/`c5s5`/`c5s10`.

**Thứ tự đo:**
1. Đổi bot, chạy `pnpm test:balance` cho chương 1–3. **Báo mọi ô trôi** (bảng trước/sau trong
   `docs/specs/chapter-1/balance-sim.md`, lần 7).
   - **Chương 1 (luật owner, `chapter-3/design.md` §2, vẫn hiệu lực):** nếu một ô chương 1 trôi, **dừng
     và báo số cho owner** trước khi chạm **bất kỳ** dữ liệu chương 1 nào (kể cả bộ quái). Cấp quái
     chương 1 không bao giờ đổi. (owner chốt)
   - Chương 2–3: ô nào ra khỏi dải thì chỉnh bộ quái (`POOLS`/`EXTRA`) của màn đó; chỉ đổi cấp nếu bộ
     quái không đủ kéo về dải và vẫn theo quy tắc ADR-0015.
2. Hạ Vạn Xuân về phía một kỹ năng **phòng thủ** (lũy + hồi nhà là chính, đòn là phụ): hạ sát
   thương trước, rồi bán kính, rồi tăng lại hồi chiêu/năng lượng; giữ `hp` lũy và `baseHeal`. Dừng ở
   mức thấp nhất mà sàn Lý Bí ≥ 0,45 Thường ở 3-1/3-5/3-10 vẫn giữ (Claude chọn thứ tự). Ghi số mới
   và lý do vào ghi chú §4.2 của `chapter-3/design.md` (thay ghi chú Task 8) và lần 7 của
   `balance-sim.md`.
3. Xóa mục "Bot không gọi lính ★" khỏi §Nợ kỹ thuật của `backlog.md`.

Chương 4–5 cân **sau** bước này, trên bot mới.

## 3. Địa hình

Không có địa hình mới trong lõi: `river` đã có (FR-26, bè tre, sóng nước). Chương 4 dùng sông,
làng, đồng bằng, núi; chương 5 dùng đồng bằng, thành lũy, núi, làng.

### 3.1 Nền xa Sông bằng ảnh AI (FR-64)

`river_far.png` (1344 × 756, đã vẽ): nhìn **dọc theo dòng sông** về phía xa — núi đá vôi hai bên,
hai thuyền buồm ở giữa, nước chiếm nửa dưới. Đây là ảnh **phối cảnh**, không phải một dải chân trời
như `citadel_far`, nên khi lặp ngang mỗi ô có một điểm tụ riêng.

- Nhập qua `pnpm art:import` như `citadel_far`: importer chỉ thu nhỏ (`BACKDROP_MAX_SIDE` 1536), nên
  ảnh giữ 1344 × 756, không phóng; làm mờ chéo hai mép (`SEAM_BAND`). Người làm kiểm lớp xa vẽ theo
  chiều cao của texture chứ không giả định 768 px.
- Chấp nhận điểm tụ lặp lại (Claude chọn): trên màn hình rộng nhất thấy khoảng một ô rưỡi; vẽ lại ảnh
  thành dải chân trời không đáng một lượt vẽ. Nếu nhìn trên app thật thấy vướng mắt thì ghi nợ, không
  chặn đợt này.
- Ảnh có **dấu sao lấp lánh của Gemini** ở góc dưới phải (khoảng x 1222, y 628 trên ảnh gốc). Xóa
  bằng **một bước script** (Claude chọn): script nhỏ (hoặc bước của importer) xóa trắng/vá vùng dấu sao
  theo một danh sách khai `{ file, vùng }`, chạy trên file trong `.art-staging/` trước khi chép vào
  `assets/incoming`. **Không sửa tay** file nguồn; file trong `.art-staging/` chỉ được đổi qua script
  đó. Kiểm cả hình nhân vật chương 4–5 và thêm vào danh sách file nào có dấu.
- Hoạt ảnh (FR-30, `AMBIENT.river`): gợn và lấp lánh trên mặt nước tắt khi có ảnh (luật sẵn có
  `water && !hasArt`); mây, cò, lau giữ nguyên. **Mặt trời:** `sun` hiện có tính theo ô code, đặt lên
  ảnh sẽ lệch. Người làm đo trên `river_far` và quyết (Claude chọn để người làm quyết): hoặc thêm
  `artSun` cho sông (tọa độ theo pixel của ảnh đã nhập) và ghi vào bất biến #8, hoặc bỏ mặt trời khi
  có ảnh nếu bầu trời vẽ đã có ánh sáng riêng (trời ảnh hiện không vẽ mặt trời). Trong ngân sách `AMBIENT_CAP` (NFR-PERF-05), đứng yên khi giảm
  chuyển động (NFR-A11Y-05).
- Ảnh ~1–2 MB như `citadel_far`: cùng mục nợ "nền PNG nặng", ghi thêm `river_far` vào mục đó.

### 3.2 Thứ tự địa hình 10 màn (Claude chọn)

| Màn | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Chương 4 | sông | đồng bằng | làng | núi | sông | đồng bằng | làng | sông | núi | **sông** |
| Chương 5 | đồng bằng | núi | làng | thành lũy | đồng bằng | núi | làng | thành lũy | núi | **đồng bằng** |

Lý do: màn 1, 5, 10 (màn đo sàn anh hùng tặng) ở địa hình của anh hùng tặng, như chương 3; trùm ở
địa hình anh hùng tặng (Bạch Đằng 938 và 1288 đều trên sông; Ngọc Hồi – Đống Đa trên đồng bằng). Ở
chương 4 cả hai anh hùng hợp sông (§4.2) nên sông có 4 màn; chương 5 Lê Lợi có 3 màn núi (5-2, 5-6,
5-9) như Mai Thúc Loan ở chương 3.

## 4. Chương 4 · Ngô Quyền — quân Nam Hán, quân Nguyên (FR-61)

### 4.1 Id (trùng tên file hình đã vẽ, cố định)

| Thiết kế gốc | Id |
| --- | --- |
| Ngô Quyền · Trần Hưng Đạo | `ngoquyen` · `tranhungdao` |
| Thủy binh thuyền nhẹ · Lính đóng cọc | `thuy_binh_thuyen_nhe` · `linh_dong_coc` |
| Cảm tử quân "Sát Thát" · Thủy binh nhà Trần | `sat_that` · `thuy_binh_tran` |
| lính thủy Nam Hán · thuyền chiến · tướng trống trận | `namhan_thuy` · `namhan_thuyen` · `namhan_trong` |
| kỵ cung Nguyên · thiết kỵ Nguyên · lính khiên | `nguyen_kycung` · `nguyen_thietky` · `nguyen_khien` |
| tinh nhuệ vạn hộ · trùm nguyên soái | `nguyen_vanho` · `nguyen_nguyensoai` |
| nền sông | `river_far` |

"Pháp sư trống trận" của bảng gốc đổi thành **tướng trống trận** (`namhan_trong`) cho đúng sử: quân
Nam Hán không có pháp sư. Phe: **Nam Hán** màu ô liu / đồng thau, **Nguyên** lông xám / da nâu. Tên
hiển thị theo sách giáo khoa ("quân Nam Hán", "quân Nguyên"), không tên quốc gia hiện đại.

### 4.2 Anh hùng

- **Ngô Quyền** — quà khi thắng 3-10, `affinity: "river"`. Kỹ năng ★ **Cọc Bạch Đằng**
  (`coc_bach_dang`): cọc nhọn trồi lên trước mặt, gây sát thương và làm chậm (§4.3).
- **Trần Hưng Đạo** — mua bằng vàng (khóa tới khi chương 4 mở), `affinity: "river"`. Kỹ năng ★
  **Hịch tướng sĩ** (`hich_tuong_si`): toàn quân thêm máu tối đa và hồi máu (§4.3).

**Xung đột với code, và cách giải (Claude chọn, theo hướng owner cho phép):** bảng gốc cho Trần Hưng
Đạo hợp "sông/biển + đồng bằng", nhưng `HeroDef.affinity` là **một** `TerrainId` và mọi chỗ đọc nó
(buff +15% ở trận, dấu buff ở Chuẩn bị, bản đồ, HUD, Doanh trại — FR-24) giả định một giá trị. Giữ
một địa hình: **sông**. Không mở rộng thành mảng: chỉ một anh hùng cần, mà nó chạm năm chỗ hiển thị
và test cân bằng. Hệ quả: đồng bằng ở chương 4 không ai hợp; Trần Hưng Đạo vẫn mạnh ở sông cùng Ngô
Quyền. Ghi vào ghi chú tên hiển thị/mô tả Trần Hưng Đạo không nhắc "đồng bằng".

Chỉ số: nhỉnh hơn anh hùng chương 3 một chút, như chương 3 so với chương 2 (người làm đặt, cân bằng
dò). Giá Trần Hưng Đạo trên giá Mai Thúc Loan (3000).

### 4.3 Hai cơ chế mới (FR-63, phần chương 4)

Cả hai là trường **tùy chọn** thêm vào kiểu hiệu ứng có sẵn hoặc một kiểu mới; vắng trường thì hành
vi cũ giữ nguyên từng tick (chương 1–3 không đổi). Sát thương đi qua `dealDamage` (bất biến #13);
không bốc ngẫu nhiên nào mới (bất biến #1).

**a) Làm chậm — `damage.slow` (Cọc Bạch Đằng).** Lõi hiện **không có** làm chậm nào (chỉ có
`haste`, `aura` tốc độ). Thêm:

```ts
| { kind: "damage"; amount: number; radius: number; offset: number;
    slow?: { pct: number; durationMs: number } }
```

- Mỗi quân địch còn sống trong vùng sát thương nhận `slowPct = pct`, `slowMs = durationMs` (hai
  trường mới trên combatant, mặc định 0). Đang bị chậm thì lấy **pct lớn hơn, thời gian dài hơn**
  (cùng luật với `haste`).
- Tốc độ di chuyển nhân `(1 − slowPct)` sau mọi cộng tốc độ (hào quang, haste). **Không** đổi nhịp
  đánh. `slowMs` đếm lùi như `hasteMs`; về 0 thì `slowPct` về 0.
- `power` (cường hóa, thẻ) chỉ nhân sát thương, không nhân `pct` hay thời gian (Claude chọn: làm
  chậm cộng dồn vô hạn theo +N là phá cân bằng). Trùm và tinh nhuệ cũng bị chậm (Claude chọn).
- Khởi điểm: chậm 40% trong 3 s. Hiển thị: quái đang chậm có tint xanh nước nhạt; cọc trồi là
  hiệu ứng kỹ năng ở scene (FR-23), giảm hạt khi giảm chuyển động.

**b) Thêm máu tối đa tạm và hồi theo phần trăm — kiểu mới `inspire` (Hịch tướng sĩ).** `heal`
hiện hồi một lượng cố định và không có tăng máu tối đa; mở rộng `heal` sẽ đổi nghĩa trường `amount`.
Thêm một kiểu (Claude chọn):

```ts
| { kind: "inspire"; hpPct: number; healPct: number; durationMs: number }
```

- Đối tượng: mọi lính phe ta còn sống, kể cả lính gọi tạm; **không** anh hùng (như `rally`,
  `haste`), không lũy (`stationary`).
- Chưa được hịch: `add = maxHp × hpPct`, với `maxHp` là máu tối đa **hiện tại** của lính lúc đọc (đã
  gồm cấp, vật phẩm, thẻ) (Claude chọn); `maxHp += add`, `hp += add`; ghi `inspireAdd = add`,
  `inspireMs = durationMs`. Đang được hịch: chỉ làm mới `inspireMs`, **không** cộng thêm máu tối đa.
- Sau đó hồi `maxHp × healPct × power`, không vượt `maxHp`.
- Hết hạn: `maxHp = inspireBase` (máu tối đa lúc trước khi hịch, khôi phục đúng, không trừ nên không dư số lẻ, b60e08a), `hp = min(hp, maxHp)` (không giết ai); xóa `inspireAdd` và `inspireBase`. `inspireAdd` (phần máu cộng thêm) chỉ được ghi và xóa trong code chạy thật; còn lại chỉ test đọc nó.
- `power` chỉ nhân phần hồi. Khởi điểm theo gốc: `hpPct` 0,20, `healPct` 0,15, 8 s (Claude chọn
  thời hạn). Số hồi hiện như hồi máu lính hiện có.

### 4.4 Lính ★ (vai FR-44, kỹ năng cấp FR-45 từ hiệu ứng sẵn có — Claude chọn)

| Id | Anh hùng | Vai | Kỹ năng cấp | Ghi chú |
| --- | --- | --- | --- | --- |
| `thuy_binh_thuyen_nhe` | Ngô Quyền | cận chiến, nhanh, rẻ, `charge` | `knockback` | lao thuyền nhẹ vào trận; dòng lính rẻ để dồn |
| `linh_dong_coc` | Ngô Quyền | khiên (`guard`, giơ khiên), chậm | `reflect` | "dựng chướng ngại": chính nó là cọc chắn đường; phản đòn = cọc nhọn. **Không** thêm cơ chế đặt vật cản (giữ lõi gọn) |
| `sat_that` | Trần Hưng Đạo | cận chiến, công cao, máu thấp | `cleave` | cảm tử: đắt hơn dòng lính rẻ, chết nhanh |
| `thuy_binh_tran` | Trần Hưng Đạo | giáo (`reach`) | `pierce` | thủy binh giáo, đỡ tuyến |

Giá theo thước chương 1 (hp × dps ≈ 50 mỗi năng lượng, lính khiên trả thêm cho khiên), như chương 3.
Lính ★ đắt nhất của mỗi anh hùng là lính bot mới để dành (§2.3). Giá 45 của `linh_dong_coc` và `sat_that`
(và của lính ★ đắt nhất chương 5) là **số khởi điểm**, dò ở bước cân bằng.

### 4.5 Quân địch và màn (Claude chọn)

| Id | Lớp / vai | Năng lực | Kỹ năng cấp | Gốc chỉ số |
| --- | --- | --- | --- | --- |
| `namhan_thuy` | giáo | — | `pierce` (giáo móc) | như `luong_giao` |
| `namhan_thuyen` | cung (`ranged`), chậm | — | `volley` | cung nỏ `han_no` trên thân thuyền, máu 120 (§6.5, phán quyết owner 2026-12-21; trước: khiên như `han_thuy`, `cleave`) |
| `namhan_trong` | hỗ trợ (`drummer`) | `aura` công +, `defPct` | `tempo` | như `han_quansai` |
| `nguyen_kycung` | kỵ, `role: "ranged"`, nhanh | — | `volley` | cung `luong_cung` (tầm 170, công 14) trên ngựa nhanh (§6.5; trước: tầm 140, công 12) |
| `nguyen_thietky` | kỵ | `charge` | `stun` | nặng hơn `duong_ky`, chậm hơn |
| `nguyen_khien` | khiên | — | `stoneskin` | như `duong_khien` |
| `nguyen_vanho` | tinh nhuệ, bộ binh | — | `cleave` | như `duong_douy` |
| `nguyen_nguyensoai` | trùm | — | `cleave` | như `duong_doho` |

Chỉ số gốc trung lập theo chương (ADR-0012): bước lên đến từ cấp màn; quân "như X" lấy đúng chỉ số
và giá của X rồi chỉ đổi chỗ có lý do (lý do ở `chapter3/enemies.ts`: chỉ số gốc nhích lên giấu một
bước chương). `nguyen_kycung` là quân mới về vai (kỵ bắn cung) — kiểm `roleOf` tôn trọng `role`
khai tay với lớp `cavalry`.

Màn, theo thứ tự sử (Nam Hán 938 trước, Nguyên 1288 sau), như chương 3:

- 4-1…4-3: chỉ Nam Hán (lính thủy, tướng trống, thuyền chiến bắn nỏ **từ 4-1** — §6.5).
- 4-4…4-7: Nam Hán + Nguyên (khiên và thiết kỵ trước, kỵ cung từ 4-5).
- 4-8…4-10: nghiêng về Nguyên (quân Nguyên > nửa pool); trùm **nguyên soái** ở 4-10.
- Tinh nhuệ **vạn hộ** ở mọi màn, kể cả màn chỉ Nam Hán (một tinh nhuệ mỗi chương, theo gốc §1 — chương
  3 cũng để đô úy Đường ở màn chỉ Lương).

Độ dài, quota khởi điểm nối tiếp chương 3 (2800 / 240, Claude chọn); vàng thắng nối tiếp trên 1200
của 3-10. Mọi con số do sim dò.

### 4.6 Kỹ năng chung, vật phẩm, thẻ (tên và hiệu ứng: Claude chọn)

| Loại | Id | Tên | Hiệu ứng (cơ chế sẵn có) |
| --- | --- | --- | --- |
| Kỹ năng chung | `thuyen_moi` | Thuyền mồi | thả thuyền nhử chắn trước mặt: `wall` máu vừa, sát thương nhỏ, không hồi nhà |
| Kỹ năng chung | `hoi_dien_hong` | Hội nghị Diên Hồng | cả nước một lòng: khiên tạm cho mọi lính (`shield`) |
| Vật phẩm | `mai_cheo` | Mái chèo | +tốc độ di chuyển cho mọi lính (`units`, `speed`) |
| Vật phẩm | `mui_giao_sat` | Mũi giáo sắt | +công cho lính giáo (`{ unitClass: "spear" }`, `atk`) |
| Thẻ | `card_coc_bach_dang` | — | thẻ kỹ năng ★: +power, cấp tối đa `repeatSkill` (cọc trồi hai lần) |
| Thẻ | `card_hich_tuong_si` | — | thẻ kỹ năng ★: +power, cấp tối đa `repeatSkill` (lần hai chỉ hồi thêm, không cộng máu tối đa, §4.3b) |
| Thẻ | `card_linh_dong_coc` | — | thẻ lính ★: +power, cấp tối đa +15% máu |
| Thẻ | `card_sat_that` | — | thẻ lính ★: +power, cấp tối đa +15% công |

Thẻ đặt `requires: { heroId }` theo anh hùng. `dropIds` chương 4:
`["thuyen_moi", "hoi_dien_hong", "mai_cheo", "mui_giao_sat"]` (ADR-0016); cùng bán ở Cửa hàng.

## 5. Chương 5 · Quang Trung — quân Minh, quân Thanh (FR-62)

### 5.1 Id (cố định; năm id chưa có hình, §7.3)

| Thiết kế gốc | Id |
| --- | --- |
| Quang Trung · Lê Lợi | `quangtrung` · `leloi` |
| Quân Tây Sơn khiêng võng · Voi chiến Tây Sơn | `tayson_vong` · `voi_tayson` |
| Nghĩa quân Lam Sơn · Hỏa hổ | `nghia_quan_lamson` · `hoa_ho` |
| lính giáo Minh · hỏa thương · tướng trống | `minh_giao` · `minh_hoathuong` · `minh_tuongtrong` |
| kỵ Thanh · khiên mây Thanh · pháo binh | `thanh_ky` · `thanh_khienmay` · `thanh_phao` |
| tinh nhuệ đề đốc · trùm tổng đốc | `thanh_dedoc` · `thanh_tongdoc` |

Phe: **Minh** than chì / thép / xanh mòng két sẫm; **Thanh** xanh đen / đồng thau, **không** vẽ bím
tóc. Tên hiển thị "quân Minh", "quân Thanh".

### 5.2 Anh hùng

- **Quang Trung** — quà khi thắng 4-10, `affinity: "plain"`. Kỹ năng ★ **Thần tốc** (`than_toc`):
  toàn quân chạy nhanh và lính triệu ra hồi nhanh trong một lúc (§5.3a).
- **Lê Lợi** — mua (khóa tới khi chương 5 mở), `affinity: "mountain"`. Kỹ năng ★ **Lam Sơn tụ
  nghĩa** (`lam_son_tu_nghia`): phục binh Nghĩa quân Lam Sơn hiện ra **phía trước** anh hùng (§5.3b).

### 5.3 Hai cơ chế mới (FR-63, phần chương 5)

**a) Hồi triệu nhanh — `haste.summonCdPct` (Thần tốc).**

```ts
| { kind: "haste"; pct: number; durationMs: number; summonCdPct?: number }
```

- Phần `pct`/`durationMs` như `haste` hiện có (mọi lính, không anh hùng, không lũy).
- Có `summonCdPct`: trận ghi một hẹn giờ `s.rush = { speedPct, cdPct, ms }` (Claude chọn tên; không
  gọi `tempo` để khỏi lẫn với kỹ năng cấp `tempo`). `speedPct` = `pct × power` của lần đọc, `cdPct` =
  `summonCdPct`; đang chạy thì mỗi giá trị lấy lớn hơn, thời gian dài hơn. Trong lúc `ms > 0`, hồi chiêu
  **triệu lính** đếm lùi `TICK_MS × (1 + cdPct)` mỗi tick
  thay vì `TICK_MS`. Độ dài hồi chiêu không đổi (vẫn lấy từ `summonCooldownMs`, bất biến #9) nên
  vòng hồi chiêu trên HUD chỉ chạy nhanh hơn, đúng tỷ lệ. Hồi chiêu kỹ năng không đổi.
- **Mọi** lính phe ta xuất hiện trong lúc `s.rush` còn chạy — triệu thường lẫn lính gọi bằng kỹ năng
  (Lam Sơn tụ nghĩa, Nghĩa quân Hoan Châu) — nhận `haste` với `speedPct` và thời gian còn lại (Claude
  chọn: "toàn quân" gồm cả quân vừa tới). `inspire` thì **không** áp cho quân tới sau (Claude chọn).
- `power` nhân `pct` tốc độ như hiện nay, không nhân `summonCdPct`. Khởi điểm theo gốc: +60% tốc độ,
  6 s; `summonCdPct` khởi điểm 1,0 (hồi gấp đôi).
- Thẻ: `repeatSkill` vô tác dụng với luật "lấy lớn hơn" (lần hai trùng lần một), nên thẻ Thần tốc
  cấp tối đa thưởng +power thay vì nhắc lại (§5.6).

**b) Gọi lính phía trước — `summon.offset` (Lam Sơn tụ nghĩa).**

```ts
| { kind: "summon"; unitId: string; count: number; lifeMs: number; spacing: number; offset?: number }
```

- Lính thứ i đứng ở `heroX + (offset ?? 0) + i × spacing`, vẫn chặn trong `[nhà ta, nhà địch]` như
  nay. Vắng `offset` thì đúng như Nghĩa quân Hoan Châu hiện tại.
- Mọi luật lính tạm của FR-59 giữ nguyên (cấp, `lifeMs × power`, không tính nhiệm vụ triệu, hết hạn
  không cho địch điểm giết).
- Khởi điểm: 3 `nghia_quan_lamson`, `offset` 160 (Claude chọn: đủ để rơi vào giữa hoặc sau tuyến đầu
  địch — "đánh úp").
- Bot (`targetsFor`): với `summon` có `offset`, đếm quái quanh `heroX + offset` (Claude chọn), để bot
  thả phục binh nơi có quái. `inspire` và `haste` dùng vùng mặc định như hiện nay.

### 5.4 Lính ★ (Claude chọn)

| Id | Anh hùng | Vai | Kỹ năng cấp | Ghi chú |
| --- | --- | --- | --- | --- |
| `tayson_vong` | Quang Trung | cận chiến, nhanh, rẻ | `stoneskin` | quân khiêng võng thay nhau chạy: bền sức |
| `voi_tayson` | Quang Trung | kỵ/húc, đỡ đòn, `charge` | `stun` | như `voi_me_linh`, nặng hơn |
| `nghia_quan_lamson` | Lê Lợi | giáo (`reach`), rẻ | `crowd` | dòng lính để dồn; cũng là lính Lam Sơn tụ nghĩa gọi |
| `hoa_ho` | Lê Lợi | tầm xa ngắn, `splash` | `pierce` | ống phun lửa: tầm ngắn hơn cung, đánh lan |

### 5.5 Quân địch và màn (Claude chọn)

| Id | Lớp / vai | Năng lực | Kỹ năng cấp | Gốc chỉ số |
| --- | --- | --- | --- | --- |
| `minh_giao` | giáo | — | `pierce` | như `luong_giao` |
| `minh_hoathuong` | cung (`ranged`), đòn nặng chậm | — | `volley` | như `luong_cung`, cùng tầm 170 (§6.5; trước: tầm 130) |
| `minh_tuongtrong` | hỗ trợ (`drummer`) | `aura` công +, `defPct` | `tempo` | như `han_quansai` |
| `thanh_ky` | kỵ | `charge` | `knockback` | như `duong_ky` |
| `thanh_khienmay` | khiên | — | `reflect` | như `duong_khien` |
| `thanh_phao` | cung, rất chậm, `splash` | — | `volley` | như `luong_mayda`, tầm **xa hơn** (vượt mọi lính tầm xa của ta); "núm nặng" |
| `thanh_dedoc` | tinh nhuệ | — | `cleave` | như `duong_douy` |
| `thanh_tongdoc` | trùm | — | `cleave` | như `duong_doho` |

`thanh_phao` lấy `volley` chứ không `knockback` (Claude chọn): `knockback` chỉ chạy ở đòn đầu của
`charge` (`chargeImpact` trong `combat.ts`), nên với lính không lao thì nó không bao giờ nổ — đúng cả với
`da_vang` của `luong_mayda` hiện nay (ghi để người làm biết, không sửa trong đợt này). Không cơ chế mới.
Cùng lý do, kiểm lại `knockback` của lính ★ chương 4: `thuy_binh_thuyen_nhe` có `charge` nên giữ được.

Màn, theo thứ tự sử (Minh 1418–1427 trước, Thanh 1789 sau):

- 5-1…5-3: chỉ Minh (giáo, hỏa thương, tướng trống).
- 5-4…5-7: Minh + Thanh (kỵ, khiên mây vào dần; pháo từ 5-5 qua `EXTRA`, vào bộ gốc từ 5-8).
- 5-8…5-10: nghiêng về Thanh; trùm **tổng đốc** ở 5-10. Tinh nhuệ **đề đốc** ở mọi màn.

Quang Trung là quà nhưng quân của ông (Thanh) đến sau quân Minh của Lê Lợi: giữ thứ tự sử thay vì
thứ tự anh hùng (Claude chọn; sàn Quang Trung vẫn đo ở 5-1/5-5/5-10). Độ dài/quota khởi điểm 2900 /
260; vàng nối tiếp chương 4.

### 5.6 Kỹ năng chung, vật phẩm, thẻ (Claude chọn)

| Loại | Id | Tên | Hiệu ứng (cơ chế sẵn có) |
| --- | --- | --- | --- |
| Kỹ năng chung | `hoa_phao` | Hỏa pháo | phát pháo rơi xa phía trước: `damage` offset lớn, bán kính vừa |
| Kỹ năng chung | `an_tet_som` | Ăn Tết sớm | quân ăn Tết trước khi ra trận: hồi máu mọi lính (`heal`), mạnh hơn Hồi máu |
| Vật phẩm | `guom_thuan_thien` | Gươm Thuận Thiên | +20% công anh hùng (Claude chọn): cùng bước +0,05 của dòng vật phẩm anh hùng chương 1–3 (`giap_sat` +15% máu → `giap_la` +20% máu; `kiem_dong` +15% công → Gươm +20% công), `plusPct` 0,03 như các món đó |
| Vật phẩm | `co_lenh` | Cờ lệnh | −hồi chiêu triệu lính (`economy`, `unitCooldown`) |
| Thẻ | `card_than_toc` | — | thẻ kỹ năng ★: +power, cấp tối đa thêm +power (không `repeatSkill`, §5.3a) |
| Thẻ | `card_lam_son_tu_nghia` | — | thẻ kỹ năng ★: +power, cấp tối đa `repeatSkill` (6 phục binh) |
| Thẻ | `card_voi_tayson` | — | thẻ lính ★: +power, cấp tối đa +15% máu |
| Thẻ | `card_hoa_ho` | — | thẻ lính ★: +power, cấp tối đa `pierce` 0,15 |

`dropIds` chương 5: `["hoa_phao", "an_tet_som", "guom_thuan_thien", "co_lenh"]`.

## 6. Cấp quái và đồ rơi

### 6.1 Cấp quái Thường (ADR-0015) — khởi điểm, Claude chọn

| Chương | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3 (đã cân) | 15 | 15 | 15 | 17 | **18** | 18 | 19 | 19 | 21 | 21 |
| 4 | 18 | 19 | 19 | 20 | **22** | 22 | 23 | 24 | 25 | 26 |
| 5 | 23 | 23 | 24 | 25 | 26 | 27 | 27 | 28 | 29 | 30 |

- 4-1 = 18 = cấp giữa chương 3 (3-5); > 15 (đầu chương 3), ≤ 21 (cuối chương 3). 5-1 = 23 = giữa chương
  4 (22) + 1; > 18, ≤ 26. Test quy tắc chồng chương hiện có phủ cả hai.
- **Xung đột và cách giải:** owner cho quái vượt 30 và giữ `LEVEL.max` = 30; ADR-0015 lại ghi "khi cấp
  Thường màn cuối của một chương mới vượt trần thì nâng trần cùng đợt". Giải: cấp **Thường** chặn ở
  30 (5-10 = 30), nên ADR-0015 không bị kích; Khó (+2) lên tới 32, tinh nhuệ/trùm theo cấp màn — đó là
  chỗ "quái vượt 30". Nếu cân bằng đòi Thường > 30 thì dừng và hỏi owner (nâng trần theo ADR-0015),
  không tự vượt.
- Plan có task cân bằng dò trong quy tắc; chương 1 không đổi cấp.
- **Sau cân bằng (plan Task 9, balance-sim.md lần 8):**

  | Chương | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | 4 | 18 | 19 | 19 | 24 | **24** | 26 | 26 | 26 | 28 | 28 |
  | 5 | 25 | 25 | 25 | 26 | 26 | 27 | 27 | 28 | 29 | 30 |

  5-1 = 25 = giữa chương 4 (24) + 1; > 18, ≤ 28. Thường không vượt 30.

### 6.2 Quà chương và giá

`giftLevel` chương 4 và 5 đo bằng `pnpm sim --chapter 4|5` như chương 3 (cấp Gióng trong hồ sơ kỳ
vọng khi tới 4-1 / 5-1, chặn ở anh hùng mạnh nhất). Hồ sơ kỳ vọng nhiều khả năng đã chạm 30 ở chương
5: khi đó `giftLevel` = 30. Vàng thưởng đủ cho đường giá tới cấp quái của chương (dò bằng sim).
Đo (Task 9): Gióng **26** khi tới 4-1 và **28** khi tới 5-1 (chưa chạm 30: chạm từ 5-6), nên
`giftLevel` 26 / 28. Vàng giữ như bản nội dung (1250…1500, 1550…1800): mọi ô vào dải với nó.

### 6.3 Đồ rơi (ADR-0016, không đổi luật)

Mỗi chương thêm 2 kỹ năng chung + 2 vật phẩm vào `ChapterDef.dropIds` (§4.6, §5.6). Cấp cường hóa khi
rơi theo công thức chương sẵn có: chương 4 màn thường +3…+4, trùm +4…+5; chương 5 +4…+5, trùm +5…+6.
Bảng bốc chương 5 có 28 món (món chương 5 trọng số 3) — lý do của §2.2.

### 6.4 Cân bằng

Cùng dải, cùng quy trình chương 3: bảng chương 4–5 thêm vào `balance-sim.md`; test từng màn
`src/sim/balance/chapter4-stage-*.test.ts`, `chapter5-stage-*.test.ts`; sàn anh hùng tặng như §1. Mô
phỏng vẫn chơi Gióng cho chương 4–5 trừ khi số đo đòi đổi (lý do `chapter-2/design.md` §3), nay với
bot gọi lính ★ (§2.3).

### 6.5 Phán quyết owner 2026-12-21: "Đổi quân địch"

Task 9 dừng ở lần dò đầu (BLOCKED): với bộ quái của Task 7–8, chương 4 **100% mọi ô ở mọi cấp tới
30**. 4-1 chỉ Nam Hán (cận chiến) ở cấp 19, 22, 25, 28 đều 100/100 (Thường/Khó), cấp 30 99/97. Bot và
profile chương 4 dọn sạch quân cận chiến; ở chương 2–3 mối đe dọa đến từ cung nỏ (`han_no`,
`luong_cung` tầm 170) và máy bắn đá. Owner cho đổi chỉ số và vai quân địch chương 4–5 (giữ id, giữ
hình) để mỗi chương có quân đánh xa từ màn đầu:

- `namhan_thuyen`: thuyền chiến chở lính nỏ. Lớp `archer`, cung `han_no` (công 14, 1100 ms, tầm 170)
  trên thân thuyền chậm (tốc 40), máu 120, kỹ năng cấp `volley` (`no_ban_loat`), giá 34 giữ nguyên
  (√(máu × dps) so với 22 của `han_no`). Được vào 4-1 (bỏ luật "từ 4-2").
- `nguyen_kycung`: cung của `luong_cung` (tầm 170, công 14) trên ngựa nhanh; giá 24 giữ. Vào từ 4-5.
- `minh_hoathuong`: tầm 130 → 170 (bằng `luong_cung`), giữ đòn nặng chậm; giá 22 giữ.
- `thanh_phao` giữ nguyên (tầm 280, tốc 30). Hết giờ từ 5-5 dọn bằng dữ liệu: khiên mây tối đa một
  bản mỗi bộ gốc, pháo vào qua `EXTRA` ở 5-5…5-7. Ở bộ chốt seed 1…200 không còn hết giờ.

Núm mềm là **tỷ lệ quân đánh xa trong bộ**, không phải tầm: tầm của tướng trống `namhan_trong` 60 →
150 làm 4-1 rơi từ 100% xuống 4% (vách đá, không dùng); tầm kỵ cung 170 → 200 gần như không dịch.

**Ngoài phán quyết trên (không phải quân địch): một số lính ★ đổi theo điều khoản sàn của plan Task 9**
("signature/★ numbers … only if a floor fails"). Với `tayson_vong` tầm 35, sàn Quang Trung là 18 / 0 / 0%
(5-1 / 5-5 / 5-10). Đổi `than_toc`, giá voi hay nhân đôi chỉ số vọng đều không làm sàn nhích. Tầm 60
cho 95 / 98 / 95%. Vọng đánh bằng đòn khiêng, nên tầm 60 vẫn là `melee`. Đây là thay đổi cách chơi lính ★
của một anh hùng, cần owner xem ở cổng review.

**Cơ chế của bậc 59 → 60** (5-5: 0% ở tầm 59, 98% ở tầm 60): khi rào chắn còn dựng, lính ta dừng
ở `barrierX` = nhà địch − `BARRIER_OFFSET` (60). Quái sinh ra ở cổng nhà địch, và cung/pháo đứng
bắn từ đó. Lính tầm < 60 đứng ở rào không bao giờ chạm được chúng. Lính tầm ≥ 60 đánh quái ngay lúc
sinh ra, như đội tre của Gióng (tầm 70). Bằng chứng là bậc rơi đúng vào hằng số này; tầm tướng
trống địch gần như không đổi gì (vọng 35 với trống 30: 8%, vọng 50 với trống 45: 10%, vọng 60 với
trống 70: 98%). Test `chapter5.test.ts` ghim `tayson_vong.range ≥ BARRIER_OFFSET`. Chi tiết số:
`balance-sim.md` lần 8.

## 7. Hình

### 7.1 Bây giờ: hình toàn thân + rig-lite

Không id nào của chương 4–5 có bảng bộ phận. Mọi id có `<id>_full.png` trong `.art-staging/` nhập bằng
`pnpm art:import` thành hình toàn thân (xóa nền giấy, ≤ 512 px, FR-35) và chạy **rig-lite** như
`luong_mayda` ở chương 3: không vào `RIG_MANIFEST`, không khai mẫu trong `templates.ts` (khai mẫu là
lúc có bảng). Đã có hình (23): 4 anh hùng, 8 lính ★, 8 quân chương 4, và `minh_giao`,
`minh_hoathuong`, `thanh_ky`.

### 7.2 Sau: bảng bộ phận, khi công cụ vẽ hồi lượt

Vẽ bảng 4×3 theo `docs/art/agent-brief.md`, nhập, rồi id chuyển từ rig-lite sang rig. **Id không
đổi.** Mẫu dự kiến (Claude chọn, chốt lúc vẽ): `rider` (ADR-0013) cho `nguyen_kycung`,
`nguyen_thietky`, `thanh_ky`, và `nguyen_nguyensoai` nếu hình cưỡi ngựa; `quadruped` hoặc `rider` cho
`voi_tayson` tùy hình có quản tượng; humanoid cho phần còn lại. `namhan_thuyen` (thuyền chiến) và
`thanh_phao` (pháo) **giữ hình toàn thân vĩnh viễn** như máy bắn đá — không mẫu nào hợp (Claude chọn
cho thuyền; pháo theo owner).

### 7.3 Năm id chưa có hình

`thanh_khienmay` (đã vẽ, chưa lưu), `thanh_phao`, `minh_tuongtrong`, `thanh_dedoc`, `thanh_tongdoc`.
`artRequestFor` đã trả hình code tạm (`placeholderSvg`) cho id không có trong `ART_MANIFEST`, nên trận
và Chuẩn bị chạy được không cần đổi code.

Test chương 5 khai một danh sách tường minh `ART_PENDING` gồm đúng 5 id này và kiểm hai chiều:
id **ngoài** danh sách phải có `ART_MANIFEST[id].ext === "png"`; id **trong** danh sách phải **không**
có, và `artRequestFor(id).kind === "placeholder"`. Hình về mà quên rút id khỏi danh sách thì test đỏ,
nên danh sách tự co lại. Test chương 4 không có danh sách này (đủ hình). Cả hai test kiểm
`RIG_MANIFEST[id]` chưa có cho mọi id của chương (rig-lite), đổi khi bảng về. Ghi nợ "5 hình chương 5"
vào `backlog.md` §Việc tiếp theo.

Tinh nhuệ chương 5 xuất hiện ở mọi màn, nên tới khi có hình, mỗi màn chương 5 có ít nhất một hình
code tạm — chấp nhận (owner chốt), không chặn chương.

## 8. Giao diện

Không có màn hình mới. Tab "Chương 4", "Chương 5", quà chương, khóa Trần Hưng Đạo / Lê Lợi trong Cửa
hàng, bước "Quân địch" đều tự có từ khung nhiều chương (FR-31, FR-32, FR-46). Chỗ đổi nhìn thấy: hàng
"Có thể rơi" gọn (§2.2), nền Sông bằng ảnh (§3.1), tint quái bị chậm và hiệu ứng ba kỹ năng ★ mới
(§4.3, §5.3), nhãn i18n cho mọi id mới (NFR-I18N-01). Không cần mockup: §2.2 chỉ đổi cách xếp trong
khối đã có. Kiểm bằng ảnh chụp app thật ở 375/768/1024/1440.

## 9. Để lại cho người làm

- Mọi con số: chỉ số, giá, cấp màn trong quy tắc, vàng, bộ quái, độ dài/quota, các hằng mới (làm chậm,
  hịch, Thần tốc, offset phục binh), hằng `BOT` mới.
- Tên hiển thị tiếng Việt cho id, kỹ năng, vật phẩm, thẻ; mô tả thông tin kỹ năng (FR-40) cho ba hiệu
  ứng mới.
- Hiệu ứng nhìn: cọc trồi, tint chậm, tiếng hịch, vệt Thần tốc, phục binh hiện ra.
- Chi tiết cách `combat.ts` nhân `(1 − slowPct)` và chỗ đếm lùi `inspireMs`/`s.rush` trong `step`, giữ
  thứ tự tick hiện có (bất biến #2).
- Biểu tượng (`src/art/icons.ts`) cho 4 kỹ năng chung, 4 vật phẩm, 8 thẻ mới.
