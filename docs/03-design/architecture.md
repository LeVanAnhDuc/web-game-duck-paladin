# Kiến trúc

> **Trả lời:** Hệ thống ghép lại thế nào, ranh giới giữa các phần ở đâu?
> **Trạng thái:** 🟡 một phần
> **Cập nhật:** — · commit —
> **Cập nhật khi:** thêm/bỏ một module hoặc service · đổi cách hai module nói chuyện

<!-- CÁCH ĐIỀN
Mức độ: C4 mức 1 (context) và mức 2 (container). KHÔNG đi xuống class hay function —
đó là code, và code là bản mô tả chính xác nhất của chính nó.

Mục 3 (ranh giới module) là mục AI dùng nhiều nhất: nó quyết định code mới nên đặt
ở đâu. Viết mỗi module một dòng: tên · trách nhiệm một câu · được phép gọi ai.

Mục 5 chỉ ghi TÊN công nghệ + số ADR. LÝ DO chọn nằm trong ADR, không nằm đây —
nếu lý do bị chép vào đây thì hai bản sẽ lệch.

KHÔNG chứa: lý do chọn công nghệ (-> decisions/), bất biến (-> invariants.md),
schema chi tiết (-> file schema của ORM), danh sách chức năng (-> 02-requirements/scope.md).
-->

## 1. Context — hệ thống nằm giữa ai với ai

```mermaid
graph LR
  User[Người dùng] --> App[<!-- TODO: tên hệ thống -->]
  App --> DB[(<!-- TODO: datastore -->)]
  %% TODO: thêm hệ thống ngoài nếu có
```

## 2. Container — hệ thống gồm những khối chạy được nào

```mermaid
graph TD
  %% TODO: web / api / worker / db / cache ... và mũi tên giữa chúng
```

## 3. Module và ranh giới

| Module | Trách nhiệm một câu | Được phép gọi | **Không** được gọi |
| --- | --- | --- | --- |
| `src/core/` | Luật chơi thuần TS: mô phỏng bước cố định, RNG có seed, năng lượng, AI quân địch, sát thương, thẻ, độ khó, địa hình, kinh tế. | `src/content/` (chỉ đọc dữ liệu) | `phaser`, `window`/`document`/`localStorage`, `Math.random` |
| `src/content/` | Dữ liệu có kiểu: anh hùng, đơn vị, quân địch, kỹ năng, vật phẩm, thẻ, màn chơi, địa hình, cân bằng. | — (chỉ là dữ liệu) | `phaser`, API trình duyệt, `Math.random` |
| `src/art/` | Biến vector thành texture; bộ khung bộ phận và bảng hoạt ảnh. | `src/content/` | `src/core/` (ghi trạng thái) |
| `src/scenes/` | Scene Phaser: đọc trạng thái từ core để vẽ, gửi lệnh vào core. | `src/core/`, `src/content/`, `src/art/`, `src/ui/`, `src/i18n/` | — |
| `src/ui/` | HUD, bảng điều khiển, minimap, chọn thẻ, cửa hàng. | `src/core/` (đọc), `src/content/`, `src/i18n/` | — |
| `src/save/` | Lưu/tải: core giữ phần parse/serialize; adapter nền tảng (localStorage) sẽ thêm sau. | `src/core/` | — |
| `src/i18n/` | Chuỗi giao diện (`vi.json`). | — | — |

## 4. Luồng dữ liệu của đường đi quan trọng nhất

**Các scene:** `Boot` (tải font, hình) → `Launcher` (màn tiêu đề, "Vào game") → `Hub` (tab Bản đồ / Cửa hàng / Doanh trại; chọn màn mở chuẩn bị trận) → `Battle` + `BattleHud` chạy song song (Battle vẽ thế giới, BattleHud vẽ HUD và nhận chạm; hai scene nói chuyện qua một bridge) → bảng kết quả → quay về `Hub`. Hub đọc lại hồ sơ từ localStorage mỗi lần vào, nên màn mở khóa và vàng luôn khớp với bản đã lưu.

**Luồng một khung hình của trận đánh** (Phaser chỉ đọc, core mới là nơi đổi trạng thái, ADR-0001):

1. Input (bàn phím, chạm) được `InputMapper` gom thành `Command[]`.
2. `BattleScene.update(time, delta)` gọi `session.tick(delta, commands)`; session là lớp bọc quanh vòng lặp bước cố định `advance(state, delta, cmds)` của core.
3. Core chạy 0..n bước cố định, trả về `BattleEvent[]` (đơn vị chết, rào sập, nhiệm vụ xong, kết thúc...).
4. Scene đồng bộ sprite với `state.units` và xử lý events (hiệu ứng, rung màn hình).
5. Khi một nhiệm vụ hoàn thành, session giữ vòng lặp lại và mở lời mời chọn thẻ; chọn xong thì lưu ngay và chạy tiếp. Khi trận kết thúc, session cộng kết quả vào hồ sơ đúng một lần (`applyStageResult`) và lưu.
6. HUD đọc cùng `BattleState` để vẽ năng lượng, ô lính, minimap, nhiệm vụ.

Core không biết Phaser, DOM hay localStorage; lưu trữ nằm ở `src/platform/storage.ts`. Bản dev có `window.__duck` (trạng thái trận, vòng lặp, session, `debug.win()`) và `window.__duckUi` (danh sách vùng chạm) cho smoke e2e; cả hai bị loại khỏi bản build.

## 5. Tech stack

| Lớp | Công nghệ | Biện minh |
| --- | --- | --- |
| <!-- TODO --> | | ADR-00xx |
