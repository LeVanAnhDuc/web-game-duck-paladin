# Đợt thẻ năng lượng và hồi chiêu (cards-wave): kế hoạch

> **Thiết kế:** [`design.md`](design.md) · **Liên quan:** FR-27 · FR-28 · FR-29 · ADR-0008
> **Nhánh:** `feat/cards-energy-cooldown` · worktree `.worktrees/cards-wave`

Mỗi task viết test trước (đỏ), rồi code cho xanh. Cổng cuối: `pnpm test`, `pnpm typecheck`,
`pnpm build`, `pnpm e2e`.

## Task 1 · Lõi: đường cong cấp thẻ

- `src/core/types.ts`: `CardCurve`, `CardDef.curve?`.
- `src/core/cards.ts`: `cardLevelPct(def, level)`; `cardModifiers` và `cardLevelDelta` dùng nó.
- Test (`cards.test.ts`): +3%/+1,5% ra 30% / 45%, −2%/−1% ra −20% / −30%, kẹp ở cấp tối đa,
  tổng các bước `cardLevelDelta` bằng `cardModifiers` (bất biến 7).

## Task 2 · Lõi: hồi chiêu và hồi năng lượng

- `src/core/types.ts`: stat `unitCooldown`, `skillCooldown`.
- `src/core/balance.ts`: `COOLDOWN_MIN_MUL = 0.5`.
- `src/core/battle/state.ts`: `summonCooldownMs`, `skillCooldownMs`; `step.summon` và
  `castSkill` dùng chúng.
- Test (`skills.test.ts`, `cards.test.ts`): rút ngắn lần triệu / tung kế tiếp, không đụng hồi
  chiêu đang chạy, sàn 0.5, chỉ đích `economy` đúng stat được tính; thẻ hồi năng lượng cộng
  chung tổng với item.
- `src/ui/hud/hudModel.ts`: vòng hồi chiêu đo theo hồi chiêu đã rút ngắn (test).

## Task 3 · Nội dung và chữ

- `src/content/chapter1/cards.ts`: 4 thẻ mới, `card_gold` lên cấp 20; bỏ `card_unit_energy` /
  `card_skill_energy` (gộp vào thẻ mới, review ruling b).
- `src/i18n/vi.json`: tên thẻ, tên stat, `ui.card.value` / `ui.card.valueMax`.
- `src/content/content.test.ts`: 32 thẻ; chỉ 5 thẻ cấp 20, đều đường cong cấp 10, bước sau
  bằng nửa bước trước; một thẻ mỗi thanh / hồi chiêu, thưởng tối đa không là stat hồi năng lượng hay hồi chiêu.

## Task 4 · Mô tả và biểu tượng thẻ

- `src/ui/cardText.ts`: `CardText.value` (hiện tại → sau, "(tối đa)"), `CARD_GLYPHS`, glyph
  riêng cho 4 thẻ mới. `src/art/icons.ts`: 4 glyph. `src/ui/cardPick.ts`: dòng giá trị.
- Test: `cardText.test.ts`, `icons.test.ts`.

## Task 5 · Save v3

- `src/core/profile.ts`: `SAVE_VERSION = 3`. `src/core/save.ts`: `MIGRATIONS[2]` (v2 có từ đợt settings-drops-river, ADR-0007).
- Test (`save.test.ts`): bảng đổi cấp, không thẻ nào mất tổng giá trị (mọi stat, kể cả thưởng),
  thẻ cấp 0 bị bỏ, v2 → `migrated`, v1 → v2 → v3,
  v4 → `tooNew`, giá trị hỏng vẫn `corrupt`, v3 → `ok`.

## Task 6 · Mô phỏng và cân bằng

- `src/sim/expectedProfile.ts`: `botCardPick` chọn từ `rollCardOffer` có seed theo `CARD_VALUE`.
- Tách tác động: bot giá trị không có thẻ mới ở hệ số quái cũ, và bot chọn ngẫu nhiên.
- `pnpm sim` 100 seed, chỉnh **chỉ dữ liệu** cho test dải xanh, ghi "Lần 4" trong
  `docs/specs/chapter-1/balance-sim.md`.

## Task 7 · Nhìn bằng mắt và tài liệu

- Playwright MCP trên `pnpm dev`: ảnh bảng chọn thẻ có thẻ mới (hiện tại → sau) và một thẻ
  cấp 15, lưu `.superpowers/cards-*.png` (gitignored).
- `scope.md` FR-27…29, `invariants.md` #9, ADR-0008, `README.md` ## Features, `backlog.md`.
