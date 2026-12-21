# Bất biến chịu lực

> **Trả lời:** Sửa gì thì hệ thống sai **âm thầm** — test vẫn xanh mà kết quả vẫn sai?
> **Trạng thái:** 🟢 đủ cho lõi luật chương 1
> **Cập nhật:** 2026-12-21 · #12 thêm uy lực quái (ADR-0018); 2026-12-21 · thêm #14 (làm yếu); 2026-12-18 · #8 đổi theo nền citadel (chương 3); trước đó thêm #12, #13 (unit-roles)
> **Cập nhật khi:** phát hiện một bất biến mới — thường là ngay sau khi ai đó vừa phá nó

<!-- CÁCH ĐIỀN
ĐỌC FILE NÀY TRƯỚC KHI SỬA BẤT KỲ DÒNG CODE NÀO.

Bất biến ở đây KHÁC quy ước code. Quy ước format/naming thì ESLint bắt được; bất
biến thì không có công cụ nào bắt, và vi phạm nó thì code vẫn chạy, test vẫn xanh,
chỉ có kết quả là sai.

VIỆC CỦA BẠN: xoá dòng không áp dụng, thêm bất biến riêng của dự án, đổi sang 🟢.

GIỮ FILE NÀY < 40 DÒNG NỘI DUNG. Nó được đọc mỗi lần sửa code; dài ra là không ai
đọc nữa. Thứ gì không thuộc loại "sai âm thầm" thì bỏ ra khỏi đây.

KHÔNG chứa: quy ước format/naming (-> lint config), kiến trúc (-> architecture.md).
-->

| # | Bất biến | Vi phạm thì sao |
| --- | --- | --- |
| 1 | Mọi số ngẫu nhiên trong core lấy từ **`s.rng`** (hoặc `Rng` truyền vào), theo **thứ tự gọi cố định**. Không `Math.random`, không thêm/bớt/đổi chỗ một lần bốc mà không cố ý | Cùng seed ra trận khác: replay, test theo seed và bảng `balance-sim.md` lệch mà không test nào báo |
| 2 | Trong `step`, **`countKills` chạy ngay sau `updateField`**, vì nó đếm quái chết từ `s.events` của tick đó | Đổi chỗ thì nhiệm vụ giết và `killEnergy` đếm thiếu hoặc đếm sang tick khác |
| 3 | Hồi chiêu skill **khóa theo def id** (`s.cooldowns.skills[id]`), không theo ô | Hai bản cùng một skill dùng chung một hồi chiêu; vì vậy `equip` cấm trùng skill trong cùng anh hùng |
| 4 | Lính ta và quái **chung một bảng `content.units`**; `side` phân biệt. Modifier theo `unitClass` chỉ áp cho phe ta | Thêm id trùng giữa hai phe, hoặc áp mod không lọc `side`, là buff nhầm quái |
| 5 | `src/core` và `src/content` **không import phaser** và không dùng `window`/`document`/`localStorage` (`purity.test.ts`) | Lõi không chạy được trong mô phỏng headless và test node |
| 6 | Số cân bằng chỉ nằm trong **`src/content/`** hoặc **`src/core/balance.ts`** | Số rải trong logic thì chỉnh cân bằng sót chỗ, mô phỏng đo một bộ số khác bộ đang chạy |
| 7 | Thẻ chọn giữa trận đưa vào `applyCardMidBattle` phải là **`cardLevelDelta`**, không phải `cardModifiers` của cấp mới | Các cấp cũ bị cộng hai lần; chỉ số vẫn "hợp lý" nên không ai thấy |
| 8 | Tọa độ khói bếp và mặt trời trên ảnh nền AI (`src/scenes/ambient/spec.ts` `smoke.art`, `artSun`, `flags.art`) **đo tay theo pixel của đúng ảnh hiện có**. Cờ thành (`citadel` `flags.art`, raster 1536 × 768): mỗi lá cờ vẽ sẵn là một bộ `[x, y, dài, độ rủ, cao]` — gốc bản lề ở đỉnh cột cờ (114, 233) · (739, 206) · (1439, 225), dài 84 · 88 · 77 px, rủ 0.17 · 0.19 · 0.22 rad, cao 18 · 22 · 20 px; dải đỏ động phủ lên đúng lá cờ vẽ (không thêm lá cờ thứ hai) — đo trên chính `public/art/backgrounds/citadel_far.png` (importer hạ xuống 1536 × 768), từ vùng đỏ và nét viền mực của mỗi lá cờ; đã kiểm sau import | Thay hoặc vẽ lại ảnh nền ở `public/art/backgrounds/` thì khói bốc giữa trời, quầng sáng lệch khỏi mặt trời; không test nào báo |
| 9 | Giá trị một thẻ ở một cấp lấy từ **`cardLevelPct`**, không tự nhân `perLevel.pct × cấp`; hồi chiêu lấy từ **`summonCooldownMs` / `skillCooldownMs`**, không đọc thẳng `def.cooldownMs` (ADR-0008) | Thẻ cấp 20 mạnh gấp đôi sau cấp 10, mô tả thẻ lệch số thật, vòng hồi chiêu trên HUD bắt đầu ở giữa |
| 10 | Sửa `src/content/`, `src/core/balance.ts` hay `src/sim/` thì phải chạy **`pnpm test:balance`** (100 seed, dải thật). `pnpm test` chỉ chạy bản khói 40 seed với dải nới ±12 điểm | `pnpm test` vẫn xanh trong khi tỷ lệ thắng đã trôi ra khỏi dải (`balance-sim.md`) |
| 11 | Hub, trận và mô phỏng gọi màn bằng **vị trí trong chiến dịch** (`stageAt` / `stageOrder` ở `src/core/campaign.ts`, 2-1 là 11), không bằng `StageDef.index` (bắt đầu lại từ 1 mỗi chương); save gọi bằng id màn (ADR-0009) | Chọn 2-1 mà vào 1-1, mở khóa nhầm chương, hồ sơ mô phỏng của chương 2 lấy vàng của chương 1 |
| 12 | Cấp quái của trận là **`enemyLevelFor(stage, difficulty)`** (đã cộng độ khó, ADR-0012), lưu ở `s.enemyLevel`; chỉ số quái lấy từ `enemyStats(def, cấp, s.enemyPower)` (uy lực của màn qua `enemyPowerFor`, ADR-0018; máu nhà địch cũng nhân nó) và `addCombatant(..., cấp, { level: s.enemySkillLevel, smooth: true })` — kỹ năng quái theo cấp **Thường**. Không đọc thẳng `stage.enemyLevel` | Khó/Dễ ra cùng chỉ số với Thường, bước Quân địch hiện cấp khác cấp đang đánh, quái sau trần cấp yếu hơn số hiện ra, kỹ năng quái mở sai màn |
| 13 | Sát thương lên combatant đi qua **`dealDamage`** (giáp, hào quang, giơ khiên, Mình đá, rồi khiên tạm); đòn lính đánh lính đi qua `hitFoe` trong `combat.ts` để phản đòn chạy. Không trừ `hp` trực tiếp | Khiên mây và lính đá mất giảm sát thương, Khiên chông không phản; test kỹ năng vẫn xanh vì chúng gọi đúng hàm |
| 14 | Làm yếu (weaken) **không** nhân trước vào `atk`: `(1 − weakenPct)` chỉ áp trong `hitDamage` khi `weakenMs > 0`, để hết hạn thì sát thương trở về đúng giá trị cũ | Gộp weaken vào `atk` thì hết hạn không khôi phục chính xác; sát thương lệch dần, test từng đòn vẫn xanh |
