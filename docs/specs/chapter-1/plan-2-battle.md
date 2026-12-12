# Chương 1 · Kế hoạch 2/4: Trận đánh chơi được (Phaser) + hình giai đoạn 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chạy `pnpm dev`, vào Sảnh chính (bản đồ màn mở khóa theo thứ tự, Cửa hàng, Doanh trại, chuẩn bị trận), và chơi trọn một trận chương 1 trên điện thoại (màn ngang, cảm ứng) lẫn máy tính (bàn phím), với hình SVG đã có + hình vector code cho phần còn thiếu.

**Architecture:** Phaser 4 chỉ đọc `BattleState` và gửi `Command[]` qua `advance()` (ADR-0001). Mỗi frame: gom lệnh từ input → `advance(state, delta, cmds)` → đồng bộ sprite với `state.units` → xử lý `state.events` (hiệu ứng, thẻ, kết thúc). Hình đi qua một **manifest** (id → file); thiếu file thì dùng hình vector code dựng sẵn (ADR-0002). Chuyển động nhân vật là **"rig nhẹ" theo thủ tục** trên một hình toàn thân (thở, nhún khi đi, lao khi đánh, chớp khi trúng, ngã khi chết) — bảng bộ phận để sau.

**Tech Stack:** Phaser 4 (`phaser`), TypeScript, Vite, Vitest, `@fontsource/baloo-2` + `@fontsource/be-vietnam-pro` (tự host), Playwright (smoke test).

**Spec:** `docs/specs/chapter-1/design.md` (§5.3–5.6, 5.10, 5.12–5.14) · Token: `docs/design-system/duck-paladin/MASTER.md` · Quyết định: ADR-0001, 0002, 0004, 0005.

## Global Constraints

- `src/core/**`, `src/content/**` **không đổi hành vi** (trừ khi task ghi rõ). Mọi luật đi qua API core sẵn có: `createBattle`, `advance`, `buildBattleConfig`, `cardLevelDelta`, `applyCardMidBattle`, `rollCardOffer`, `cardOwnership`, `applyStageResult`, `chooseCard`, `parseSave`, `serialize`, `expectedProfileAt`.
- Code Phaser nằm trong `src/scenes/`, `src/ui/`, `src/art/`, `src/platform/`, `src/main.ts`. Core vẫn qua purity test.
- Màu, chữ, bo góc, viền, bóng **chỉ lấy từ `src/art/tokens.ts`** (sinh từ MASTER.md). Không hex rải rác.
- Vùng bấm ≥ **44×44 px CSS**; skill ★ 52 px; nhãn phím chỉ hiện khi không phải thiết bị cảm ứng.
- Phím: lính `1 2 3 4 5 6 7 8 9 0` · skill chung `J K L` · skill ★ `Space` · di chuyển `A/D` và `←/→` (thả phím = `move 0`) · tạm dừng `Esc/P`.
- Chuỗi hiển thị qua `t()` + `src/i18n/vi.json` (NFR-I18N-01). Không emoji làm icon.
- Game kích thước logic **1280×720**, `Phaser.Scale.FIT`, `CENTER_BOTH`; điện thoại dọc → lớp phủ "Xoay ngang để chơi".
- `prefers-reduced-motion`: tắt rung màn, particle 30%, bỏ parallax.
- Khi `missionComplete` xảy ra: **ngừng gọi `advance`** cho tới khi người chơi chọn thẻ (core không tự dừng).

## Review Focus

1. **Chuyển tab / khóa màn hình** → `visibilitychange` hidden phải tạm dừng (không gọi `advance`), quay lại không "nhảy" trận. Test ở Task 5.
2. **Đa điểm chạm**: giữ ◀ bằng một ngón trong khi chạm ô lính bằng ngón khác — cả hai đều có hiệu lực; thả ◀ thì anh hùng dừng. Test ở Task 6.
3. **Thiếu file hình** cho một id → không vỡ trận, dùng hình code. Test ở Task 2.
4. **Chọn thẻ** → áp đúng một cấp (`cardLevelDelta` + `applyCardMidBattle`), lưu `chooseCard` ngay, rồi chạy tiếp. Test ở Task 7.
5. **Kết thúc trận** → chỉ một lần cộng vàng (`applyStageResult`) dù event `ended` đến cùng frame với event khác. Test ở Task 7.

---

### Task 1: Phaser + font + tokens + cảnh khung

**Files:**
- Modify: `package.json` (thêm `phaser`, `@fontsource/baloo-2`, `@fontsource/be-vietnam-pro`, dev `@playwright/test`; script `"e2e": "playwright test"`), `index.html` (thẻ `<div id="game">`, `<meta viewport ... user-scalable=no>`), `src/main.ts`
- Create: `src/art/tokens.ts`, `src/scenes/BootScene.ts`, `src/scenes/LauncherScene.ts` (rỗng, chỉ tiêu đề), `src/scenes/BattleScene.ts` (rỗng), `src/platform/device.ts`, `src/ui/rotateOverlay.ts`
- Test: `src/art/tokens.test.ts`

**Interfaces:**
- Produces: `TOKENS` (const object: `color.{paper,paperDot,ink,son,sonHi,sonLo,nghe,ngheHi,ngheLo,cham,chamHi,chamLo,luc,lucHi,lucLo,dich,dichHi,dichLo,go,goLo,thep,da,daLo,manaA,manaB}` dạng `0xRRGGBB` và `css` dạng `#RRGGBB`; `font.{display:'Baloo 2', body:'Be Vietnam Pro'}`; `stroke.{main:3, small:2}`; `radius.{cell:8,panel:16,bar:6}`; `touchMin:44`), `isTouch(): boolean`, `prefersReducedMotion(): boolean`, `GAME_W = 1280`, `GAME_H = 720`.

- [ ] Step 1: viết `tokens.test.ts` — mọi hex trong MASTER.md §2 có mặt trong `TOKENS.css` đúng giá trị; `touchMin === 44`.
- [ ] Step 2: chạy test → FAIL.
- [ ] Step 3: `pnpm add phaser @fontsource/baloo-2 @fontsource/be-vietnam-pro` và `pnpm add -D @playwright/test`; viết tokens, scenes khung (Boot nạp font qua `document.fonts.load` rồi vào Launcher), `main.ts` cấu hình Phaser FIT 1280×720, nền `paper`; overlay xoay ngang khi `innerHeight > innerWidth` trên cảm ứng.
- [ ] Step 4: `pnpm test && pnpm typecheck && pnpm build` → PASS; `pnpm dev` mở thấy nền giấy + tiêu đề "Duck Paladin" bằng Baloo 2.
- [ ] Step 5: commit `feat(game): boot phaser with design tokens and fonts`.

### Task 2: Kho hình — manifest, SVG đã có, hình code dự phòng

**Files:**
- Create: `public/art/heroes/*.svg`, `public/art/units/*.svg`, `public/art/enemies/*.svg` (copy từ `D:\Learn\web-app-ecosystem\web-game\web-game-duck-paladin\assets\incoming\` — chỉ các file `*_full.svg`, đổi tên thành `<id>.svg`), `src/art/manifest.ts`, `src/art/placeholder.ts`, `src/art/loadArt.ts`
- Test: `src/art/manifest.test.ts`, `src/art/placeholder.test.ts`

**Interfaces:**
- Produces: `ART_MANIFEST: Record<string, { file: string; facing: 'left' | 'right' }>` (chỉ id có file); `placeholderSvg(id: string, side: 'player' | 'enemy', unitClass: UnitClass | 'hero'): string` (SVG chibi đơn giản theo MASTER: viền mực 3, màu phe, hình đầu+thân+vũ khí theo class); `queueUnitArt(scene: Phaser.Scene, ids: string[]): void` (mỗi id → `scene.load.svg('unit:'+id, url, { width: 256, height: 256 })`, thiếu trong manifest thì nạp data-URI từ `placeholderSvg`); `artFacing(id): 'left' | 'right'`.

**Nhập hình tự động (người dùng sẽ thả thêm hình PNG từ Gemini sau):** thêm `scripts/import-art.ts` + script `"art:import": "tsx scripts/import-art.ts"`: quét `D:\Learn\web-app-ecosystem\web-game\web-game-duck-paladin\assets\incoming\{heroes,units,enemies}\*_full.(svg|png)` (đường dẫn lấy từ biến `ART_INCOMING` trong `.env`, mặc định `../../assets/incoming` tương đối từ worktree; ghi vào `.env.example`), copy thành `public/art/<group>/<id>.<ext>`, và **sinh lại** `src/art/manifest.generated.ts` (id, file, ext, facing mặc định theo phe). PNG nạp bằng `load.image`, SVG bằng `load.svg`. Id không có trong content → bỏ qua và in cảnh báo. Test cho hàm thuần `planImport(fileNames, contentIds)`.

Luật: phe ta phải quay phải, phe địch quay trái khi vẽ — nếu `facing` của file ngược thì sprite `setFlipX(true)`. Hình AI có nền giấy: nếu SVG có `<rect>`/path phủ toàn khung màu nền đầu tiên, `loadArt` gỡ phần tử nền đó trước khi nạp (hàm `stripBackground(svgText): string`, test bằng chuỗi SVG mẫu).

- [ ] Step 1: viết test — manifest chỉ chứa id có trong `content.units`/`content.heroes`; mọi id trong content đều nạp được (manifest hoặc placeholder) *(Review Focus 3)*; `placeholderSvg` trả chuỗi bắt đầu `<svg` và chứa màu `dich` khi side enemy; `stripBackground` gỡ rect nền phủ toàn khung, giữ phần còn lại.
- [ ] Step 2: chạy test → FAIL.
- [ ] Step 3: copy SVG, viết manifest (facing: anh hùng/lính đã có → 'right', quân Ân → 'left'), placeholder, loadArt.
- [ ] Step 4: chạy test + typecheck → PASS.
- [ ] Step 5: commit `feat(art): add art manifest, imported svgs and code placeholders`.

### Task 3: Nền địa hình 2 lớp + biểu tượng skill/item (vector code)

**Files:**
- Create: `src/art/terrain.ts`, `src/art/icons.ts`
- Test: `src/art/terrain.test.ts`, `src/art/icons.test.ts`

**Interfaces:**
- Produces: `terrainLayers(t: TerrainId): { far: string; ground: string }` (2 chuỗi SVG: far 2048×512 nối liền 2 đầu; ground 2048×128 — theo bảng nền ở `docs/art/prompt-pack.md` §5, phong cách Đông Hồ: viền mực, màu token); `iconSvg(id: string): string` cho 8 skill + 6 item (`docs/art/prompt-pack.md` §6), 128×128, khung tròn mực, nền giấy.

- [ ] Step 1: test — mỗi `TerrainId` dùng trong `content.stages` có far+ground hợp lệ (bắt đầu `<svg`, đúng width/height); mỗi skill/item id trong content có icon; không chuỗi nào chứa ký tự emoji.
- [ ] Step 2: FAIL → Step 3: hiện thực → Step 4: PASS.
- [ ] Step 5: commit `feat(art): draw terrain layers and skill/item icons as vector`.

### Task 4: Màn khởi động (Launcher) — chọn màn, anh hùng, độ khó, hồ sơ

**Files:**
- Create: `src/platform/storage.ts`, `src/ui/launcher.ts` (vẽ UI), sửa `src/scenes/LauncherScene.ts`
- Test: `src/platform/storage.test.ts`, `src/ui/launcherModel.test.ts` (+ `src/ui/launcherModel.ts`)

**Interfaces:**
- Produces: `localSaveStorage(key = 'duck-paladin.save'): SaveStorage` (bắt lỗi khi localStorage bị chặn → load trả null, save im lặng, cờ `available=false`); `loadProfile(c): { profile; status }` (`parseSave`; status `corrupt`/`tooNew` → **sao lưu chuỗi gốc** vào key `…backup` trước khi ghi); `saveProfile(p)`; `LauncherModel` thuần: `{ stageIndex 1..10, heroId, difficulty, preset: 'save' | 'expected' }` + `launcherOptions(profile, content)` (anh hùng chọn được = đã sở hữu; preset 'expected' dùng `expectedProfileAt(content, stageIndex)` để chơi thử màn khó mà không cần cày).
- Màn hình: khung giấy, tiêu đề Baloo 2, 3 hàng chọn (Màn 1–10 kèm biểu tượng địa hình, Anh hùng, Độ khó), công tắc "Hồ sơ thử nghiệm (đủ mạnh cho màn này)", nút lớn "Vào trận". Phím: ←/→ đổi màn, Enter vào trận.

- [ ] Step 1: test storage (bị chặn không ném lỗi; corrupt → có backup) và model (anh hùng chưa sở hữu không chọn được; preset expected trả profile có level > 1 ở màn 6).
- [ ] Step 2: FAIL → Step 3: hiện thực → Step 4: PASS + `pnpm dev` thấy launcher.
- [ ] Step 5: commit `feat(game): add launcher with stage, hero, difficulty and test profile`.

### Task 5: BattleScene — vòng lặp, thế giới, camera, nền

**Files:**
- Create: `src/scenes/battle/loop.ts`, `src/scenes/battle/world.ts`, `src/scenes/battle/unitView.ts`, `src/scenes/battle/fx.ts`; sửa `src/scenes/BattleScene.ts`
- Test: `src/scenes/battle/loop.test.ts` (chỉ phần thuần)

**Interfaces:**
- Consumes: `buildBattleConfig`, `createBattle`, `advance`, art (Task 2–3).
- Produces: `BattleLoop` thuần: `createLoop(state): { tick(deltaMs: number, commands: Command[]): BattleEvent[]; pause(reason: 'menu'|'card'|'hidden'): void; resume(reason): void; paused: boolean }` — khi có bất kỳ lý do pause nào thì `tick` không gọi `advance`; trả events của lần `advance`. `UnitView` (container: sprite + bóng + thanh máu nhỏ) với `syncFrom(c: Combatant)`, `playAttack()`, `playHit()`, `playDeath(onDone)`, idle/walk thủ tục (thở 1,2 s; nhún theo tốc độ); hero có viền focus `ngheHi`.
- Thế giới: px = `x * PX_PER_UNIT` với `PX_PER_UNIT = 1` (stage.length 2400–3200 px ≈ 2–2,5 màn hình 1280); mặt đất ở y = 720 − panel(173) − 8. Nhà hai đầu (vẽ code: cổng làng đỏ son phe ta, trại tím phe địch), kết giới = màn sáng tím mờ dọc tại `barrierX` khi `barrierUp`, vỡ thành mảnh khi `barrierDown`. Nền far parallax 0.3, ground 1.0. Camera `setBounds(0,0,length,720)`, `startFollow(hero, false, 0.1, 0.1)`.

- [ ] Step 1: test `createLoop` — pause('hidden') thì tick không đổi `state.nowMs` *(Review Focus 1)*; resume rồi tick thì có tiến; nhiều lý do pause chồng nhau chỉ resume khi hết cả.
- [ ] Step 2: FAIL → Step 3: hiện thực (gắn `document.visibilitychange` → pause/resume 'hidden'). → Step 4: PASS + `pnpm dev` vào trận thấy hai nhà, nền, anh hùng, quái tự ra và đánh nhau.
- [ ] Step 5: commit `feat(game): render battle world with camera, parallax and unit views`.

### Task 6: HUD + thanh điều khiển + input cảm ứng/phím

**Files:**
- Create: `src/ui/hud/topBar.ts`, `src/ui/hud/minimap.ts`, `src/ui/hud/controlPanel.ts`, `src/ui/hud/hudModel.ts`, `src/scenes/battle/input.ts`
- Test: `src/ui/hud/hudModel.test.ts`, `src/scenes/battle/input.test.ts`

**Interfaces:**
- Produces: `hudModel(state): { baseHp: {player: number; enemy: number} (0..1); round: string; enemyEnergy: number; unitEnergy: number; skillEnergy: number; units: { rosterIndex; unitId; cost; cooldown01; affordable; star; key?: string }[]; skills: { slot: 0|1|2|'sig'; skillId|null; cost; cooldown01; affordable; key: string }[]; terrainBuff: string | null; mission: { text: string; progress: string } | null; edgeAlert: boolean }` (thuần, test được). `InputMapper`: `keyDown(code)`, `keyUp(code)`, `pointer(id, action)`, `drain(): Command[]` — giữ trạng thái hướng theo **từng nguồn** (phím trái, phím phải, nút ◀, nút ▶) và phát `move` theo tổng hợp; lệnh summon/cast phát một lần mỗi lần nhấn.
- Bố cục theo HUD v4 + MASTER §6: thanh gỗ đáy cao 173 px, ◀ ▶ · dãy ô lính (chân dung thu nhỏ từ texture unit + dải giá; ★ nền nghệ; hồi chiêu phủ ink 60% từ trên; thiếu năng lượng xám) · nút skill tròn (icon Task 3). Trên: tạm dừng · máu nhà ta · "Round 2/4" · máu nhà địch · năng lượng máy; minimap ngay dưới (chạm-giữ để nhìn nhanh, thả → về anh hùng); nhãn địa hình + buff; góc phải nhiệm vụ. Mép trái nhấp nháy đỏ khi nhà ta khuất và bị đánh (`baseHit` player). Nhãn phím chỉ khi `!isTouch()`. Nhiều lính hơn chỗ → vuốt ngang dãy ô.

- [ ] Step 1: test `hudModel` (affordable/cooldown đúng; key '1'..'0' cho 10 ô đầu, ô 11+ không key; skill slot ★ key 'Space') và `InputMapper` *(Review Focus 2)*: giữ nút ◀ (pointer 1) + chạm ô lính (pointer 2) → drain có `move -1` và `summon`; thả ◀ → `move 0`; giữ A rồi nhấn D rồi thả A → hướng +1.
- [ ] Step 2: FAIL → Step 3: hiện thực → Step 4: PASS + `pnpm dev` chơi được bằng phím và chuột; DevTools mô phỏng điện thoại chạm được.
- [ ] Step 5: commit `feat(game): add hud, control panel and touch/keyboard input`.

### Task 7: Thẻ nâng cấp giữa trận, tạm dừng, kết quả

**Files:**
- Create: `src/ui/cardPick.ts`, `src/ui/pauseMenu.ts`, `src/ui/resultPanel.ts`, `src/scenes/battle/session.ts`
- Test: `src/scenes/battle/session.test.ts`

**Interfaces:**
- Produces: `BattleSession` thuần bao quanh loop + profile: `onEvents(events)` → khi `missionComplete`: `pause('card')`, `offer = rollCardOffer(uiRng, content, cardOwnership(profile, content))` (rng riêng của UI, seed từ battle seed + 1, để không đụng `state.rng`); `pick(cardId)` → `profile = chooseCard(...)`, `applyCardMidBattle(state, …cardLevelDelta(content, cardId, oldLevel))`, `saveProfile`, `resume('card')`; offer rỗng → cộng `CARD_FALLBACK_GOLD × stage.index` và resume; khi `ended` → **đúng một lần** `applyStageResult(..., goldGainPct(cfg.mods))`, `saveProfile`, trả `{ result, gold, drop }`.
- UI: bảng chọn thẻ như mockup v3 (pips cấp, mức tăng mỗi cấp, hiệu ứng tối đa; tên/mô tả qua `t()` — thêm khóa mô tả thẻ vào `vi.json` nếu thiếu); menu tạm dừng (Tiếp tục / Chơi lại / Về màn chọn); bảng kết quả (Thắng/Thua, vàng nhận, đồ rơi, nút Chơi lại / Màn tiếp / Về).

- [ ] Step 1: test session *(Review Focus 4, 5)*: missionComplete → paused & offer ≤3; pick → cấp thẻ +1, stats anh hùng bằng trận mới dựng với cấp mới, đã gọi save; hai event `ended` cùng lô → vàng cộng một lần; offer rỗng → vàng dự phòng.
- [ ] Step 2: FAIL → Step 3: hiện thực → Step 4: PASS + chơi thử tới khi có thẻ và kết thúc trận.
- [ ] Step 5: commit `feat(game): add mid-battle card pick, pause menu and result panel`.

### Task 8: Smoke e2e + tài liệu chạy

**Files:**
- Create: `playwright.config.ts` (webServer `pnpm dev --port 5410`, project Desktop Chrome + Pixel 7 landscape), `e2e/battle.smoke.spec.ts`
- Modify: `README.md` (mục chạy thử: `pnpm install`, `pnpm dev`, phím điều khiển), `docs/04-state/backlog.md` §Đang làm, `docs/03-design/architecture.md` (luồng frame Phaser ↔ core)

- [ ] Step 1: viết smoke: mở trang → canvas hiện; launcher Enter → vào trận; nhấn `1` → sau 1 s `window.__duck?.state.units` có lính phe ta (expose `window.__duck` chỉ khi `import.meta.env.DEV`); nhấn `Esc` → menu tạm dừng hiện; trên Pixel 7 landscape chạm ô lính đầu tiên → có lính.
- [ ] Step 2: `pnpm exec playwright install chromium` rồi `pnpm e2e` → PASS (sửa cho tới khi xanh).
- [ ] Step 3: `pnpm test && pnpm typecheck && pnpm build` → PASS.
- [ ] Step 4: commit `test(e2e): smoke-test launcher, battle and controls` và `docs: how to run and play locally`.

### Task 9: Sảnh chính — bản đồ mở khóa theo thứ tự, chuẩn bị trận

**Files:**
- Create: `src/ui/hub/hubModel.ts`, `src/ui/hub/stageMap.ts`, `src/ui/hub/prepPanel.ts`, `src/scenes/HubScene.ts`
- Modify: `src/scenes/LauncherScene.ts` (chỉ còn là màn tiêu đề → "Vào game" mở Hub), `src/main.ts` (đăng ký HubScene), `src/scenes/battle/session.ts` (kết thúc trận → về Hub, màn vừa thắng mở màn sau)
- Test: `src/ui/hub/hubModel.test.ts`

**Interfaces:**
- Produces: `stageUnlocked(profile, content, stageIndex): boolean` (màn 1 luôn mở; màn n mở khi `profile.stages[c1s(n-1)]` có giá trị — thắng ở bất kỳ độ khó nào, spec 5.7); `hubTabs = ['map','shop','barracks','prep']`; `prepModel(profile, content, heroId)` → anh hùng sở hữu, 3 ô skill + 2 ô item hiện tại, danh sách gear có thể gắn (dùng `equip` của core, hiển thị lỗi `invalid` như "skill này đã gắn ở ô khác").
- Bản đồ chương: 10 nút màn theo đường đi ngang, biểu tượng địa hình, dấu đã thắng + độ khó cao nhất, màn khóa có ổ khóa và không bấm được. Chọn màn → bảng chuẩn bị (anh hùng, skill, item, độ khó) → "Vào trận".
- "Hồ sơ thử nghiệm" (preset expected) **chỉ hiện khi `import.meta.env.DEV`**; bản build không có.
- Thanh trên Hub: vàng hiện có (Baloo 2, số tabular), các tab Bản đồ / Cửa hàng / Doanh trại.

- [ ] Step 1: test `stageUnlocked` (hồ sơ mới: chỉ màn 1; thắng màn 1 easy → màn 2 mở; màn 3 vẫn khóa), `prepModel` (equip qua core; skill trùng bị từ chối hiển thị lỗi).
- [ ] Step 2: FAIL → Step 3: hiện thực → Step 4: PASS + `pnpm dev`: hồ sơ mới chỉ vào được màn 1; thắng (dùng hồ sơ thử nghiệm ở dev nếu cần) → màn 2 mở và lưu sau khi tải lại trang.
- [ ] Step 5: commit `feat(game): add hub with sequential stage unlock and battle prep`.

### Task 10: Cửa hàng + Doanh trại

**Files:**
- Create: `src/ui/hub/shopPanel.ts`, `src/ui/hub/barracksPanel.ts`, `src/ui/hub/shopModel.ts`
- Test: `src/ui/hub/shopModel.test.ts`

**Interfaces:**
- Consumes: core `buyHero`, `unlockUnit`, `buyGear`, `levelHero`, `levelUnit`, `levelPrice`, `saveProfile` (Task 4).
- Produces: `shopModel(profile, content)` → mục `heroes` (giá, đã sở hữu), `units` (lính chung: giá mở khóa / đã mở), `skills` + `items` (giá, mua sẵn +0; skill ★ không bán — core từ chối), mỗi mục `{ id, price, state: 'buy'|'owned'|'locked'|'poor', shortBy?: number }`; `barracksModel(profile, content)` → anh hùng + lính đã sở hữu với `{ level, nextPrice, maxed, statsNow, statsNext }` (chỉ số qua `resolveStats` với level hiện tại và kế tiếp).
- UI: lưới thẻ hình (chân dung từ texture unit/hero, icon Task 3 cho skill/item) + giá; nút Mua/Nâng cấp ≥44 px; thiếu vàng → nút xám + "Còn thiếu X". Mỗi giao dịch: gọi core → nếu `ok` lưu ngay (`saveProfile`) và cập nhật vàng; nếu lỗi hiện thông báo theo `reason`. Chống bấm hai lần: khóa nút trong lúc xử lý (core đã thuần, nhưng UI không được gọi hai lần cho một chạm).
- Lò rèn (cường hóa) **chưa làm** ở kế hoạch này — ghi vào backlog.

- [ ] Step 1: test `shopModel` (hồ sơ mới: Dân binh owned, lính khác 'buy'/'poor' theo vàng; Sơn Tinh 'poor' khi thiếu vàng với `shortBy` đúng; skill ★ không có trong danh sách) và `barracksModel` (nextPrice = levelPrice; level 20 → maxed; statsNext > statsNow).
- [ ] Step 2: FAIL → Step 3: hiện thực → Step 4: PASS + `pnpm dev`: thắng một màn có vàng → mua lính, nâng level, thấy lính mạnh hơn trong trận sau.
- [ ] Step 5: commit `feat(game): add shop and barracks`.
