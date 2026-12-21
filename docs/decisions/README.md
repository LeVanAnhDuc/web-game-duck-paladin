# Quyết định kiến trúc (ADR)

> **Trả lời:** Sáu tháng sau — tại sao lại làm thế này?
> **Cập nhật khi:** chốt một quyết định kỹ thuật. Ghi **ngay trong phiên đó**.

## Mục lục

| ID | Tiêu đề | Ngày | Trạng thái |
| --- | --- | --- | --- |
| [ADR-0001](0001-phaser-typescript-vite.md) | Dùng Phaser + TypeScript + Vite, luật chơi tách khỏi phần vẽ | 2026-12-12 | accepted |
| [ADR-0002](0002-vector-art-swappable-layer.md) | Hình vector kiểu Đông Hồ do Claude dựng trước, lớp hình thay được | 2026-12-12 | accepted |
| [ADR-0003](0003-local-save-no-real-money.md) | Chỉ dùng vàng trong game, lưu tiến trình trên máy người chơi | 2026-12-12 | accepted |
| [ADR-0004](0004-chapter-1-rule-rulings.md) | Chốt các luật chơi chương 1 mà spec để ngỏ | 2026-12-12 | accepted |
| [ADR-0005](0005-dong-ho-design-tokens.md) | Token thiết kế theo Đông Hồ + bóng mềm, chữ Baloo 2 + Be Vietnam Pro | 2026-12-12 | accepted |
| [ADR-0006](0006-rig-from-part-sheets-runtime-skeleton.md) | Rig ghép từ bảng bộ phận, bộ xương chạy lúc chơi | 2026-12-12 | accepted |
| [ADR-0007](0007-save-v2-settings-motion-preference.md) | Save v2 lưu cài đặt; giảm chuyển động = lựa chọn trong save ghi đè cài đặt của máy | 2026-12-12 | accepted |
| [ADR-0008](0008-card-curves-and-cooldown-multipliers.md) | Thẻ cấp 20 đi theo đường cong khai báo trong dữ liệu; hồi năng lượng cộng chung một tổng, hồi chiêu nhân một hệ số có sàn | 2026-12-12 | accepted |
| [ADR-0009](0009-chapter-scaling-and-campaign-order.md) | Quái mỗi chương nhân ×1,25 trên công thức màn tính lại từ màn 1; màn được gọi theo vị trí trong chiến dịch | 2026-12-12 | superseded by ADR-0012 (phần hệ số) |
| [ADR-0010](0010-tier-colours-and-info-popover.md) | Màu bậc cho ô đồ và ô nhân vật; bảng thông tin vẽ trên scene, giữ để xem trên cảm ứng | 2026-12-12 | accepted |
| [ADR-0011](0011-scroll-lists-through-a-camera.md) | Danh sách dài trong Hub cuộn qua một camera riêng, thay phân trang | 2026-12-12 | accepted |
| [ADR-0012](0012-enemy-levels-replace-stage-scaling.md) | Cấp quái từng màn thay hệ số màn và hệ số chương; quái dùng chung đường cấp với lính | 2026-12-13 | accepted |
| [ADR-0013](0013-rider-template-seated-piece.md) | Mẫu rig `rider`: người ngồi một khối, tay vũ khí hai xương, điểm gắn khai trong code | 2026-12-13 | accepted |
| [ADR-0014](0014-image-backed-widgets-with-code-fallback.md) | Widget vẽ bằng ảnh 9-slice, giữ bản vẽ code làm dự phòng | 2026-12-13 | accepted |
| [ADR-0015](0015-level-cap-30-overlapping-chapter-levels.md) | Trần cấp người chơi 30; cấp quái chia theo quy tắc chồng chương, không theo dải cố định | 2026-12-17 | accepted |
| [ADR-0016](0016-drops-on-every-stage-scaled-by-chapter.md) | Đồ rơi theo tỷ lệ ở mọi màn, chất lượng tăng theo chương | 2026-12-17 | accepted |
| [ADR-0017](0017-level-cap-held-at-30-by-compressing-chapters.md) | Giữ trần cấp 30, dồn dải cấp các chương sau cùng khi thêm chương 6 | 2026-12-21 | accepted |
| [ADR-0018](0018-enemy-power-past-the-level-cap.md) | Sau trần cấp 30, quái mạnh dần bằng hệ số uy lực từng màn, cấp Thường đứng ở 30 | 2026-12-21 | accepted |

Trạng thái: `accepted` · `superseded by ADR-00xx` · `deprecated`

## Cách thêm một ADR

1. Lấy số kế tiếp, tạo `NNNN-<slug-tieng-anh>.md` từ [`_template.md`](_template.md).
   Ví dụ: `0003-dung-prisma-thay-typeorm.md`.
2. Điền. Giữ trong khoảng 15–40 dòng.
3. Thêm một dòng vào bảng trên.

## Ba quy tắc

- **Một quyết định, một file.** File thứ hai bàn cùng chuyện nghĩa là quyết định đầu chưa dứt.
- **Append-only.** ADR đã `accepted` thì **không sửa nội dung**. Đổi ý thì viết ADR mới, ghi `supersedes ADR-0007`, và đổi ADR cũ sang `superseded by`.
- **Ghi ngay khi chốt**, không để cuối phiên. Ngữ cảnh của một phiên dài có thể bị nén trước khi phiên kết thúc, và lúc đó lý do đã mất.

## Khi nào cần ADR

Cần: chọn thư viện/framework/datastore · đổi ranh giới module · chọn cách xử lý một vấn đề mà có ≥ 2 phương án hợp lý · chấp nhận một hạn chế lâu dài.

Không cần: sửa bug · thêm chức năng theo đúng khuôn có sẵn · quyết định có thể đảo trong 10 phút.
