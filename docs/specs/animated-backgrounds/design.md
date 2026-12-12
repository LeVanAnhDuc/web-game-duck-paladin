# Nền có hoạt ảnh (đợt 3a): thiết kế

**FR:** FR-30 · **Luồng:** US-02 · **Liên quan:** FR-02 (nền nhiều lớp), FR-10 (địa hình), FR-25 (giảm chuyển động), FR-26 (Sông) · MASTER §7 (giảm chuyển động: bỏ parallax nền)

## Mục tiêu

Product owner muốn nền "hoạt ảnh động": trời, đường chân trời và cây cỏ của mỗi địa hình có chuyển động nhẹ, màn tiêu đề và Hub cũng vậy. Không đổi luật chơi, không chạm `src/core`, không đổi nội dung thẻ.

## Có gì theo địa hình (`src/scenes/ambient/spec.ts` → `AMBIENT`)

| Địa hình | Trời | Chân trời / mặt đất |
| --- | --- | --- |
| Làng | 4 mây, mặt trời + quầng sáng, đàn cò | khói bếp bốc lên trên mái nhà, cột đèn lồng đỏ lắc và chập chờn sau cổng nhà ta, cỏ đung đưa |
| Đồng bằng | 5 mây, quầng sáng trên mặt trời vẽ sẵn, đàn cò | cỏ đung đưa dày |
| Rừng tre | không mây, không mặt trời (rừng che trời), đôi én bay nhanh | 9 lá rơi, mầm tre đung đưa |
| Núi | 4 mây, mặt trời + quầng sáng, đàn cò | 3 dải sương trôi ngược chiều nhau, cỏ thưa |
| Sông | 4 mây, quầng sáng trên mặt trời vẽ sẵn, đàn cò | dải gợn sóng trôi chậm trên mặt nước xa + 8 ánh nước nhấp nháy, lau sậy đung đưa bên bờ xa |

Màn tiêu đề và Hub (`backdrop.ts`): đồi ba lớp ở chân màn hình, mặt trời + quầng sáng, mây trôi trong các dải không đè lên chữ, đàn cò bay ngang (lượt đầu trong vòng ~3 giây, rồi khoảng 17 giây một lượt). Ở Hub, tấm giấy của tab Bản đồ được vẽ trong suốt 72% để thấy trời phía sau; các tab khác giữ tấm giấy đặc vì dày chữ.

## Cách làm

- **Không động vào điểm ảnh của lớp nền.** Mọi thứ chuyển động là object riêng đặt lên trên: ảnh vẽ bằng code một lần (`textures.ts`, nét mực + màu token) rồi xoay, dời, đổi alpha. Vì vậy cùng một cách chạy cho cả lớp xa vẽ bằng code lẫn ảnh AI trong `SCENERY_ART`. Chỗ nào phải bám vào lớp xa (khói trên mái, quầng sáng trên mặt trời vẽ sẵn, gợn nước, lau sậy) thì đặt theo tọa độ texture của tile và lặp trên mọi bản sao tile (lật gương với tile lật), cùng hệ số parallax 0,3.
- **Tư thế là hàm thuần của thời gian** (`schedule.ts`): `driftX`, `sway`, `pulse`, `flightAt`, `fallAt`, `puffAt`, `flicker`, ngẫu nhiên lấy từ `hash01(seed, i)`. Không giữ trạng thái giữa các khung hình, không sinh/huỷ object, không cấp phát mỗi khung (kết quả ghi vào object `out` tạo sẵn). Lịch bay của chim chia thời gian thành ô cố định; `jitter + duration ≤ gap` nên không bao giờ có hai đàn cùng lúc, một bộ sprite là đủ.
- **Một nhịp cập nhật:** `Ambient.update(time, camX)` gọi một lần mỗi khung từ `BattleWorld.update` (trận) hoặc `update` của Launcher/Hub.
- **Tạm dừng trận thì nền vẫn chạy (cố ý):** nền chạy theo đồng hồ scene, không theo vòng lặp trận, nên khi mở menu tạm dừng, lúc chọn thẻ hay lúc hiện bảng kết quả mây vẫn trôi, cò vẫn bay. Lính đứng yên trên một nền còn sống đọc ra là "tạm dừng", không phải "treo máy". Tab bị ẩn thì trình duyệt tự ngừng khung hình.
- **Giới hạn (NFR-PERF-05):** tối đa 64 object nền mỗi trận (`AMBIENT_CAP`, test kiểm mọi màn chương 1 với cả ảnh AI lẫn tile code; e2e kiểm số thật). Thực tế: Làng 53, Sông 26.
- **Giảm chuyển động** (`prefersReducedMotion()`): đọc lúc tạo scene; Hub đọc lại mỗi lần render, nên bật/tắt ở tab Cài đặt có hiệu lực ngay. Khi giảm: mọi object đặt tư thế tĩnh một lần (t = 0, không parallax), chim và lá ẩn, `update` không làm gì.
- **Hook DEV:** `window.__duckScenery[sceneKey]` (`objects`, `reduced`, `poses`) cho e2e và console; không có trong bản build.

## Hiệu năng (đo lại khi đổi nhiều)

Đo bằng DEV `__duck.debug.crowd(30)` (~65 lính), thời gian CPU từ `prestep` tới `postrender` của game, trung bình 6 giây, Chrome 1280×720, màn 120 Hz:

| | Làng (ảnh AI) | Sông (tile code) | khoảng cách khung |
| --- | --- | --- | --- |
| Trước | 2,52 / 2,50 ms | 2,47 / 2,38 ms | 8,33 ms |
| Sau | 2,53 / 2,65 ms | 2,54 / 2,47 ms | 8,33 ms |

Chênh khoảng +0,05–0,1 ms mỗi khung, nằm trong nhiễu đo. Con số 8,3 ms/khung là nhịp vsync 120 Hz, không phải thời gian xử lý.

## Ngoài phạm vi

- Bè tre và nước dưới bè không động: phần đó nằm dưới thanh điều khiển (xem backlog, nợ "Bè tre").
- Không có mặt trăng: chưa có màn đêm.
- Ruộng trong ảnh AI của Đồng bằng/Làng không có gợn nước: không biết chính xác vùng nước trong ảnh.
