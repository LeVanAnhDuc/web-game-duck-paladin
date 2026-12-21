# Đang làm · Việc tiếp theo · Nợ

> **Trả lời:** Đang làm gì, tiếp theo làm gì, và đang nợ những gì?
> **Trạng thái:** 🟡 một phần
> **Cập nhật:** 2026-12-21 · thêm nợ Lam Sơn kẹp theo căn cứ và `art:stage` không tên (review cuối); chương 4–5 xây xong, chờ gộp; thêm nợ rig-lite, hình mờ bảng bộ phận, dư địa vật cảnh Làng; nợ hết giờ và dư địa cấp chương 5 (chapters-4-5 Task 9); thêm `river_far` vào nợ nền PNG nặng; 2026-12-18 · trả nợ bot gọi lính ★ (sàn anh hùng), thay bằng nợ lính ★ Lý Bí lệch nhau
> **Cập nhật khi:** bắt đầu/kết thúc một việc · brainstorm ra việc mới · cố ý đi đường tắt

<!-- CÁCH ĐIỀN
Mục "Đang làm" là chỗ một phiên làm việc MỚI đọc đầu tiên. Giữ nó ngắn: đang làm
gì, dừng ở bước nào, cái gì đang chặn. Cập nhật nó TRƯỚC KHI DỪNG phiên, không
phải sau.

Mục "Nợ kỹ thuật" chỉ ghi thứ CỐ Ý làm tạm, và ghi NGAY LÚC ĐÓ. Bug thì không
thuộc đây. Việc chưa làm cũng không — đó là mục 2.

KHÔNG chứa: tính năng ngoài phạm vi (-> 01-product/overview.md §Non-Goals).
-->

## Đang làm

**Chương 4 · Ngô Quyền và chương 5 · Quang Trung (`docs/specs/chapters-4-5/`)** trên nhánh `feat/chapters-4-5`, worktree `.worktrees/chapters-4-5`: đã xây xong nội dung hai chương (20 màn, 4 anh hùng, 8 lính ★, 4 kỹ năng ★), bốn hiệu ứng kỹ năng mới (làm chậm, hịch, thần tốc, phục binh), nền Sông bằng ảnh AI, hàng biểu tượng đồ rơi gọn (FR-65), cân bằng lần 7–8 và e2e. Đang chờ owner xem trên trình duyệt, review và gộp vào `main`. Chưa gộp. Nội dung gốc ở `docs/specs/chapters-2-5/design.md`.

**Đã gộp vào `main`** (PR #1…#13, gồm chương 3 · Lý Bí ở PR #13; không còn nhánh hay worktree dở): lõi luật chơi và trận đánh chương 1 (kế hoạch 1–2), phần ngoài trận và hình/rig/cân bằng (phần lớn kế hoạch 3–4, qua các đợt `chapter-1-polish`, `settings-drops-river`, `cards-wave`, `animated-backgrounds`, `ui-popover-tiers`), chương 2, `unit-roles`, mẫu rig `rider`, `ui-restyle`. Chi tiết từng đợt ở `docs/specs/<đợt>/`.

## Việc tiếp theo

| Việc | Liên quan | Ưu tiên | Vì sao ưu tiên đó |
| --- | --- | --- | --- |
| Vẽ bảng bộ phận bằng AI cho các id chương 2+ (brief ở `docs/art/agent-brief.md` batch 4) rồi `pnpm art:import` | FR-15 · ADR-0002 · ADR-0006 | trung bình | 20 id chương 1 và 14 id chương 2 đã có bảng và rig (mẫu `rider` cho người cưỡi, ADR-0013); id chương mới chưa có bảng vẫn dùng hình toàn thân + rig-lite |
| Chơi thử Hai Bà Trưng: bot thắng 90/87,5/75% ở 2-1/2-5/2-10 sau lần 6 (Nữ binh reach 70, công 8,5; sàn 45% trong `test:balance`) | FR-34 | trung bình | 2-1 rất dễ với bà (`docs/specs/chapter-2/design.md` §3) |
| Chơi thử vai trò và kỹ năng cấp: khiên mây không đánh có cần thêm không, hiệu ứng kỹ năng có rối khi đông lính | FR-44 · FR-45 | cao | cân bằng dò theo bot spam lính rẻ, chưa ai chơi bằng tay |
| Tùy chỉnh phím | FR-18 | thấp | người dùng hoãn |
| Bản đồ màn ở Hub, khung 375 px dọc: nhãn buff và tên nút chồng nhau (thấy ở cả chương 2 và 3; lỗi bố cục gọn có từ trước) | FR-15 | trung bình | chỉ lộ ra trên điện thoại dọc |

## Nợ kỹ thuật — cố ý làm tạm

| Chỗ nào | Đã đánh đổi gì | Vì sao chấp nhận | Khi nào buộc phải trả |
| --- | --- | --- | --- |
| `src/sim/bot.ts` | Cân bằng chương 1 chỉnh theo một bot đơn giản (luôn triệu lính đắt nhất đủ năng lượng, nên thực tế là spam lính rẻ) | Đủ để có bảng tỷ lệ thắng tất định; chưa có màn hình để chơi thử | Khi kế hoạch 2 chơi thử được: so tỷ lệ thắng thật với `balance-sim.md`, chỉnh lại dữ liệu (bộ quái từng màn được dò theo bot này, xem `balance-sim.md` §Điều bảng này chưa nói) |
| Mũi tên (`src/scenes/battle/fx/`) | Mũi tên nhắm vào vị trí x lúc bắn, không bám mục tiêu đang chạy | Đạn bay ngắn, lệch ít; bám mục tiêu cần lưu tham chiếu và xử lý mục tiêu chết giữa chừng | Khi chơi thử thấy mũi tên trượt rõ ràng |
| Hiệu ứng hạ gục | Hiệu ứng mục tiêu chết có thể chạy trước khi mũi tên cuối tới nơi | Tách thời điểm chết khỏi thời điểm đạn tới phải đụng vào lõi luật chơi | Khi nhìn bằng mắt thấy lệch nhịp |
| Rig vũ khí (`src/scenes/battle/rig/`) | Đầu vũ khí bị kéo giãn trên vũ khí dài như kích; dây cung không cong khi giương | Cả hai chỉ là chi tiết thẩm mỹ; sửa thật cần bộ phận riêng cho dây cung và đầu vũ khí | Khi vẽ bảng bộ phận thật cho `an_tinhnhue` và lính cung |
| e2e cho rig | Không có e2e kiểm rig có được vẽ khi vào trận | Không hook debug nào lộ `RigView`, và không được thêm hook cho bản chạy thật | Khi có hook DEV-only hợp lệ cho cảnh trận |
| Lò rèn, giảm chuyển động | Chưa ai nhìn bằng mắt hiệu ứng rèn khi bật `prefers-reduced-motion` (vết nứt đứng yên, không rung, hạt giảm 30%) | Đã có test cho số hạt và độ rung; chỉ thiếu bước kiểm bằng mắt | Trước khi phát hành bản có lò rèn |
| Tải atlas rig ở Hub (`src/scenes/HubScene.ts`, `src/art/loadArt.ts`) | Hub nạp sẵn atlas rig của mọi anh hùng và lính (khoảng 4–5 MB) dù Hub không vẽ rig | Lần vào trận sau đó dùng lại bộ nhớ đệm; tách tùy chọn "không rig" là thay đổi nhỏ nhưng chạm luồng nạp hình | Khi đo thấy lần vào Hub đầu tiên trên điện thoại chậm |
| Cân bằng lần 3 | Một số mức thắng nằm sát mép dải mục tiêu (Dễ 85–97% · Thường 60–80% · Khó 25–50%) | Dữ liệu bot đơn giản vẫn dao động quanh mép; chỉnh thêm là đuổi theo nhiễu | Khi chơi thử cho số thật, chỉnh theo số thật thay vì bot (xem `balance-sim.md` "Lần 3") |
| `settings.volume` (`src/core/settings.ts`) | Save vẫn giữ trường âm lượng dù game chưa có âm thanh và Cài đặt không hiện nó | Khi có âm thanh thì không phải nâng phiên bản save lần nữa | Khi thêm âm thanh: hiện thanh âm lượng, hoặc bỏ trường bằng một migration nếu quyết không làm âm thanh |
| Địa hình Sông (`src/content/chapter1/stages.ts`) | Chỉ một màn (1-6) ở Sông, và chưa anh hùng nào hợp Sông nên Sông chưa có buff | Giữ nguyên cân bằng chương 1 (đổi từ Làng, cũng không ai hợp); anh hùng hợp Sông thuộc chương 2+ | Khi làm chương có anh hùng thủy chiến: gán `affinity: "river"` và thêm màn Sông (chương 2 đã thêm 2 màn Sông, vẫn chưa ai hợp) |
| Bè tre (`src/art/terrain.ts`) | Trên màn hình chỉ thấy khoảng 36 px trên cùng của dải đất (phần dưới bị thanh điều khiển che), nên bè tre mỏng, nước dưới bè ít thấy | Đổi chiều cao dải đất là đụng bố cục trận của mọi địa hình | Khi có ảnh nền AI cho sông hoặc khi chỉnh lại bố cục HUD |
| Vị trí khói bếp và mặt trời trên ảnh nền AI (`src/scenes/ambient/spec.ts` `smoke.art`, `artSun`) | Tọa độ mái nhà ở Làng và mặt trời ở Đồng bằng được đo bằng mắt trên ảnh chụp màn hình, ghi cứng theo pixel của ảnh 1536 × 768 | Ảnh nền không có siêu dữ liệu về vị trí; đo tay đủ cho 2 ảnh hiện có | Khi vẽ lại hoặc thêm ảnh nền AI: đo lại, hoặc thêm điểm neo vào manifest lúc `pnpm art:import` |
| Save v3 (`src/core/save.ts`) | Thẻ năng lượng lính cấp 5 cũ gộp vào `card_unit_regen` cấp 10 mất thưởng `killEnergy` (nay ở cấp 20) | Game chưa phát hành; review chấp nhận (cards-wave design.md §5 ruling b) | Không cần trả trừ khi có save người chơi thật trước bản phát hành |
| Mặt trống của `han_quansai` (`src/art/stripPaperPng.ts`) | Mặt trống vẽ đúng màu giấy nên bị xóa như khe hở, nhìn thành vành trống rỗng | Mọi khe giấy kín khác (giữa cán kích và tay) cần xóa; phân biệt mặt trống với khe hở cần mặt nạ tay | Khi vẽ lại hình quan sai (mặt trống khác màu giấy) hoặc thêm danh sách id giữ vùng giấy kín khi nhập |
| Bộ quái (`src/content/chapter*/stages.ts` `EXTRA`) | Dò bằng công cụ ngoài repo trên seed 1…200; vài ô vẫn sát mép (2-4 Dễ 85, 1-10 Khó 47) | Kết quả nhạy với chuỗi ngẫu nhiên (hai bộ quái cùng tỷ lệ lệch tới 14 điểm Thường); chương 3 dò lại cả chương 1–3 trên hồ sơ cấp 30 (`balance-sim.md` lần 6), vẫn bằng công cụ ngoài repo | Khi chơi thử cho số thật, hoặc khi làm chương 4 |
| Kỵ binh giữ tầm 35/40 (`ngua_sat`, `voi_chin_nga`, `voi_me_linh`) | Brief ghi cận chiến 30, kỵ binh để tầm cũ vì thân ngựa/voi dài | Đổi tầm kỵ binh là dò lại cả hai chương | Khi owner muốn kỵ binh đúng 30 |
| `underlay` / `PlateArt` (`src/ui/uiArt.ts`, `plateArt.ts`) | Ảnh khung/ô của một Graphics được đặt chỗ và theo ẩn/alpha bằng một lượt đồng bộ mỗi khung, nên chỉ vào chỗ từ khung kế tiếp; đổi depth riêng Graphics ngoài container thì ảnh không theo | Giữ nguyên chữ ký mọi hàm vẽ tấm, nên panel cũ và panel của nhánh song song tự có ảnh (ADR-0014) | Khi một panel cần tween/đổi depth riêng một tấm: chuyển sang lớp widget đối tượng |
| Nhãn nút dài (`fitLabel`) | Nhãn quá dài làm hoa văn hai đầu thu nhỏ, có khi gần phẳng ("Anh hùng" trên điện thoại), hoặc tấm nút rộng quá hộp vài px | Không đổi bố cục hay vùng chạm đã duyệt; chữ không bao giờ dưới sàn | Khi owner muốn giữ hoa văn: rộng nút phân đoạn ra |
| Hoa văn góc khung bảng (`PANEL_SCALE` 0,32) | Hoa văn có thể nằm dưới chữ sát góc trên-trái (nhãn "Kho đồ" ở Lò rèn) | Đổi lề mọi panel là đụng bố cục đã duyệt; hoa văn nhỏ, chữ vẫn đọc được | Khi owner thấy vướng: tăng lề trong panel hoặc giảm `PANEL_SCALE` |
| Lính ★ Lý Bí lệch nhau (`quan_van_xuan`, `no_thanh`, `src/content/chapter3/units.ts`) và Vạn Xuân 400 | Sàn Lý Bí để dành cho quân Vạn Xuân (công 0, thắng hòa giá 45), 3-10 còn đúng 45%; để dành cho nỏ thành thì 100% kể cả Vạn Xuân giữ chỗ cũ. Vạn Xuân (400 / bán kính 120 / 9 s) chưa hạ được | Cân lính ★ là việc cân chương 3, ngoài việc trả nợ bot (chapters-4-5 §2.3) | Khi owner chơi thử Lý Bí: cân hai lính ★ (giá, công quân Vạn Xuân), rồi hạ Vạn Xuân (`balance-sim.md` lần 7) |
| Nền `citadel_far.png` (~1,9 MB), `river_far.png` (~1,8 MB) | Nền các địa hình khác là SVG nhẹ, riêng nền Thành lũy (PNG 1536 × 768) và Sông (PNG 1344 × 756) là ảnh AI | Không có bản vector; tải chậm hơn chút ở màn Thành lũy và Sông | Khi đo thấy chậm trên điện thoại: nén (palette/WebP) hoặc vẽ lại bằng SVG |
| Hub tải thêm ~640 KB (`ui.png` 305 KB + `hub_bg.jpg` 335 KB) | Lần vào Hub đầu tiên nặng hơn ~5% phần hình | Ảnh nạp một lần, dùng lại; JPEG 1536 px chất lượng 74 | Khi đo thấy vào Hub chậm trên điện thoại (cùng mục atlas rig ở trên) |
| Hết giờ chương 5 (`src/content/chapter5/stages.ts`) | Hết giờ (pháo tầm 280 + khiên mây phản đòn giữ lính cận chiến của bot tới 600 s) chỉ dọn bằng cách chọn bộ quái cho 0 hết giờ ở seed 1…200 (tối đa một khiên mây mỗi bộ gốc, pháo qua `EXTRA` ở 5-5…5-7, 5-9 cấp 29), không bằng cơ chế; pháo tốc 36, tầm 260, phản đòn [0,1; 0,2] đều không tự xóa được | Cổng cân bằng chạy đúng seed 1…200 và đỏ khi có một trận hết giờ, nên lỗi không lọt; chỉnh cơ chế (bot hay luật vòng cuối) là đổi lõi/bot | Khi đổi bộ quái, pháo hay phản đòn chương 5 (xem `balance-sim.md` lần 8) |
| Dư địa cấp chương 5 | Profile kỳ vọng chạm trần 30 từ 5-6 và cấp Thường chạm 30 ở 5-10; chương 5 đã dùng hết cấp để cân | Trong ADR-0015, Thường ≤ 30; chương 5 vào dải bằng bộ quái | Đợt cân độ khó kế tiếp hoặc chương mới: cân bằng bộ quái, hoặc owner nâng trần theo ADR-0015 |
| Anh hùng và lính chương 4–5 chạy rig-lite (`src/art/rig/`) | Không có mục `RIG_MANIFEST` hay `templates.ts` cho id chương 4–5; các bảng bộ phận đã có ở `assets/staging/chapters-4-5/parts/` nhưng chưa dùng | Nhập bảng bộ phận cần rig mẫu và chỉnh tay từng id, ngoài phạm vi đợt này; hình toàn thân + rig-lite vẫn chơi được | Khi làm đợt rig cho chương 4–5 (cùng việc "vẽ bảng bộ phận" ở bảng việc tiếp theo) |
| Hình mờ Gemini trên bảng bộ phận chương 4–5 (`assets/staging/chapters-4-5/parts/`) | Các bảng bộ phận còn dấu sao Gemini; phần xóa của `art:stage` (`WATERMARKS` trong `src/art/watermarks.ts`) chỉ phủ các PNG đã nhập | Bảng chưa nhập vào game nên dấu chưa hiện ra; xóa sớm là làm hai lần | Trước `pnpm art:import` các bảng này: thêm vùng xóa vào `WATERMARKS` |
| Vật cảnh địa hình Làng chương 5 (`src/scenes/ambient/spec.ts` `AMBIENT_CAP`) | Màn Làng chương 5 dùng 60 trên trần 64 (đo trên ảnh nền 1126 px), còn dư 4 vật cảnh | Trần 64 là giới hạn hiệu năng; test ngân sách vật cảnh vẫn xanh | Khi thêm vật cảnh vào Làng hoặc có màn Làng dài hơn: nén bớt khói/lá hoặc nâng trần có đo |
| Lam Sơn tụ nghĩa kẹp theo căn cứ địch (`src/core/battle/skills.ts` summon `offset`) | Lính phục binh bị kẹp trong [căn cứ ta, căn cứ địch], không kẹp theo rào chắn (căn cứ địch − 60): khi anh hùng Lê Lợi đứng trong khoảng ~220 px của rào, cả 3 lính có thể hiện ra quá rào, ngay cổng; sàn cân bằng của bot không đo được điều này | Giữ "kẹp như cũ" của thiết kế; chương 3 đã có thể lệch tới +60 px | Khi có báo cáo chơi tay cho thấy Lê Lợi làm các màn có rào chắn quá dễ: kẹp lính gọi tạm theo `barrierX` khi rào còn |
| `pnpm art:stage` không tên (`scripts/stage-art.ts`) | Chạy không tên cũng chép 12 bảng bộ phận vào `assets/incoming/parts/` khi dấu sao Gemini còn nguyên, và ghi đè im lặng file đã có trong `assets/incoming` | Chỉ có bảng bộ phận chưa nhập vào game; xóa/hỏi trước ghi đè là đổi công cụ ngoài đợt này | Trước khi chạy `pnpm art:import` cho bảng bộ phận: thêm `WATERMARKS` cho `parts/`, hoặc bỏ `parts/` khỏi chế độ không tên và cảnh báo khi ghi đè |
