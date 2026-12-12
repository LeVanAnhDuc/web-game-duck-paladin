# ui-popover-tiers — thiết kế

> FR-40 · FR-41 · FR-42 · FR-43 · ADR-0010 · ADR-0011 · MASTER §2b, §6

## 1. Bảng thông tin (FR-40)

- **Ở đâu:** Cửa hàng (thẻ kỹ năng/vật phẩm, phần trên nút Mua), Chuẩn bị (ô ★, ô kỹ năng/vật
  phẩm đã gắn, danh sách đồ), Lò rèn (kho, món trên đe, ô nguyên liệu), nút kỹ năng trong trận.
- **Nội dung** (`src/ui/gearInfo.ts`, thuần): tên +N · loại (Kỹ năng / Kỹ năng ★ / Vật phẩm) ·
  hiệu ứng ở +N hiện tại · "+N+1: …" (không có ở +10 và kỹ năng ★) · "X năng lượng · hồi chiêu Y
  giây" (kỹ năng). Trong trận dùng `cfg.mods` nên số khớp thẻ sức mạnh và thẻ hồi chiêu.
- **Mở:** rê chuột; trên cảm ứng giữ 400 ms. **Đóng:** chuột rời ô, chạm/nhấn bất kỳ đâu, Hub vẽ
  lại, đổi scene. Mỗi scene một bảng.
- **Vị trí** (`popoverModel.placePopover`, thuần): trên ô → dưới → phải → trái, trượt dọc cạnh
  còn lại để nằm trong màn, không bao giờ đè ô.
- **Không kích hoạt nhầm:** rê không bấm gì; giữ lâu nuốt lần nhả (không gắn, không chọn, không
  bắn kỹ năng). Trên cảm ứng nút kỹ năng bắn khi nhả một chạm ngắn (ADR-0010).

## 2. Màu bậc (FR-41)

`gearTier(+N)`: 0–2 thường · 3–5 xanh lá · 6–8 xanh dương · ≥9 hồng sen + vầng vàng.
`unitTier(cấp)`: 1–5 · 6–10 xanh lá · 11–15 xanh dương · 16–19 hồng sen · 20 vàng + vầng.
Áp vào ô Doanh trại (lưới + khung chi tiết), Chuẩn bị (anh hùng, ô gắn, danh sách đồ), Cửa hàng
(thẻ anh hùng/lính đã có theo cấp, thẻ đồ theo +N cao nhất đang có), Lò rèn (kho, đe, nguyên liệu),
ô lính trong trận. Vòng chọn `son` thay nền vàng cũ. Token: MASTER §2b.

## 3. Lọc Doanh trại (FR-42)

Nút phân đoạn Tất cả / Anh hùng / Lính thay dòng gợi ý đầu lưới. Đổi lọc về đầu danh sách, giữ
lựa chọn nếu còn trong danh sách (`pickInList`), nhớ trong `BarracksUiState` suốt phiên Hub.

## 4. Danh sách cuộn (FR-43)

Mọi lưới sẽ dài ra trong Hub (kho Lò rèn, lưới Doanh trại, thẻ Cửa hàng, danh sách đồ ở Chuẩn bị)
cuộn dọc trong một khung có mặt nạ thay cho phân trang (ADR-0011).

- Widget `ScrollList` (`src/ui/hub/scrollList.ts`), mô hình thuần `src/ui/scrollModel.ts`:
  kẹp vị trí, bước quán tính, chạm hay kéo (ngưỡng 8 px CSS), giữ một hàng trong khung.
- Chuột: bánh xe. Cảm ứng: kéo + quán tính khi nhả (tắt quán tính khi giảm chuyển động).
- Thanh cuộn mảnh (6 px, `scrollThumb` trên `scrollTrack`) chỉ hiện khi nội dung tràn.
- Kéo không bao giờ thành chạm; rê/giữ vẫn mở bảng thông tin; cuộn đóng bảng.
- Vị trí cuộn nằm trong UI state của panel: giữ qua lần vẽ lại (mua, rèn, nâng cấp), về 0 khi
  đổi tab, đổi mục cửa hàng, đổi lọc, đổi loại ô ở Chuẩn bị.
- Hub chưa có focus bàn phím, nên chưa có phím cuộn.

## 5. Không làm

Popover cho thẻ lính/anh hùng; bàn phím cho danh sách; cuộn ngang dãy anh hùng ở Chuẩn bị.
