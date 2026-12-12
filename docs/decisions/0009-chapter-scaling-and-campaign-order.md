# ADR-0009 · Quái mỗi chương nhân ×1,25 trên công thức màn tính lại từ màn 1; màn được gọi theo vị trí trong chiến dịch

> **Ngày:** 2026-12-12
> **Trạng thái:** superseded by ADR-0012 (phần hệ số quái: STAGE_SCALING + CHAPTER_SCALING); thứ tự chiến dịch vẫn hiệu lực
> **Liên quan:** FR-09 · FR-31 · FR-32 · FR-33 · ADR-0004

## 1. Bối cảnh

Chương 2 là chương đầu tiên sau chương 1. Hai câu hỏi phải chốt trước khi có dữ liệu:
quái chương sau mạnh lên thế nào (thiết kế chương 2–5 §1 đề xuất ×1,25 mỗi chương), và hub,
trận, mô phỏng gọi một màn bằng gì, khi `StageDef.index` bắt đầu lại từ 1 ở mỗi chương
(trước đây mọi nơi dùng `index` làm khóa vì chỉ có một chương).

## 2. Quyết định

- `stageMultiplier(stage)` = `STAGE_SCALING` theo `index` **trong chương** × `chapterMultiplier(chapter)`
  = `(1 + CHAPTER_SCALING.hpAtkPerChapter)^(chương − 1)`, `hpAtkPerChapter = 0,25`. Tốc độ và
  kích thước chỉ theo màn. Bước nhảy còn lại giữa hai chương nằm ở **chỉ số gốc của quái chương mới**
  (dữ liệu, chỉnh bằng `pnpm sim`).
- Hub, trận và mô phỏng gọi màn bằng **vị trí trong chiến dịch** (`src/core/campaign.ts`: màn sắp
  theo chương rồi theo `index`, đánh số 1…N; 1-10 là 10, 2-1 là 11). Mở khóa tuần tự trên dãy này
  nên 2-1 mở khi thắng 1-10. Save vẫn lưu theo id màn (`c2s1`), không đổi hình dạng, không lên phiên bản.

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Công thức màn chạy tiếp qua chương (2-1 là màn 11) rồi nhân thêm ×1,25 | 2-1 mạnh hơn 1-10 khoảng 31% trong khi người chơi chỉ thêm một màn vàng; cấp tối đa 20 đã chạm ở giữa chương 2 nên tường chỉ dày thêm |
| Chỉ dùng chỉ số gốc của quái, bỏ hệ số chương | Mất một nút vặn chung cho chương 3–5; ×1,25 đã được thiết kế đề xuất |
| Đổi khóa thành id màn (`"c2s1"`) ở mọi nơi | Đúng nhưng đổi chữ ký của hàng chục hàm và test; vị trí chiến dịch giữ nguyên số cho chương 1 nên test và e2e cũ không đổi |

## 4. Hệ quả

**Được:**
- Chương 1 không đổi một con số nào (hệ số chương 1 là 1, vị trí 1…10 trùng `index`).
- Thêm chương sau chỉ là thêm dữ liệu và một dòng `chapters` trong `src/content/index.ts`.

**Mất / phải chấp nhận:**
- 2-1 có kích thước quái nhỏ lại như 1-1 (kích thước theo màn trong chương).
- Hai con số cùng tên "màn": `index` trong chương (hiển thị "2-1") và vị trí chiến dịch (khóa nội bộ); trộn lẫn là lỗi im lặng.
- Nhánh thẻ đang đổi `hpAtkPerStage`; khi gộp, chương 2 phải chạy lại `pnpm sim --chapter 2`.

**Điều kiện xem lại quyết định này:** khi bỏ trần cấp 20, hoặc khi người chơi thật thấy bước sang chương mới quá dễ/khó.

## 5. Bổ sung sau review (2026-12-12)

- **Cấp khi vào đội** của anh hùng chương sau (tặng hay mua) là dữ liệu: `ChapterDef.giftLevel`
  (chương 2: 17, cấp của Gióng trong profile kỳ vọng khi tới 2-1), nhưng **không vượt anh hùng
  mạnh nhất đang có** (`giftLevel` ở `src/core/campaign.ts`). Lính ★ vào cùng cấp. Chương 1: cấp 1.
- **Sẽ bị thay thế:** đợt sau đổi `STAGE_SCALING` + `CHAPTER_SCALING` thành chỉ số quái theo
  **cấp quái từng màn**. Dữ liệu `StageDef.enemyLevel` (1…20 dọc chiến dịch) đã có trong mọi
  màn nhưng lõi chưa đọc; khi đợt đó xong, ADR này chuyển `superseded by` ADR mới.
