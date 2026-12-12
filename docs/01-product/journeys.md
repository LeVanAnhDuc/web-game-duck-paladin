# Luồng người dùng

> **Trả lời:** Người dùng đi qua những luồng nào từ đầu đến cuối?
> **Trạng thái:** 🟡 một phần — phạm vi chương 1
> **Cập nhật:** 2026-12-12 · commit —
> **Cập nhật khi:** có luồng người dùng mới · một luồng cũ đổi bản chất

<!-- CÁCH ĐIỀN
Viết bằng NGÔN NGỮ NGƯỜI DÙNG. Không có tên bảng, tên endpoint, tên component ở đây.
Mỗi luồng một mục, ID tăng dần US-01, US-02... không tái dùng số.

Mục "Điều gì có thể sai" là mục có giá trị nhất — nó là nguồn của test case và của
các trạng thái lỗi trên UI. Bỏ trống mục đó thì AI sẽ chỉ hiện thực đường đi đẹp.

KHÔNG chứa: chi tiết bố cục UI, danh mục chức năng (-> 02-requirements/scope.md).
-->

## US-01 · Vào game lần đầu và chọn màn

**Bối cảnh:** người chơi mở link game trên điện thoại hoặc máy tính lần đầu.

**Các bước:**
1. Mở game, thấy màn hình tải rồi menu chính.
2. Vào chương 1, nhận Thánh Gióng.
3. Thấy bản đồ chương với màn 1 mở khóa và địa hình của từng màn.
4. Chọn màn, chuẩn bị (anh hùng, skill, item, độ khó), bắt đầu đánh.

**Kết quả mong đợi:** người chơi vào trận trong vòng chưa tới một phút. Lần sau mở lại vẫn thấy tiến trình cũ.

**Điều gì có thể sai:**
- Điện thoại đang dựng đứng: phải nhắc xoay ngang.
- Bản lưu hỏng hoặc từ phiên bản cũ: phải chuyển đổi được, hoặc báo và bắt đầu lại chứ không treo.
- Trình duyệt chặn localStorage (chế độ ẩn danh): vẫn chơi được nhưng báo là không lưu.

**Chức năng liên quan:** FR-14 · FR-16

---

## US-02 · Đánh một màn

**Bối cảnh:** người chơi đã chọn anh hùng và độ khó, vào trận.

**Các bước:**
1. Di chuyển anh hùng, triệu lính bằng năng lượng lính, tung skill bằng năng lượng kỹ năng.
2. Máy địch tung quân qua từng round, quái mạnh dần.
3. Hoàn thành nhiệm vụ nhỏ thì chọn 1 trong 3 thẻ nâng cấp.
4. Thắng hoặc thua, xem màn hình kết quả.

**Kết quả mong đợi:** thẻ đã chọn được lưu ngay, vàng được cộng, màn kế tiếp mở khóa nếu thắng.

**Điều gì có thể sai:**
- Chuyển tab hoặc tắt màn hình giữa trận: game phải tự tạm dừng, không chạy tiếp ngầm.
- Đóng trình duyệt giữa trận: thẻ đã chọn trước đó vẫn còn, trận thì coi như bỏ.
- Bấm nhiều nút cùng lúc trên cảm ứng: không được triệu trùng hoặc mất lệnh.
- Nhà mình đang khuất khỏi màn hình mà bị đánh: phải có cảnh báo.

**Chức năng liên quan:** FR-01…FR-11 · FR-15 · FR-17

---

## US-03 · Mua sắm và chuẩn bị mạnh hơn

**Bối cảnh:** người chơi có vàng sau vài màn.

**Các bước:**
1. Vào cửa hàng, xem anh hùng, skill, item bằng hình và giá.
2. Mua, rồi lắp skill và item cho anh hùng ở màn hình chuẩn bị.
3. Chọn anh hùng hợp với địa hình của màn tiếp theo.

**Kết quả mong đợi:** vàng bị trừ đúng, món đã mua dùng được ngay và còn sau khi tải lại trang.

**Điều gì có thể sai:**
- Không đủ vàng: nút mua bị khóa và hiện còn thiếu bao nhiêu.
- Bấm mua hai lần nhanh: không được trừ vàng hai lần.

**Chức năng liên quan:** FR-12 · FR-13 · FR-19
