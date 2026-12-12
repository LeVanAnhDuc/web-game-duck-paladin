# Đang làm · Việc tiếp theo · Nợ

> **Trả lời:** Đang làm gì, tiếp theo làm gì, và đang nợ những gì?
> **Trạng thái:** 🟡 một phần
> **Cập nhật:** 2026-12-13 · đợt vai trò lính, kỹ năng cấp, cấp quái; đổi giao diện theo bộ ảnh (ui-restyle)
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

**Kế hoạch 1/4 (lõi luật chơi, `docs/specs/chapter-1/plan.md`) đã xong** trên nhánh `feat/chapter-1-core`, worktree `.worktrees/chapter-1-design`: lõi trận đánh, profile, lò rèn, lưu trữ, nội dung chương 1 và mô phỏng cân bằng (`pnpm sim`, kết quả ở `docs/specs/chapter-1/balance-sim.md`). Cân bằng đã chỉnh lại sau buổi duyệt của product owner: profile kỳ vọng tiêu vàng thật với `REPLAY_FACTOR = 2`, vàng cả chương 4 125 ở Thường, mọi màn Dễ 85–97% · Thường 60–80% · Khó 25–50%.

Rà cuối nhánh đã sửa xong; luật chốt ghi ở ADR-0004. Kế hoạch 2 cần gọi đúng API lõi: bốc thẻ bằng `rollCardOffer(rng, c, cardOwnership(p, c))`, offer rỗng thì trả `CARD_FALLBACK_GOLD × stage.index` vàng; thẻ chọn giữa trận đưa `cardLevelDelta` vào `applyCardMidBattle`; `parseSave` trả `corrupt`/`tooNew` thì sao lưu chuỗi gốc trước khi ghi (với `tooNew` thì không ghi đè).

**Kế hoạch 2/4 (trận đánh chơi được trên Phaser) đã xong:** màn tiêu đề → Hub (bản đồ mở màn lần lượt, chuẩn bị trận, Cửa hàng, Doanh trại) → trận đánh + HUD (cảm ứng và bàn phím) → chọn thẻ giữa trận → bảng kết quả → về Hub. Có smoke e2e Playwright (`pnpm e2e`, cổng 5410: máy tính 1280×720 + Pixel 7 nằm ngang) và hướng dẫn chạy trong `README.md`.

**Đợt hoàn thiện chương 1 (`docs/specs/chapter-1-polish/plan.md`) đã xong** trên nhánh `feat/chapter-1-polish`: rig chạy từ bảng bộ phận (ADR-0006), hiệu ứng kỹ năng và đạn, lính ×1,6 và anh hùng ×2 tốc độ kèm cân bằng lại (`balance-sim.md` "Lần 3"), hiện buff địa hình, và lò rèn (FR-21) có e2e. Chưa có việc dang dở của đợt này.

**Đợt 4 (`docs/specs/settings-drops-river/`) đã xong** trên nhánh `feat/settings-drops-river`: tab Cài đặt (FR-25, save lên v2), hiện đồ rơi của trùm (FR-22), địa hình Sông ở màn 1-6 (FR-26). Chưa push, chờ gộp cùng nhánh thẻ hồi năng lượng/hồi chiêu đang làm song song.
**Đợt thẻ năng lượng và hồi chiêu (`docs/specs/cards-wave/`) đã xong** trên nhánh `feat/cards-energy-cooldown`, worktree `.worktrees/cards-wave`, chưa push, dựng trên `origin/main` sau đợt 5: FR-27…29, ADR-0008, save v3, bot mô phỏng chọn thẻ theo giá trị và cân bằng lại (`balance-sim.md` "Lần 4"). Chờ owner duyệt và mở PR.

**Đợt 3a (`docs/specs/animated-backgrounds/`) đã xong** trên nhánh `feat/animated-backgrounds`: nền có hoạt ảnh theo địa hình, trời động ở tiêu đề và Hub (FR-30). Chưa push; chạy song song với nhánh thẻ, không chạm file thẻ.

**Chương 2 (`docs/specs/chapter-2/`) đã xong** trên nhánh `feat/chapter-2`, dựng lại trên `origin/main` sau đợt thẻ: nhiều chương, quà chương, ×1,25 mỗi chương (ADR-0009), nội dung Hai Bà Trưng / Bà Triệu / quân Hán, cân bằng chương 2 (`balance-sim.md` §Chương 2). Chưa push.

**Vai trò lính, kỹ năng theo cấp, cấp quái (`docs/specs/unit-roles/`) đã xong** trên nhánh `feat/unit-roles-levels`, worktree `.worktrees/unit-roles`, chưa push: FR-44…FR-48, ADR-0012 (thay phần hệ số của ADR-0009), cân bằng lại cả hai chương trên seed 1…200 (`balance-sim.md` lần 5). Chờ owner chơi thử.

**Mẫu rig `rider` đã xong** trên nhánh `feat/rider-rig` (worktree `.worktrees/rider-rig`), chưa push: `haibatrung`, `batrieu`, `han_ky` có rig người cưỡi (ADR-0013); `voi_me_linh` hết bị cắt hỏng (thiếu trong danh sách mẫu nên bị cắt như humanoid) và đã nhập lại. Đã rebase lên `main` sau PR #10.

**Đổi giao diện theo bộ ảnh (`docs/specs/ui-restyle/`) đã xong** trên nhánh `feat/ui-restyle-art`, worktree `.worktrees/ui-restyle`: FR-55, ADR-0014. Chưa push; đã rebase lên `main` sau PR #10 và #11: bước "Quân địch" và dòng kỹ năng ở Doanh trại dùng widget chung nên đã có ảnh, đã xem bằng ảnh chụp máy tính + điện thoại.

**Tiếp theo:** chơi thử và ghi phản hồi (cân bằng thật so với `balance-sim.md`, cảm giác điều khiển trên điện thoại), rồi phần còn lại của kế hoạch 3/4.

## Việc tiếp theo

| Việc | Liên quan | Ưu tiên | Vì sao ưu tiên đó |
| --- | --- | --- | --- |
| Chơi thử kế hoạch 2 và ghi phản hồi | FR-01…FR-17 | cao | trận đánh đã chơi được; cần số liệu thật trước khi chỉnh cân bằng |
| Kế hoạch 3/4: phần còn lại | — | trung bình | sau buổi chơi thử |
| Vẽ bảng bộ phận bằng AI cho các id chương 2+ (brief ở `docs/art/agent-brief.md` batch 4) rồi `pnpm art:import` | FR-15 · ADR-0002 · ADR-0006 | trung bình | 20 id chương 1 và 14 id chương 2 đã có bảng và rig (mẫu `rider` cho người cưỡi, ADR-0013); id chương mới chưa có bảng vẫn dùng hình toàn thân + rig-lite |
| Chơi thử Hai Bà Trưng: bot thắng 93/78/57% ở 2-1/2-5/2-10 sau lần 5 (Nữ binh reach 70, công 8,5; sàn 45% trong `test:balance`) | FR-34 | trung bình | 2-1 rất dễ với bà (`docs/specs/chapter-2/design.md` §3) |
| Chơi thử vai trò và kỹ năng cấp: khiên mây không đánh có cần thêm không, hiệu ứng kỹ năng có rối khi đông lính | FR-44 · FR-45 | cao | cân bằng dò theo bot spam lính rẻ, chưa ai chơi bằng tay |
| Owner duyệt Khó chương 2 vượt cấp 20 (2-7…2-10 Khó là cấp 20–23) | FR-48 · ADR-0012 | trung bình | quái không trần cấp, người chơi trần 20 |
| Tùy chỉnh phím | FR-18 | thấp | người dùng hoãn |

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
| `pnpm art:import` trên Windows | Checkout với core.autocrlf đổi SVG/JSON trong `assets/incoming` sang CRLF, nên chạy import sinh lại toàn bộ `public/art` khác dòng | Chỉ là nhiễu khác dòng, ảnh không đổi | Trước lần import tiếp theo: thêm `.gitattributes` (`*.svg`/`*.json` eol=lf) và chuẩn hoá một lần |
| Bộ quái (`src/content/chapter*/stages.ts` `EXTRA`) | Dò bằng công cụ ngoài repo trên seed 1…200; vài ô vẫn sát mép (2-4 Dễ 85, 1-10 Khó 47) | Kết quả nhạy với chuỗi ngẫu nhiên (hai bộ quái cùng tỷ lệ lệch tới 14 điểm Thường) | Khi chơi thử cho số thật, hoặc khi làm chương 3 |
| Kỵ binh giữ tầm 35/40 (`ngua_sat`, `voi_chin_nga`, `voi_me_linh`) | Brief ghi cận chiến 30, kỵ binh để tầm cũ vì thân ngựa/voi dài | Đổi tầm kỵ binh là dò lại cả hai chương | Khi owner muốn kỵ binh đúng 30 |
| `underlay` / `PlateArt` (`src/ui/uiArt.ts`, `plateArt.ts`) | Ảnh khung/ô của một Graphics được đặt chỗ và theo ẩn/alpha bằng một lượt đồng bộ mỗi khung, nên chỉ vào chỗ từ khung kế tiếp; đổi depth riêng Graphics ngoài container thì ảnh không theo | Giữ nguyên chữ ký mọi hàm vẽ tấm, nên panel cũ và panel của nhánh song song tự có ảnh (ADR-0014) | Khi một panel cần tween/đổi depth riêng một tấm: chuyển sang lớp widget đối tượng |
| Nhãn nút dài (`fitLabel`) | Nhãn quá dài làm hoa văn hai đầu thu nhỏ, có khi gần phẳng ("Anh hùng" trên điện thoại), hoặc tấm nút rộng quá hộp vài px | Không đổi bố cục hay vùng chạm đã duyệt; chữ không bao giờ dưới sàn | Khi owner muốn giữ hoa văn: rộng nút phân đoạn ra |
| Hoa văn góc khung bảng (`PANEL_SCALE` 0,32) | Hoa văn có thể nằm dưới chữ sát góc trên-trái (nhãn "Kho đồ" ở Lò rèn) | Đổi lề mọi panel là đụng bố cục đã duyệt; hoa văn nhỏ, chữ vẫn đọc được | Khi owner thấy vướng: tăng lề trong panel hoặc giảm `PANEL_SCALE` |
| Hub tải thêm ~640 KB (`ui.png` 305 KB + `hub_bg.jpg` 335 KB) | Lần vào Hub đầu tiên nặng hơn ~5% phần hình | Ảnh nạp một lần, dùng lại; JPEG 1536 px chất lượng 74 | Khi đo thấy vào Hub chậm trên điện thoại (cùng mục atlas rig ở trên) |
