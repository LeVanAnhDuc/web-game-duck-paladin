# Duck Paladin

Game thủ thành 2D ngang màn: triệu lính, dùng kỹ năng và dẫn anh hùng phá căn cứ địch. Chương 1 là Thánh Gióng. Chạy trên trình duyệt máy tính (bàn phím) và điện thoại nằm ngang (cảm ứng). Phaser 4 + TypeScript + Vite; luật chơi nằm ở `src/core/` và không phụ thuộc Phaser.

## Features

- Chapter 7 (Phùng Hưng): ten stages against the Tang protectorate on the village, plain, mountain, river and citadel, two new heroes (Phùng Hưng is gifted, Khúc Thừa Dụ is sold), four ★ units and two ★ skills, with a new rout skill effect (foes hit by Đánh hổ vật trâu turn and flee home), enemy power past the level cap (the Enemy step shows "uy lực +N%") and a short map title so seven chapter tabs fit small screens.
- Chapter 4 (Ngô Quyền) and chapter 5 (Quang Trung): twenty more stages against the Southern Han, Yuan, Ming and Qing armies, four new heroes (Ngô Quyền and Quang Trung are gifted, Trần Hưng Đạo and Lê Lợi are sold), eight ★ units and four ★ skills, with four new skill effects (slow, a temporary max-hp inspire, rush summon cooldowns, troops summoned ahead of the hero), a river backdrop from AI art, and a compact drop-icon row in stage prep that folds long drop lists into a "+N" cell.
- Chapter 3 (Lý Bí): ten stages on the citadel, plain, village and mountain against the Liang and Tang armies, two new heroes (Lý Bí, Mai Thúc Loan), four ★ units and two ★ skills (one heals the base, one summons temporary troops). Hero and unit level cap is now 30 (rose tier 16–29, gold at 30), and every stage can drop gear at random: the drop chance rises by difficulty (10/20/30%), while the enhancement range and the weighting toward new gear rise by chapter (ADR-0016).
- Nhân vật ghép từ bộ phận có chuyển động riêng (đứng, đi, đánh); thiếu bảng bộ phận thì dùng hình toàn thân. Hai Bà Trưng, Bà Triệu cưỡi voi và kỵ binh Hán cưỡi ngựa: thú bước chéo chân, người ngồi nhún theo bước và vung kiếm hoặc đâm giáo, cờ bay (giảm chuyển động thì cờ, vòi voi, đuôi chỉ động nhẹ).
- Hiệu ứng kỹ năng, đạn bay và tia lửa va chạm trong trận; giảm hạt 30% và không rung màn khi bật giảm chuyển động.
- Lò rèn trong Hub: chọn món cần rèn và tối đa 5 nguyên liệu, xem tỷ lệ thành công và phí, rèn bằng búa trên đe với hiệu ứng thành công/thất bại.
- Buff địa hình hiện rõ ở màn chuẩn bị, trên bản đồ, thanh trên của trận và Doanh trại: anh hùng và lính ★ hợp địa hình nào, mạnh thêm bao nhiêu.
- Lính nhanh hơn ×1,6 và anh hùng ×2, cân bằng lại cả chương 1.
- Tab Cài đặt trong Hub: giảm chuyển động (theo máy / bật / tắt, lưu trong save), danh sách phím, và xóa dữ liệu có bước xác nhận ngay trong game.
- Màn trùm cho biết trùm có thể rơi gì; thắng thì bảng kết quả hiện món rơi, cấp cường hóa và dấu "Mới!" nếu chưa có.
- Địa hình Sông: lính đứng trên bè tre nổi trên nước; màn 1-6 đánh ở Sông.
- Nền có hoạt ảnh theo từng địa hình, ở cả màn tiêu đề và Hub (mây trôi, cò bay, cây cỏ đung đưa); đứng yên khi bật giảm chuyển động.
- Thẻ hồi nhanh năng lượng lính, năng lượng kỹ năng và rút ngắn thời gian chờ triệu lính, kỹ năng (một thẻ mỗi thanh); các thẻ này và thẻ vàng lên tới cấp 20 (lợi ích giảm sau cấp 10), và mọi thẻ hiện giá trị hiện tại → sau khi chọn.
- Rê chuột (máy tính) hoặc giữ ~0,4 giây (điện thoại) lên kỹ năng, vật phẩm ở Hub và nút kỹ năng trong trận để xem bảng thông tin: tên, +N, loại, hiệu ứng ở cấp hiện tại và cấp sau, năng lượng và hồi chiêu.
- Ô đồ và ô nhân vật đổi màu theo bậc: đồ +3/+6/+9 xanh lá, xanh dương, hồng sen viền vàng; nhân vật cấp 6/11/16/20 xanh lá, xanh dương, hồng sen, vàng. Doanh trại lọc Tất cả / Anh hùng / Lính.
- Danh sách dài trong Hub (kho Lò rèn, Doanh trại, Cửa hàng, đồ ở màn Chuẩn bị) cuộn dọc bằng bánh xe chuột hoặc vuốt (có trượt quán tính, tắt khi giảm chuyển động) thay cho lật trang; vị trí cuộn giữ nguyên sau khi mua, rèn, nâng cấp.
- Giao diện vẽ theo bộ ảnh Đông Hồ: khung bảng son viền vàng, nút có trạng thái nhấn, tab, ô đồ (ô đang chọn có viền hoa văn vàng, vẫn giữ màu bậc), dải tiêu đề, huy hiệu +N, thanh máu/năng lượng có khung; Hub đặt trên ảnh sân đình. Thiếu ảnh thì giao diện vẽ bằng code như cũ.
- Chương 2 · Hai Bà Trưng: 10 màn đánh quân Hán (trùm Thái thú), mở khi thắng màn 1-10; Hai Bà Trưng được tặng khi mở chương, Bà Triệu mua ở Cửa hàng, mỗi người 2 lính ★ và một kỹ năng ★ mới; bản đồ có tab chương.
- Chương 6 · Lý Thường Kiệt: 10 màn đánh quân Tống (trùm Chủ tướng Tống) trên thành lũy, sông, núi và đồng bằng, mở khi thắng màn 5-10; Lý Thường Kiệt được tặng khi mở chương, Lê Hoàn mua ở Cửa hàng, mỗi người 2 lính ★ và một kỹ năng ★ (Nam quốc sơn hà làm yếu quân địch, Phục kích Chi Lăng gây choáng); bản đồ ghi số chương để vừa sáu tab.
- Lính đánh đúng tầm của mình: cận chiến 30, giáo 70, cung 220; thầy lang và trống đồng đứng sau tiền tuyến (hồi máu người yếu nhất, hào quang tăng công và giảm sát thương theo cấp), khiên mây không đánh mà giơ khiên khi địch tới.
- Mỗi lính có kỹ năng mở ở cấp 8 và mạnh hơn ở cấp 15 (Khiên chông, Đâm xuyên, Tên chùm, Thuốc quý, Húc văng…), có hiệu ứng riêng trong trận; Doanh trại và bảng thông tin hiện kỹ năng, cấp mở và số hiện tại.
- Quái có cấp theo màn (Dễ −2, Khó +2), từ cấp 8 có kỹ năng; màn chuẩn bị có bước "Quân địch" xem từng loại quân, cấp, tầm và kỹ năng trước khi vào trận.

## Chạy thử

Cần Node.js và pnpm 10.

```bash
pnpm install
pnpm dev
```

Mở URL Vite in ra (mặc định `http://localhost:5173`). Trên màn tiêu đề bấm "Vào game" (hoặc Enter), chọn màn 1-1 trên bản đồ, chỉnh đội hình rồi bấm "Vào trận". Màn kế tiếp chỉ mở sau khi thắng màn trước.

### Chơi trên điện thoại cùng mạng Wi-Fi

Máy tính và điện thoại phải cùng mạng Wi-Fi.

```bash
pnpm dev --host
```

Vite in thêm dòng `Network: http://<địa-chỉ-LAN>:5173/`. Mở đúng địa chỉ đó trên điện thoại (nếu Windows hỏi về tường lửa, cho phép mạng riêng tư) và xoay ngang máy.

Bản giống thật (đã gộp và nén, nhẹ hơn bản dev):

```bash
pnpm build && pnpm preview --host
```

Mở địa chỉ `Network:` mà `preview` in ra (mặc định cổng `4173`). Cờ `--host` chỉ dùng khi cần; cấu hình mặc định vẫn chỉ nghe trên `localhost`.

### Điều khiển

| Việc | Bàn phím | Cảm ứng |
| --- | --- | --- |
| Triệu lính | `1` … `9`, `0` (ô lính thứ 1 … 10) | chạm ô lính |
| Kỹ năng chung | `J` `K` `L` | chạm ô kỹ năng |
| Kỹ năng riêng của anh hùng | `Space` | chạm nút ★ |
| Di chuyển anh hùng | `A` / `D` hoặc `←` / `→` (thả phím là dừng) | giữ nút ◀ / ▶ |
| Tạm dừng | `Esc` hoặc `P` | nút tạm dừng ở thanh trên |
| Chọn thẻ giữa trận | `1` `2` `3` | chạm thẻ |

Giữ ◀ bằng một ngón trong khi chạm ô lính bằng ngón khác đều có hiệu lực. Điện thoại dọc sẽ hiện lớp phủ "Xoay ngang để chơi". Tiến trình lưu trong localStorage của trình duyệt.

Trong bản dev, màn tiêu đề có nút "Hồ sơ thử nghiệm" mở mọi màn và không ghi đè bản lưu.

## Nhập hình mới

Hình nhân vật là SVG đi qua một manifest; thiếu file thì game dùng hình vẽ bằng code. Để nhập hình mới:

```bash
pnpm art:import
```

Xem trước bằng `pnpm art:preview`. Chi tiết quy ước hình: `docs/art/` và ADR-0002.

### Bảng bộ phận (nhân vật chuyển động)

Một nhân vật có thể thêm một bảng bộ phận do AI vẽ: `assets/incoming/parts/<id>_parts.png`, nền trắng, lưới 4 cột × 3 hàng ô vuông bằng nhau (Gemini trả 1152×864, mỗi ô 288×288). `pnpm art:import` cắt bảng, đóng gói thành atlas và sinh `rig.json` trong `public/art/parts/<id>/` (không sửa tay thư mục này). Mẫu bộ khung theo id, khai báo ở `src/art/rig/templates.ts`:

| Mẫu | Dùng cho | Hàng 1 | Hàng 2 | Hàng 3 |
| --- | --- | --- | --- | --- |
| `humanoid` | mọi id còn lại | head · torso · accessory · weapon | upperArmFront · forearmFront · upperArmBack · forearmBack | thighFront · shinFront · thighBack · shinBack |
| `quadruped` | `ngua_sat`, `voi_chin_nga`, `voi_me_linh`, `an_thuchien` | body · head · tail · accessory | frontUpperNear · frontLowerNear · frontUpperFar · frontLowerFar | backUpperNear · backLowerNear · backUpperFar · backLowerFar |
| `chariot` | `an_chienxa` | horseBody · horseHead · chariotBody · wheel | driverTorso · driverHead · driverArm · weapon | horseLegFrontNear · horseLegFrontFar · horseLegBackNear · horseLegBackFar |
| `rider` | `haibatrung`, `batrieu`, `han_ky` | body · head · tail · rider | upperArm · forearm · weapon · accessory | legFrontNear · legFrontFar · legBackNear · legBackFar |

Tay chân vẽ thẳng đứng, đầu khớp ở trên; ô `accessory` có thể để trống. Mẫu `rider`: `body` là thân thú không đầu không chân, `rider` là người ngồi vẽ liền một khối (Hai Bà vẽ chung) **không có tay cầm vũ khí**; tay đó là `upperArm` + `forearm`, vũ khí vẽ riêng, `accessory` là cờ (cầm ở chân cán). Chân thú mỗi chân một mảnh, khớp hông ở trên. Chỗ người ngồi trên lưng thú, vai tay vũ khí và tay cầm cờ khai ở `src/scenes/battle/rig/config.ts` (`seat`, `shoulder`, `hold`, tỷ lệ 0..1 trên ảnh đã quay mặt sang phải), không nằm trong `<id>_rig.json` (ADR-0013). Bảng sai nhẹ chỉnh bằng file tùy chọn `assets/incoming/parts/<id>_rig.json`, mọi khóa đều không bắt buộc:

```json
{
  "anchors": { "head": [0.5, 0.9] },
  "keepWhite": ["torso"],
  "cells": { "weapon": [3, 0] },
  "rotate": { "forearmFront": -90 },
  "scale": { "weapon": 1.2 }
}
```

- `anchors`: điểm khớp của bộ phận, tỷ lệ 0..1 trên ảnh bộ phận.
- `keepWhite`: bộ phận có vùng trắng kín là vải thật, đừng xóa như nền.
- `cells`: bộ phận nằm ở ô khác chỗ mặc định, `[cột, hàng]` tính từ 0.
- `rotate`: độ (−180…180) bộ phận bị vẽ xoay so với hợp đồng, rig xoay lại.
- `scale`: hệ số kích thước (0,3…3) để khớp với hình toàn thân.

Tên bộ phận lạ hoặc hai bộ phận dồn vào một ô sẽ bị báo lỗi lúc nhập. Xem nhanh rig đang chạy ở chế độ dev: `/?riglab` (thêm `&ids=a,b&clip=walk&t=0.25&zoom=2` để xem gần một vài id, đứng yên ở một khung).

Id phải được khai mẫu ở `templates.ts` (danh sách thú/xe/người cưỡi, hoặc danh sách `HUMANOID`) trước khi nhập: id chưa khai thì `pnpm art:import` từ chối bảng và báo lỗi, không tự cắt như `humanoid` (bảng voi `voi_me_linh` từng bị cắt hỏng vì thế). Màu thú trên bảng lệch với hình toàn thân thì nhuộm bằng `mountTint` trong `config.ts` (voi hai bà đang nhuộm ấm).

### Bộ ảnh giao diện

`assets/incoming/ui/ui_kit.png` (lưới 4×3 trên nền trắng, theo hàng: nút thường · nút nhấn · nút tắt · nút tròn / tab chọn · tab không chọn · ô đồ · ô đang chọn / dải tiêu đề · huy hiệu · khung thanh · ruột thanh), `panel_frame.png` (khung bảng vuông) và `hub_bg.png` (nền Hub 16:9). `pnpm art:import` cắt, đo inset 9-slice và đóng gói vào `public/art/ui/` (`ui.png` + `ui.json`, nền Hub thành `hub_bg.jpg`). Thêm `?ui=code` vào URL để xem giao diện vẽ bằng code.

## Kiểm thử

```bash
pnpm test        # Vitest: luật chơi, nội dung, UI model (+ khói cân bằng 40 seed)
pnpm test:balance # cổng cân bằng 100 seed: bắt buộc khi sửa src/content, src/core/balance.ts, src/sim
pnpm typecheck   # tsc --noEmit
pnpm e2e         # Playwright smoke test
```

`pnpm e2e` tự khởi động `pnpm dev` ở cổng 5410. Lần đầu cần tải trình duyệt: `pnpm exec playwright install chromium`. Smoke test chạy hai project: máy tính (Chrome 1280×720: tiêu đề → Hub → trận → tạm dừng → thắng → mở màn 2 → tải lại, cùng Cửa hàng và Doanh trại; thêm Lò rèn với lần rèn thành công và thất bại ép bằng hook DEV, và dòng buff địa hình ở màn chuẩn bị) và Pixel 7 nằm ngang (chạm ô lính).

`pnpm sim` chạy mô phỏng cân bằng (kết quả ở `docs/specs/chapter-1/balance-sim.md`).

## Tài liệu

Bản đồ tài liệu ở `docs/README.md`; kiến trúc ở `docs/03-design/architecture.md`; việc đang làm ở `docs/04-state/backlog.md`.
