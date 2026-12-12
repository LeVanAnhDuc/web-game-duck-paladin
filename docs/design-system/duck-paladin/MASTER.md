# Design System Master — Duck Paladin

> **LOGIC:** Khi làm một màn hình cụ thể, xem `design-system/duck-paladin/pages/<tên>.md` trước.
> Nếu file đó tồn tại thì luật của nó **thắng** file này. Nếu không, theo đúng file này.
> **Không chạy lại `design-bootstrap`.** Muốn đổi token thì sửa tay file này + viết ADR mới.

**Dự án:** Duck Paladin — game thủ thành làn ngang, anh hùng Việt Nam
**Chốt:** 2026-12-12 · ADR-0005
**Phong cách đã duyệt:** tranh **Đông Hồ** (viền mực, màu dân gian, nền giấy dó) **+ đổ bóng mềm** (gradient, bóng chân, điểm sáng mắt) — mockup `visual-style-v3` và HUD `hud-v4` (không lưu trong repo).

---

## 1. Ràng buộc từ `ui-ux-pro-max` (không được ghi đè)

- Chữ thường tương phản ≥ **4.5:1**, chữ lớn/biểu tượng ≥ **3:1** với nền ngay sau nó (NFR-A11Y-01).
- Vùng bấm trên cảm ứng ≥ **44 × 44 px CSS** (NFR-A11Y-03). Mockup v4 có nút 38–40 px → **phải nâng lên 44**.
- Mọi hành động có phím trên máy tính; focus bàn phím luôn thấy được (viền vàng 3 px, mục 6).
- Tôn trọng `prefers-reduced-motion` (mục 7).
- **Không dùng emoji làm biểu tượng** — mọi icon là SVG cùng nét mực (mockup dùng emoji chỉ để phác).
- Một phong cách thống nhất cho mọi màn hình; không trộn kiểu vẽ.

## 2. Bảng màu

Tên màu theo bảng màu dân gian. Mọi giá trị nằm trong `src/art/tokens.ts` (kế hoạch 2), không viết hex rải rác.

| Vai trò | Token | Hex | Ghi chú |
| --- | --- | --- | --- |
| Nền giấy dó | `paper` | `#F1DDB4` | nền màn hình, khung chữ |
| Chấm giấy | `paper-dot` | `#D9BF8C` | họa tiết chấm 6 px |
| Mực | `ink` | `#1D1A17` | viền mọi hình, chữ chính |
| Đỏ son | `son` | `#C8322B` | phe ta, nút chính, cảnh báo |
| Đỏ son sáng / tối | `son-hi` / `son-lo` | `#E2493F` / `#9C231C` | gradient |
| Vàng nghệ | `nghe` | `#E3AE2B` | vàng, ★, năng lượng lính |
| Vàng sáng / tối | `nghe-hi` / `nghe-lo` | `#F6C94A` / `#C28A14` | gradient, viền focus |
| Chàm | `cham` | `#2D3E6E` | giáp, lính ta |
| Chàm sáng / tối | `cham-hi` / `cham-lo` | `#4A63A3` / `#1F2D55` | gradient, năng lượng kỹ năng |
| Lục | `luc` | `#3F7D4A` | cỏ, đất |
| Lục sáng / tối | `luc-hi` / `luc-lo` | `#4F9A5A` / `#2F6B3C` | mặt đất chỗ đứng |
| Tím địch | `dich` | `#6A3F86` | **chỉ phe địch** |
| Tím sáng / tối | `dich-hi` / `dich-lo` | `#8A5BB0` / `#4B2A68` | gradient |
| Gỗ sơn | `go` / `go-lo` | `#7A3A22` / `#4A2014` | thanh điều khiển, khung bảng |
| Viền thếp vàng | `thep` | `#C9962E` | viền gỗ, họa tiết |
| Da | `da` / `da-lo` | `#FDE2C2` / `#E9B384` | mặt, tay |
| Năng lượng kỹ năng | `mana` | `#4A63A3 → #7FA0E6` | thanh kỹ năng |

**Luật màu**
- Phe ta = chàm + đỏ son. Phe địch = **tím** (không dùng tím cho bất cứ thứ gì của phe ta). Phân biệt hai phe phải nhìn ra trong 0,5 giây.
- Vàng nghệ dành cho giá trị/tiền tệ/★ và focus — không dùng làm nền lớn.
- Cặp chữ đã kiểm: `ink` trên `paper` ≈ 13:1 · `paper` trên `go-lo` ≈ 10,4:1 · `nghe-hi` trên `ink` ≈ 11:1 · trắng trên `son` ≈ 5,3:1 (đo bằng công thức WCAG 2.x). **Không** đặt chữ `son` trên `go` (≈ 1,6:1).

## 2b. Màu bậc (ADR-0010)

Ô đồ (theo +N) và ô anh hùng/lính (theo cấp) đổi **nền nhạt + một viền trong 2 px** theo bậc; viền
mực 3 px ngoài cùng giữ nguyên. Hàm `gearTier` / `unitTier` và bảng `TIER_STYLE` ở `src/ui/tiers.ts`.

| Bậc | Đồ | Nhân vật | Nền (token) | Viền trong | Vầng ngoài |
| --- | --- | --- | --- | --- | --- |
| thường | +0–2 | cấp 1–5 | `da` `#FDE2C2` | (không, chỉ viền mực) | — |
| xanh lá | +3–5 | cấp 6–10 | `tierGreen` `#DDEBC6` | `luc-lo` `#2F6B3C` | — |
| xanh dương | +6–8 | cấp 11–15 | `tierBlue` `#D6E0F3` | `cham-hi` `#4A63A3` | — |
| hồng sen | +9 trở lên | cấp 16–19 | `tierRose` `#EFC6D6` | `tierRoseEdge` `#B3476F` | đồ: `nghe` 4 px; nhân vật: không |
| vàng | — | cấp 20 | `tierGold` `#F9E6A6` | `tierGoldEdge` `#9A6A08` | `nghe-hi` 4 px |

- Vầng ngoài là **vòng đặc** (không blur, mục 5). Vòng chọn `son` thay vầng, để chọn luôn đọc trước.
- Chữ `ink` trên mọi nền bậc ≥ 11:1, `go-lo` ≥ 9:1; viền trong ≥ 3:1 với nền của nó (test trong `tiers.test.ts`).
- Bậc trên cùng là **hồng sen** (ngả đỏ: R > B), không phải tím: luật "tím chỉ phe địch" giữ nguyên. Nền hồng sen tối hơn nền xanh dương ≥ 0,08 độ sáng, nên người mù màu đỏ (protanopia) vẫn tách được hai bậc (test trong `tiers.test.ts`).
- Ô lính ★ trong trận giữ mặt `nghe`; bậc hiện bằng viền trong và vầng.

## 3. Chữ

Cả hai họ đều có bộ dấu tiếng Việt đầy đủ (đã kiểm subset `vietnamese` trên Google Fonts). Tự host file font trong bản build (không gọi CDN lúc chơi).

| Vai trò | Họ chữ | Độ đậm | Dùng cho |
| --- | --- | --- | --- |
| Tiêu đề, tên anh hùng, số lớn | **Baloo 2** | 800 | tiêu đề màn, "Round 2/4", tên trên thẻ, giá trên ô lính |
| Nội dung, nút, mô tả | **Be Vietnam Pro** | 500 / 700 | mô tả thẻ/skill, nút, menu, cài đặt |

- Số trong HUD dùng `font-variant-numeric: tabular-nums` (Be Vietnam Pro) để không nhảy khi đổi.
- Cỡ tối thiểu trên điện thoại ngang: chữ thường **12 px**, nhãn phím / giá **10 px Baloo 800** chỉ khi tương phản ≥ 7:1.
- Chữ trên nền hình luôn có viền mực 2–3 px hoặc nằm trong khung giấy.

## 4. Yếu tố chữ ký

**"Khung gỗ sơn son thếp vàng" + "nét mực Đông Hồ có bóng".**
- Mọi hình (nhân vật, nút, khung) có **viền mực `ink` 3 px** (2 px với vật nhỏ < 24 px), góc tròn, nét đầu tròn.
- Mặt màu dùng **gradient hai tông** (sáng góc trên-trái → tối góc dưới-phải) + **bóng chân** elip `ink` 18–22% + **một nét sáng trắng 35%** ở góc trên.
- Thanh điều khiển và bảng đều là **gỗ sơn** `go → go-lo` với **viền thếp vàng** `thep` và dải họa tiết vàng đứt quãng 8/6 px.
- Nền màn hình là **giấy dó chấm** (`paper` + chấm `paper-dot` mỗi 6 px).

## 5. Khoảng cách, bo góc, độ sâu

- Lưới 4 px: `4 · 8 · 12 · 16 · 24 · 32`.
- Bo góc: nút tròn 50% · ô lính 8 px · bảng/khung 14–18 px · thanh năng lượng 6 px.
- Độ sâu chỉ bằng **bóng đặc** `0 2–4px 0 ink` (kiểu khắc gỗ), không dùng bóng mờ kiểu material.

## 6. Thành phần (tham chiếu HUD v4)

| Thành phần | Quy tắc |
| --- | --- |
| Thanh điều khiển | một thanh đáy cao ~24% màn hình, gỗ sơn; trái→phải: ◀ ▶ · dãy lính · kỹ năng; mọi nút cùng đường đáy |
| Ô lính | ≥ 44×52 px; chân dung + dải giá `ink`/`nghe-hi`; ★ nền `nghe`; hồi chiêu = phủ `ink` 60% từ trên xuống; thiếu năng lượng = xám 80% + mờ 55% |
| Nút kỹ năng | tròn ≥ 44 px (skill ★ 52 px, nền `nghe`); nhỏ hơn ô lính về diện tích |
| Thanh năng lượng | cao 8 px, viền mực 2 px; lính = vàng nghệ, kỹ năng = mana |
| Nhãn phím (máy tính) | góc trên-phải, Baloo 800 10 px, nền `ink`, chữ `nghe-hi`; ẩn trên cảm ứng |
| Focus | vòng `nghe-hi` 3 px + khoảng cách 2 px, không bao giờ tắt |
| Thẻ nâng cấp | khung giấy, viền mực 3 px, chấm cấp (pips) — cấp sắp lên tô `son`, đã có tô `nghe`; thẻ tối đa nền `nghe` |
| Bản đồ thu nhỏ | dải giấy, chấm chàm (ta) / tím (địch) / vàng (anh hùng), khung camera `nghe` 33% |
| Bảng thông tin (popover) | khung giấy, viền mực 3 px, bóng đặc 4 px, viền trong + vầng theo bậc (mục 2b); tên Baloo 22, loại `go-lo`, hiệu ứng `ink`, cấp sau `luc-lo`, năng lượng/hồi chiêu `cham-lo`, Be Vietnam Pro ≥ 14 (sàn 12 CSS px). Mở khi rê chuột / giữ 400 ms, đặt trên-dưới-phải-trái của ô, không bao giờ che ô; mỗi scene một bảng |
| Danh sách cuộn | khung có lề 8 px quanh ô (chỗ cho vòng chọn và vầng); thanh cuộn 6 px sát mép phải, thumb `scrollThumb` (= `go` `#7A3A22`) trên rãnh `scrollTrack` (= `paper-dot` `#D9BF8C`, 80%), bo tròn, **chỉ hiện khi tràn**; kéo quá 8 px CSS là cuộn, không phải chạm; giảm chuyển động thì không trượt quán tính (ADR-0011) |
| Nút phân đoạn (lọc) | các nút `drawButton` cạnh nhau cách 6 px, đang chọn nền `son` chữ `paper`; mỗi đoạn ≥ 44 px CSS |

## 6b. Widget vẽ bằng ảnh (FR-55, ADR-0014)

Bộ ảnh Đông Hồ trong `assets/incoming/ui/` được `pnpm art:import` cắt thành atlas
`public/art/ui/ui.png` + `UI_ART`. Có ảnh thì widget dùng chung vẽ bằng 9-slice; không có (hoặc
Canvas, hoặc `?ui=code`) thì vẽ code theo mục 4–6 như cũ. **Màu token vẫn là nguồn sự thật:** nền bậc,
viền trong bậc, vầng, vòng chọn và mọi chữ vẽ bằng token lên trên ảnh.

| Phần | Dùng cho | Tỷ lệ vẽ | Inset 9-slice (px ảnh, T·P·T·D) | Hộp trong (T·P·T·D) |
| --- | --- | --- | --- | --- |
| `panel` | `paperPlate` ≥ 200 px, khung màn tiêu đề, bản đồ (giấy 90%) | 0,32 (hoa văn góc ~50 px, viền son ~10 px) | 156 · 156 · 160 · 160 | 30 · 30 · 29 · 28 |
| `button` / `buttonPressed` | nút chính (chữ `paper`, Baloo 800 cỡ lớn) | theo chiều cao nút | 54 · 54 · 44 · 43 / 34 · 34 · 41 · 41 | 13 · 13 · 17 · 14 |
| `buttonSecondary` | nút phụ: nút son đổi thân sang `da` lúc nhập (giữ viền và hoa văn vàng), nhấn tô `#E2D2C2`, chữ `ink` | theo chiều cao | 55 · 55 · 44 · 43 | 13 · 13 · 12 · 17 |
| `buttonDisabled` | nút tắt: xám, cả nút mờ 45% | theo chiều cao | 55 · 54 · 44 · 43 | 13 · 12 · 12 · 13 |
| `tabActive` / `tabInactive` | thanh tab Hub (`kind: "tab"`) | theo chiều cao | 61 · 61 · 40 · 39 / 33 · 33 · 34 · 7 | 24 · 23 · 13 · 5 / 12 · 11 · 13 · 5 |
| `slot` | `cellPlate` / `tierPlate`; chữ sát chân ô lùi thêm `slotInset` (~6 px) | 0,36 (khung ~6 px) | 30 · 31 · 31 · 31 | 17 · 17 · 17 · 17 |
| `slotSelected` | ô có vòng chọn `son` (+ vòng `son` 3 px sát khung) | 0,33 (vầng vàng ra ngoài ~8 px = `LIST_PAD`) | 75 · 74 · 74 · 80 | 41 · 40 · 40 · 40 |
| `ribbon` | tiêu đề bảng (`drawPanelTitle`), khẩu hiệu màn tiêu đề; chữ `da` ≥ 4:1 | theo chiều cao (1,25 × chữ) | 57 · 57 · 38 · 37 | 33 · 33 · 11 · 27 |
| `badge` | `plusBadge` (+N), số `ink` ≈ 7,7:1 trên nghệ | theo chiều cao | 34 · 35 · 35 · 35 | 27 · 27 · 12 · 12 |
| `barFrame` + `barFill` | `Bar`; ruột xám `setTint` màu phe; khung vượt hộp thanh 3 px | theo chiều cao | 27 · 26 · 26 · 25 / 20 · 62 · 19 · 19 | 13 · 12 · 13 · 12 |
| `roundButton` | nút tạm dừng trong trận | theo đường kính | — | — |

- Inset đo tự động lúc nhập (`measureInsets`: cột/hàng đầu tiên khác cột/hàng giữa quá ngưỡng 100),
  bảng trên là số của lần nhập 2026-12-13; nguồn thật là `UI_ART`. Ô quá nhỏ cho hai góc thì tỷ lệ tự
  giảm (`sliceFit`), góc không bao giờ chồng nhau.
- Ô bậc: ảnh khung son + nền token bậc trong hộp trong + viền trong 2 px bậc; vầng hồng sen / vàng là
  vòng đặc 4 px ngoài khung (mục 2b không đổi).
- Nút son và tab son được tô xám `#D0D0D0` (tab nhấn `#B0B0B0`) để chữ `paper` đạt ≥ 4,5:1 trên điện thoại (test lấy điểm ảnh thật của atlas).
- Nhãn nút luôn nằm giữa hai đầu có hoa văn (`fitLabel`): thu nhỏ hoa văn trước, rồi cỡ chữ (không dưới sàn 12 px CSS), rồi mới nới rộng tấm nút (vùng chạm giữ nguyên).
- Hub: ảnh sân đình `hub_bg.jpg` thay trời code; bỏ mặt trời và đồi; mây trôi **trên** giấy bản đồ, mờ 35%, chỉ hiện ở tab Bản đồ; cò vẫn bay; đứng yên khi giảm chuyển động.
- Không dùng ảnh cho: ô lính / nút kỹ năng / thẻ trong trận, bảng thông tin, chip nhỏ của HUD.

## 7. Chuyển động

- Nhân vật: rig bộ phận + tween (đứng thở 1,2 s, đi, đánh, trúng đòn chớp trắng 80 ms, ngã). 60 fps.
- UI: chuyển cảnh 150–250 ms ease-out; nút nhấn lún 2 px trong 80 ms.
- Hiệu ứng skill: particle theo màu phe; rung màn ≤ 6 px, ≤ 200 ms.
- **`prefers-reduced-motion`:** tắt rung màn, giảm particle còn 30%, bỏ parallax nền, giữ chuyển động gameplay (lính đi vẫn phải thấy).

## 8. Cấm

- Neon, nền tối kiểu "arcade", pixel art, font pixel (đề xuất của bước 1 — đã loại, xem ADR-0005).
- Emoji làm biểu tượng.
- Bóng mờ (blur shadow), glassmorphism, gradient cầu vồng.
- Vẽ anh hùng hề hóa; tên/trang phục gắn với quốc gia hiện đại.
- Chữ đè trực tiếp lên hình không có viền/khung.
