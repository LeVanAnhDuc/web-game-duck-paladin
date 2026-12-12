# Chương 1 · Polish: hoạt ảnh xương thật, hiệu ứng, tốc độ, Lò rèn

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Lính và tướng chuyển động thật (bước chân, vung vũ khí) bằng rig ghép từ bảng bộ phận AI; skill có hiệu ứng riêng; tên bay và vệt chém; lính đi nhanh hơn; Lò rèn cường hóa trong Sảnh chính.

**Người dùng đã quyết (2026-12-12):** phương án B — vẽ bảng bộ phận tách rời bằng Gemini (qua Chrome của người dùng) rồi dựng xương; tốc độ nhanh hơn; hiệu ứng skill; hoạt ảnh đánh và đi cho lính và tướng; làm Lò rèn (FR-21).

**Spec:** `docs/specs/chapter-1/design.md` (§5.11a Lò rèn, §5.14 hình) · ADR-0002 (lớp hình thay được) · MASTER.md §7 (chuyển động) · plan 2 (`docs/specs/chapter-1/plan-2-battle.md`) là nền.

## Global Constraints

- Core luật chơi (`src/core/**`) không đổi hành vi, trừ: hằng số tốc độ/cân bằng trong `balance.ts` và dữ liệu `src/content/**` (Task 4).
- Thiếu bảng bộ phận cho một id → dùng hình toàn thân + "rig-lite" hiện có (không vỡ trận). Hình mới vào qua `pnpm art:import` (không sửa tay `public/art`).
- `prefers-reduced-motion`: giảm particle 30%, không rung màn, giữ chuyển động gameplay.
- Mọi màu từ `TOKENS`, chữ qua `t()`, nút ≥ `minTouchLogical`, chữ ≥ sàn 12 px CSS (helper đã có).
- 60 fps mục tiêu với ~60 đơn vị; không cấp phát lớn mỗi frame trong rig/FX (tái dùng object/pool).

## Định dạng bảng bộ phận (hợp đồng giữa ảnh AI và code)

PNG nền trắng, lưới **4 cột × 3 hàng** ô vuông bằng nhau (Gemini trả 1152×864 → ô 288×288), có thể có đường kẻ lưới xám nhạt. File: `assets/incoming/parts/<id>_parts.png`.

| Mẫu | Hàng 1 | Hàng 2 | Hàng 3 |
| --- | --- | --- | --- |
| `humanoid` | head · torso · accessory (áo choàng/khiên/giỏ/trống; có thể trống) · weapon | upperArmFront · forearmFront · upperArmBack · forearmBack | thighFront · shinFront · thighBack · shinBack |
| `quadruped` | body · head · tail · accessory (yên/giáp; có thể trống) | frontUpperNear · frontLowerNear · frontUpperFar · frontLowerFar | backUpperNear · backLowerNear · backUpperFar · backLowerFar |
| `chariot` | horseBody · horseHead · chariotBody · wheel | driverTorso · driverHead · driverArm · weapon(banner/spear) | horseLegFrontNear · horseLegFrontFar · horseLegBackNear · horseLegBackFar |

Tay/chân vẽ thẳng đứng, đầu khớp ở trên. Mẫu nào dùng cho id nào: `src/art/rig/templates.ts` (`RIG_TEMPLATE: Record<id, 'humanoid'|'quadruped'|'chariot'>`): ngua_sat, voi_chin_nga, an_thuchien → quadruped; an_chienxa → chariot; còn lại humanoid.

---

### Task 1: Cắt bảng bộ phận khi nhập hình

**Files:** Create `src/art/rig/slice.ts` (thuần), `src/art/rig/templates.ts`; Modify `scripts/import-art.ts`, `src/art/importPlan.ts`, manifest generator. Test: `src/art/rig/slice.test.ts`, import tests.

- Nhập thêm nhóm `parts`: `<id>_parts.png` → cắt 12 ô theo lưới → mỗi ô: xóa nền bằng **flood-fill từ mép ô** (pixel gần trắng `> 235` và đường lưới xám nhạt), giữ nguyên vùng sáng nằm bên trong viền mực (ống tay màu kem không bị xóa) → cắt sát (trim) + đệm 4 px → ghi `public/art/parts/<id>/<part>.png` + `public/art/parts/<id>/rig.json` (`{ template, parts: { name: { w, h, anchor:[ax,ay] } } }`; anchor mặc định: tay/chân = giữa-trên; head = giữa-dưới; torso = giữa; weapon = 0.25 chiều dài từ đầu cầm; body thú = giữa).
- Ô trống (gần như toàn trắng) → bỏ qua phần đó.
- Thư viện ảnh: dùng `pngjs` (thuần JS, devDependency) để đọc/ghi PNG trong script; không thêm native deps.
- Manifest sinh thêm `RIG_MANIFEST: Record<id, { template; parts: Record<string,{file,w,h,anchor}> }>`.
- [ ] Test thuần trên ảnh tổng hợp nhỏ (tạo bằng pngjs trong test): flood-fill không ăn vùng trắng bị viền bao; ô trống bị bỏ; trim đúng; anchor đúng.
- [ ] Chạy `pnpm art:import` với `giong_parts.png` đã có → kiểm ảnh ra bằng mắt (ghép thử trong `art:preview`).
- [ ] Commit `feat(art): slice AI part sheets into rig parts on import`.

### Task 2: Rig runtime + hoạt ảnh

**Files:** Create `src/scenes/battle/rig/skeleton.ts` (thuần: định nghĩa xương theo mẫu, vị trí khớp tương đối theo kích thước bộ phận), `src/scenes/battle/rig/poses.ts` (thuần: `pose(template, clip, t01, params) → Record<bone, {x,y,rot}>` cho clip `idle`, `walk`, `attack`, `hit`, `die`), `src/scenes/battle/rig/RigView.ts` (Phaser container các Image theo thứ tự vẽ: tay/chân phía sau → thân → đầu → tay/chân phía trước → vũ khí); Modify `unitView.ts` (dùng RigView khi có `RIG_MANIFEST[id]`, ngược lại rig-lite cũ). Test: `poses.test.ts`, `skeleton.test.ts`.

- **Đi (humanoid):** chu kỳ bước ~0,5 s ở tốc độ chuẩn (tỉ lệ theo speed); đùi trước/sau xoay ±28°, cẳng chân gập 0…35° lệch pha; thân nhún 3 px mỗi bước; tay vung ngược pha chân ±18°.
- **Đánh theo vũ khí** (`attackStyle` suy từ unitClass/ability: `thrust` giáo/đâm, `slash` kiếm/rìu/tre, `bow` cung, `staff` phép/gậy, `drum` trống, `heal` thầy lang, `bite` thú, `ram` chiến xa/voi): chu kỳ = `atkIntervalMs` (tối đa 600 ms phần động), có pha lấy đà – ra đòn – thu về; khung "trúng" khớp thời điểm core gây sát thương (phát hiện bằng diff đã có).
- **Thú bốn chân:** dáng đi chéo (trước-gần với sau-xa cùng pha), đầu gật nhẹ, đuôi đung đưa; `ram`/`bite` = lao đầu tới.
- **Chiến xa:** bánh xe quay theo quãng đường, ngựa chạy như quadruped, người lái lắc nhẹ, ra đòn = giáo đâm.
- **Trúng đòn:** giật lùi 6 px + chớp trắng; **ngã:** xoay đổ + mờ dần; **idle:** thở.
- Hướng: phe địch lật X cả rig. Tỉ lệ: khớp chiều cao rig với chiều cao hình toàn thân hiện tại (`unitFit`).
- [ ] Test thuần: góc khớp nằm trong biên; walk tuần hoàn (t=0 ≈ t=1); attack có đúng một pha "hit" tại tỉ lệ cấu hình; chân trước/sau ngược pha.
- [ ] Playwright: ảnh chụp Gióng đang đi và đang đánh (dùng `__duck`), sửa chỗ khớp lệch.
- [ ] Commit `feat(game): skeletal rig animation for parts-based units`.

### Task 3: Hiệu ứng skill, đạn, va chạm

**Files:** Create `src/scenes/battle/fx/skillFx.ts`, `projectiles.ts`, `impact.ts` (+ pool); Modify `fx.ts`, `BattleScene.ts` (lắng nghe `skillCast`, phát hiện đòn đánh). Test: phần thuần (quỹ đạo tên, lựa chọn FX theo skill id).

- Mỗi skill một hiệu ứng (đồ họa vẽ code theo token, viền mực): `nho_tre` cây tre quét vòng cung + lá tre văng; `doi_non` vách đá trồi + bụi; `hoi_mau` lá thuốc xanh bay lên trên đồng minh; `mua_ten` mưa tên rơi; `khien` vòng chắn vàng quanh đồng minh (kéo dài theo thời lượng); `com_nam` hạt cơm bay về thanh năng lượng; `sam_set` tia chớp + rung màn ≤6 px; `trong_tran` sóng âm + vệt gió sau lưng lính được tăng tốc.
- Cung thủ (cả hai phe) bắn **tên bay** theo đường cong tới mục tiêu, cắm/biến mất khi trúng; phù thủy Ân bắn quả cầu khói tím; vệt chém hình cung cho `slash`; tia lửa nhỏ khi trúng; số sát thương nổi (tùy chọn, tắt mặc định).
- [ ] Commit `feat(game): skill effects, projectiles and hit sparks`.

### Task 4: Nhanh hơn + cân bằng lại

- Tăng tốc di chuyển lính, quái và anh hùng khoảng **×1,6** (dữ liệu `src/content/**` hoặc một hệ số `MOVE_SPEED_MUL` trong `balance.ts`), giữ thứ tự tương đối. Chạy `pnpm sim` 100 seed; chỉnh **chỉ dữ liệu** để các test băng tỷ lệ thắng (Dễ 85–97 · Thường 60–80 · Khó 25–50) vẫn xanh; cập nhật `docs/specs/chapter-1/balance-sim.md`.
- [ ] Commit `feat(content): faster units with rebalanced chapter 1`.

### Task 5: Lò rèn

**Files:** Create `src/ui/hub/forgePanel.ts`, `src/ui/hub/forgeModel.ts` (thuần); Modify `HubScene` (tab "Lò rèn"), `vi.json`. Test: `forgeModel.test.ts`.

- Dùng core `previewEnhance` / `enhance` (FR-21, spec §5.11a). Màn: chọn món (skill/item không phải ★) → ô mục tiêu + 5 ô nguyên liệu (chọn từ kho, không cho món đang đeo hoặc chính nó) → thanh tỷ lệ (fill), % thành công, giá vàng → nút "Rèn". Kết quả: thành công = hiệu ứng tia lửa + "+N"; thất bại = "Thất bại — giữ nguyên cấp" + nguyên liệu mất. Lưu qua `ctx.commit`. Chống bấm hai lần. RNG cho rèn: `createRng(Date.now())` ở UI (không lưu vào save).
- Hiển thị cấp `+N` trên icon gear ở Cửa hàng/Chuẩn bị/Lò rèn.
- [ ] Commit `feat(game): add forge enhancement screen`.

### Task 6: Kiểm thử + tài liệu

- e2e: thêm bước rèn 1 lần (DEV: tặng gear qua localStorage) và kiểm tra có `RigView` khi Gióng ra trận. Cập nhật README (hình bộ phận: `assets/incoming/parts/<id>_parts.png` + `pnpm art:import`), `docs/art/agent-brief.md` (mẫu câu lệnh bảng bộ phận 3 loại), backlog.
- [ ] Commit `test(e2e): forge and rig smoke` + `docs: part sheets and forge`.
