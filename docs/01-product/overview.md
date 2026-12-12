# Tổng quan sản phẩm

> **Trả lời:** Sản phẩm này là gì, cho ai, và **KHÔNG** làm gì?
> **Trạng thái:** 🟡 một phần — chưa có chỉ số thành công
> **Cập nhật:** 2026-12-12 · commit —
> **Cập nhật khi:** định vị đổi · thêm/bớt một Non-Goal · trần chi phí đổi

<!-- CÁCH ĐIỀN
File này là nơi DUY NHẤT trả lời "cái này có thuộc phạm vi không". Mọi tranh luận
về scope kết thúc ở đây.

Mục 4 (Non-Goals) là mục quan trọng nhất và là mục dễ bỏ trống nhất. Một Non-Goal
tốt là thứ nghe HỢP LÝ mà vẫn bị từ chối — "không làm chat realtime", "không hỗ trợ
nhiều tổ chức". Nếu danh sách Non-Goals trống, file này chưa làm được việc của nó.

KHÔNG chứa: danh sách tính năng (-> 02-requirements/scope.md), ngưỡng kỹ thuật
(-> 02-requirements/nfr.md), thuật ngữ (-> 01-product/glossary.md).
-->

## 1. Một câu định vị

Game thủ thành theo làn ngang trên web, miễn phí cho cộng đồng, chơi trên điện thoại lẫn máy tính, nơi người chơi chỉ huy **anh hùng Việt Nam** qua từng thời đại, khác các game cùng thể loại ở bản sắc Việt (anh hùng, sự tích, tranh Đông Hồ).

## 2. Vấn đề đang giải

Người chơi Việt thích thể loại thủ thành theo làn (kiểu Paladog) nhưng không có game nào cùng thể loại mang bản sắc Việt: nhân vật, bối cảnh và hình ảnh đều là của văn hóa khác.

## 3. Người dùng mục tiêu

Nhóm chính: người chơi Việt chơi game nhẹ trên trình duyệt điện thoại (màn ngang), nhận link qua cộng đồng. Nhóm phụ: người chơi trên máy tính, dùng bàn phím.

## 4. Non-Goals — dứt khoát không làm

- **Không nạp tiền thật, không tài khoản, không máy chủ** — public miễn phí, giữ hạ tầng bằng 0 (ADR-0003).
- **Không chép nội dung Paladog** — chỉ cùng cơ chế; tên, nhân vật, hình, âm thanh, màn chơi đều mới.
- **Không gọi địch bằng tên quốc gia hiện đại, không từ ngữ miệt thị dân tộc** — tránh tranh cãi khi public.
- **Không hề hóa hay xuyên tạc sự tích anh hùng** — chibi nhưng trang trọng.
- **Không chơi mạng / PvP / bảng xếp hạng** — cần máy chủ, ngoài mô hình tĩnh.
- **Không làm nhiều chương cùng lúc** — làm trọn một chương, người dùng review, rồi mới mở rộng.

## 5. Mô hình

| Câu hỏi | Trả lời |
| --- | --- |
| Ai trả tiền | không ai — game miễn phí |
| Trả bằng gì | — |
| **Trần chi phí hạ tầng / tháng** | 0 đ — web tĩnh trên hosting miễn phí |

## 6. Thế nào là thành công

<!-- TODO: 2-3 chỉ số đo được. Không phải "người dùng thích", mà "X người dùng lại sau 7 ngày". -->

1. <!-- TODO -->
