# Duck Paladin

Game thủ thành 2D ngang màn: triệu lính, dùng kỹ năng và dẫn anh hùng phá căn cứ địch. Chương 1 là Thánh Gióng. Chạy trên trình duyệt máy tính (bàn phím) và điện thoại nằm ngang (cảm ứng). Phaser 4 + TypeScript + Vite; luật chơi nằm ở `src/core/` và không phụ thuộc Phaser.

## Chạy thử

Cần Node.js và pnpm 10.

```bash
pnpm install
pnpm dev
```

Mở URL Vite in ra (mặc định `http://localhost:5173`). Trên màn tiêu đề bấm "Vào game" (hoặc Enter), chọn màn 1-1 trên bản đồ, chỉnh đội hình rồi bấm "Vào trận". Màn kế tiếp chỉ mở sau khi thắng màn trước.

### Chơi trên điện thoại cùng mạng Wi-Fi

Máy tính và điện thoại phải cùng mạng Wi-Fi.

```bash
pnpm dev --host
```

Vite in thêm dòng `Network: http://<địa-chỉ-LAN>:5173/`. Mở đúng địa chỉ đó trên điện thoại (nếu Windows hỏi về tường lửa, cho phép mạng riêng tư) và xoay ngang máy.

Bản giống thật (đã gộp và nén, nhẹ hơn bản dev):

```bash
pnpm build && pnpm preview --host
```

Mở địa chỉ `Network:` mà `preview` in ra (mặc định cổng `4173`). Cờ `--host` chỉ dùng khi cần; cấu hình mặc định vẫn chỉ nghe trên `localhost`.

### Điều khiển

| Việc | Bàn phím | Cảm ứng |
| --- | --- | --- |
| Triệu lính | `1` … `9`, `0` (ô lính thứ 1 … 10) | chạm ô lính |
| Kỹ năng chung | `J` `K` `L` | chạm ô kỹ năng |
| Kỹ năng riêng của anh hùng | `Space` | chạm nút ★ |
| Di chuyển anh hùng | `A` / `D` hoặc `←` / `→` (thả phím là dừng) | giữ nút ◀ / ▶ |
| Tạm dừng | `Esc` hoặc `P` | nút tạm dừng ở thanh trên |
| Chọn thẻ giữa trận | `1` `2` `3` | chạm thẻ |

Giữ ◀ bằng một ngón trong khi chạm ô lính bằng ngón khác đều có hiệu lực. Điện thoại dọc sẽ hiện lớp phủ "Xoay ngang để chơi". Tiến trình lưu trong localStorage của trình duyệt.

Trong bản dev, màn tiêu đề có nút "Hồ sơ thử nghiệm" mở mọi màn và không ghi đè bản lưu.

## Nhập hình mới

Hình nhân vật là SVG đi qua một manifest; thiếu file thì game dùng hình vẽ bằng code. Để nhập hình mới:

```bash
pnpm art:import
```

Xem trước bằng `pnpm art:preview`. Chi tiết quy ước hình: `docs/art/` và ADR-0002.

## Kiểm thử

```bash
pnpm test        # Vitest: luật chơi, nội dung, UI model
pnpm typecheck   # tsc --noEmit
pnpm e2e         # Playwright smoke test
```

`pnpm e2e` tự khởi động `pnpm dev` ở cổng 5410. Lần đầu cần tải trình duyệt: `pnpm exec playwright install chromium`. Smoke test chạy hai project: máy tính (Chrome 1280×720: tiêu đề → Hub → trận → tạm dừng → thắng → mở màn 2 → tải lại, cùng Cửa hàng và Doanh trại) và Pixel 7 nằm ngang (chạm ô lính).

`pnpm sim` chạy mô phỏng cân bằng (kết quả ở `docs/specs/chapter-1/balance-sim.md`).

## Tài liệu

Bản đồ tài liệu ở `docs/README.md`; kiến trúc ở `docs/03-design/architecture.md`; việc đang làm ở `docs/04-state/backlog.md`.
