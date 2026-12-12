# ui-restyle — kế hoạch

Nhánh `feat/ui-restyle-art`. Chỉ UI và đường nhập hình; không đổi luật core, dữ liệu, cân bằng.
Làm qua widget dùng chung để nhánh `feat/unit-roles-levels` (bước "Quân địch", dòng kỹ năng Doanh
trại) gộp trước rồi rebase dễ và panel mới tự có ảnh.

## Commit 1 — `feat(art): import the painted UI kit, panel frame and Hub backdrop`

1. TDD `src/art/uiKit.ts`: `whiteToAlpha`, `dropThinEdgeColumns`, `mirrorQuadrant`, `clearInterior`,
   `measureInsets`, `measureInner`, `toTintable`, `sliceUiKit`, `uiManifestSource`.
2. `scripts/import-art.ts`: nhóm `ui/` → atlas + `ui.json` + `UI_ART`; `hub_bg.jpg` qua `jpeg-js`.
3. Ảnh nguồn `assets/incoming/ui/` và kết quả `public/art/ui/`.

## Commit 2 — `feat(ui): draw panels, buttons, tabs, slots and bars with the painted kit`

1. TDD `src/ui/uiArtModel.ts`: `sliceFit`, `partScale`, `buttonLook`, `slotLook`, `barFill`,
   `panelUsesArt`.
2. `src/ui/uiArt.ts`: nạp atlas một lần, `uiSlice`, `underlay`, `roundPlate`.
3. Widget: `paperPlate`, `Bar`, `drawButton` (+ `kind: "tab"`), `drawPanel`, `ribbonBehind`,
   `drawPanelTitle`, `cellPlate`, `tierPlate`, `plusBadge`, nút tạm dừng.
4. Hub: ảnh sân đình qua `buildBackdrop({ painting })`, tab ảnh; bản đồ và Cài đặt dùng
   `drawPanelTitle`; màn tiêu đề: khung + dải khẩu hiệu.
5. Docs: design, plan, MASTER §6b, scope FR-55, README, ADR-0014, backlog.

## Commit 3 — `fix(ui): keep restyled labels clear and legible` (sau review)

1. TDD `fitLabel`: nhãn nằm giữa hai đầu có hoa văn (thu hoa văn → thu chữ tới sàn → nới tấm nút).
2. Son tô tối `#D0D0D0` (tab nhấn `#B0B0B0`): chữ ≥ 4,5:1, test lấy điểm ảnh thật của atlas.
3. Nút phụ kem riêng (`buttonSecondary`, `recolourBody` lúc nhập); nút tắt mờ 45%.
4. Chữ chân ô lùi vào trong khung (`slotInset`, khung ô 0,36).
5. `underlay` trả handle `PlateArt` (`src/ui/plateArt.ts` thuần + test), đồng bộ mỗi khung trước
   khi vẽ: đặt dưới Graphics, theo ẩn/alpha, bỏ khi Graphics bị hủy hay `clear`; không vá method.
6. Giấy bản đồ 90%; mây mờ 35% trôi trên giấy, chỉ ở tab Bản đồ.
7. Inset ruột thanh đối xứng (`partInsets`).

## Cổng

`pnpm test` · `pnpm typecheck` · `pnpm build` · `pnpm e2e`; ảnh trước/sau `.superpowers/restyle-*.png`
(máy tính 1280×720, điện thoại 915×412, và `?ui=code`).
