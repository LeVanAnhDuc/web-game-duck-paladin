# ui-popover-tiers — kế hoạch

Nhánh `feat/ui-popover-tiers`. Chỉ code UI; không đổi luật core, dữ liệu, cân bằng.

## Commit 1 — `feat(ui): skill/item popover, tier colours and barracks filter`

1. TDD `src/ui/tiers.ts`: `gearTier`, `unitTier`, `TIER_STYLE`, `tierStyle`, `contrastRatio`;
   token bậc trong `tokens.ts` + `tokens.test.ts`; MASTER §2b.
2. TDD `src/ui/gearInfo.ts`: `describeGear`, `skillEffectText` (cửa hàng dùng lại).
3. TDD `src/ui/popoverModel.ts`: `placePopover`, `pressOutcome`, `LONG_PRESS_MS`.
4. `src/ui/popover.ts`: `Popover.for(scene)`, `bindInfo(zone, info, {onTap, onMouseDown})`.
5. `widgets.ts`: `tierPlate`, `plusBadge` (chuyển từ forgePanel), `tap(..., info?)`.
6. Panel: shop, barracks (+ lọc, TDD `filterBarracks` / `pickInList`), prep, forge; HUD ô lính
   (`HudUnitCell.tier`, TDD) và nút kỹ năng (`skillInfo`).
7. e2e `popover.spec.ts` (rê ở cửa hàng, lò rèn; lọc doanh trại), `popover.mobile.spec.ts`
   (giữ ở lò rèn không chọn món, chạm chỗ khác đóng).
8. Docs: design, plan, scope FR-40..42, README, ADR-0010.

## Commit 2 — `feat(ui): scroll long lists vertically`

1. TDD `src/ui/scrollModel.ts`: `clampScroll`, `inertiaStep`, `isDrag`, `keepInView`, `thumb`.
2. `src/ui/hub/scrollList.ts`: khung mặt nạ, bánh xe, kéo + quán tính, thanh cuộn, `guard` cho
   chạm, ẩn/tắt vùng chạm ngoài khung (để `__duckUi` chỉ thấy ô nhìn được).
3. Thay phân trang ở forge, barracks, shop, prep bằng `ScrollList`; vị trí cuộn trong UI state.
4. e2e `scroll.spec.ts` (bánh xe ở Lò rèn và Doanh trại làm ô dưới hiện ra và chạm được).
5. Docs: FR-43, ADR-0011, MASTER §6 thanh cuộn, README.

## Cổng

`pnpm test` · `pnpm typecheck` · `pnpm build` · `pnpm e2e`; ảnh `.superpowers/ui-*.png`.
