# ADR-0011 · Danh sách dài trong Hub cuộn qua một camera riêng, thay phân trang

> **Ngày:** 2026-12-12
> **Trạng thái:** accepted
> **Liên quan:** FR-40 · FR-43 · NFR-A11Y-03 · ADR-0010

## 1. Bối cảnh

Owner yêu cầu: mọi lưới sẽ dài ra trong Hub (kho Lò rèn, Doanh trại, Cửa hàng, đồ ở Chuẩn bị) cuộn
dọc thay cho lật trang — bánh xe, kéo có quán tính, thanh cuộn mảnh, kéo không thành chạm, giữ vị
trí qua lần vẽ lại. Hub vẽ trên canvas Phaser 4; mặt nạ ở v4 là filter (WebGL, vẽ cả nội dung ra
texture) và không chặn vùng chạm nằm ngoài khung.

## 2. Quyết định

- Nội dung danh sách được dời xuống một **dải thế giới xa** (`SCROLL_REGION_Y`); một **camera
  riêng** có viewport đúng khung danh sách nhìn vào dải đó, cuộn bằng `scrollY`. Camera chính
  không bao giờ thấy dải. Phaser tự cắt hình và tự chỉ nhận chạm trong viewport của camera.
- Mỗi scene một camera danh sách, tạo một lần ở `create` (không chồng camera khi vẽ lại); bảng
  thông tin (ADR-0010) có camera overlay tạo **sau** nên luôn vẽ trên danh sách. Hai camera
  `ignore` những gì đã có trên sân khấu lúc tạo (bầu trời Hub ghim `scrollFactor 0`).
- Mỗi camera chỉ nhận cái nó vẽ: hàng danh sách là container cấp scene (camera chính và overlay
  `ignore` nó), layer panel bị camera danh sách và overlay `ignore`, bảng thông tin chỉ overlay vẽ.
  Không có đối tượng nào bị nộp cho ba camera.
- Hub hoãn vẽ lại khi còn ngón tay / nút chuột đang nhấn (vẽ lại khi nhả): vẽ lại dựng lại mọi vùng
  chạm và danh sách, nên một hẹn giờ của lò rèn hay một lần đổi cỡ giữa lúc nhấn sẽ làm rơi lần
  nhấn, giữ lâu hoặc kéo đang dở.
- `ScrollList` (`src/ui/hub/scrollList.ts`) giữ toán thuần ở `scrollModel.ts` (kẹp, quán tính,
  chạm hay kéo, giữ trong khung, thanh cuộn, vận tốc nhả). Vị trí cuộn nằm trong UI state panel.
- Một lần nhả chỉ là chạm nếu lần nhấn bắt đầu **trên cùng nút** (`armedTap`): kéo danh sách
  rồi nhả trên một tab không bấm tab đó.
- Hook DEV `__duckUi` ánh xạ vùng chạm trong dải qua camera; hàng đã cuộn khỏi khung thì không
  được liệt kê (e2e "chưa thấy → cuộn → thấy và chạm được").

## 3. Phương án đã loại

| Phương án | Vì sao loại |
| --- | --- |
| Filter mask v4 trên container | Chỉ WebGL; vẽ cả danh sách ra texture mỗi khung; vẫn phải tự tắt vùng chạm ngoài khung |
| Ẩn cả ô khi ra khỏi khung (không mặt nạ) | Cuộn nhảy theo hàng, không mượt như owner yêu cầu |
| Giữ phân trang, thêm vuốt đổi trang | Owner yêu cầu cuộn dọc liên tục |

## 4. Hệ quả

**Được:** cắt hình và chạm đúng trên cả WebGL lẫn Canvas, không tốn texture; panel vẽ hàng bằng
đúng toạ độ màn hình như trước.

**Mất / phải chấp nhận:** đối tượng ghim màn hình tạo **sau** khi cài camera sẽ hiện trong cả
camera danh sách — phải `ignore` nó. Hub chưa có focus bàn phím nên chưa có phím cuộn.

**Điều kiện xem lại quyết định này:** khi Hub cần hai danh sách cuộn cùng lúc trên một panel, hoặc
khi thêm focus bàn phím cho Hub.
