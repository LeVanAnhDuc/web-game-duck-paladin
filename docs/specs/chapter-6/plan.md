# Chương 6 · Lý Thường Kiệt — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship chapter 6 (Lý Thường Kiệt · Lê Hoàn vs the Song armies) with two new mechanics (weaken, skill stun), number-only chapter tabs, and the enemy level cap held at 30 by compressing chapters 4–5 and rebalancing them. Placeholder art; the real Gemini art comes later.

**Architecture:**
- Two optional fields in `src/core/battle`: `weaken` effect kind and `damage.stun`. When they are absent, chapters 1–5 stay tick-identical.
- Chapter 6 data lives in `src/content/chapter6/`, wired through `src/content/index.ts`.
- New ids have no art file, so `src/art/placeholder.ts` draws them automatically. No art import and no `RIG_MANIFEST` entries in this plan.
- Chapter 4–5 levels move to the design §5 curve, then those chapters are re-tuned on the balance gate.

**Tech Stack:** TypeScript, Phaser 4, Vite 8, Vitest, Playwright, pnpm 10.

**Spec:** `docs/specs/chapter-6/design.md` (approved 2026-12-21). Model plan: `docs/specs/chapters-4-5/plan.md`. ADR-0012 · ADR-0015 · ADR-0016.

## Global Constraints

- Work in `.worktrees/chapter-6` on `feat/chapter-6`. Never commit to `main`, never push.
- Read `docs/03-design/invariants.md` before touching code:
  - #1 rng order: no new random draw anywhere;
  - #2 tick order in `step`;
  - #5 core/content purity;
  - #6 numbers only in `src/content/` or `src/core/balance.ts` (bot constants stay in `BOT`);
  - #10 run the balance gate after touching content, balance or sim;
  - #11 stages by campaign position;
  - #12 enemy level via `enemyLevelFor`;
  - #13 damage via `dealDamage`.
- Every display string goes through `src/i18n/vi.json` (NFR-I18N-01).
- Commits: identifiers and messages in English, Conventional Commits, bodies explain why. End each commit with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Edits: files are often CRLF and hold Vietnamese text. Use the Edit tool or UTF-8 scripts that keep line endings. Never use PowerShell `Get-Content`/`Set-Content` on them.
- Commands:
  - `pnpm test`, `pnpm typecheck`, `pnpm e2e`, `pnpm sim 200 --chapter N`.
  - `pnpm test:balance` takes about 50 min. Iterate with `pnpm sim` and run the gate on a file filter (`pnpm test:balance chapter6`). Run the full gate once at the end of Task 5 only.
- **`LEVEL.max` stays 30.** Normal enemy level is never above 30. Save gets no new version.
- Enemy level rule (ADR-0015, `src/content/levels.test.ts`): non-decreasing; first(N+1) ∈ [mid(N) − 1, mid(N) + 1], > first(N), ≤ last(N).
- Chapter 1–3 data is never changed.
- **Chapter 1 stop rule (owner):** if any chapter 1 cell leaves its band, stop and report.
- Balance bands: Easy 0.85–0.97 · Normal 0.60–0.80 · Hard 0.25–0.50, 0 timeouts, seeds 1..200.
- Hero floors, Normal ≥ 0.45:
  - Hai Bà Trưng `c2s1/5/10`;
  - Lý Bí `c3s1/5/10`;
  - Ngô Quyền `c4s1/5/10`;
  - Quang Trung `c5s1/5/10`;
  - **Lý Thường Kiệt `c6s1/5/10`**.
- Owner ruling, chapters 4–5: every chapter has a ranged enemy in the pool of every stage, from stage 1.
- Enemy names follow the textbook ("quân Tống"). The boss is named by rank, not by a real person's name.
- Browser and look checks are done by the controller (Playwright screenshots), not by implementers.

## Review Focus

1. A foe already weakened and hit by a weaker or shorter weaken keeps the stronger pct and the longer time. When weaken runs out, the foe's damage is exactly its unweakened damage, with no float drift. Test in Task 1.
2. Skill stun never reaches the player's hero or a wall. A boss is stunned for at most `ms / 2`. A foe that dies from the same blow does not throw. Test in Task 1.
3. Weaken lowers the weakened enemy's **own** hits and abilities only. The damage it **takes** is unchanged (still through `dealDamage`, #13). Test in Task 1.
4. Number-only tabs at 6 chapters fit the map row next to the "Chương 6 · Lý Thường Kiệt" title without overlap. Each tab keeps its "Chương N" accessible label. Test in Task 2.
5. A save that cleared 5-10 before chapter 6 existed opens chapter 6 and receives Lý Thường Kiệt at the gift level. Lê Hoàn is "Mở ở chương 6" until then. Tests in Task 3 and the e2e in Task 6.

---

### Task 1: Weaken and skill stun (FR-68, design §4)

**Files:**
- Modify: `src/core/types.ts`:
  - add `| { kind: "weaken"; pct: number; radius: number; offset: number; durationMs: number }` to the skill effect union;
  - add `stun?: { ms: number }` beside `slow?` on the `damage` effect;
  - add `weakenPct: number; weakenMs: number` to `Combatant`.
- Modify: `src/core/battle/combat.ts`:
  - `hitDamage` multiplies by `(1 - u.weakenPct)` while `weakenMs > 0`;
  - `tickStatus` counts `weakenMs` down and zeroes `weakenPct` at expiry;
  - `addCombatant` inits both fields to 0.
- Modify: `src/core/battle/skills.ts`:
  - `damageFoes(..., slow?, stun?)` sets `stunMs = max(stunMs, boss ? ms/2 : ms)` on foes alive before the blow, never on `stationary` units or the hero;
  - new `weaken` case hits foes in `[heroX + offset ± radius]` with the slow-style stacking rule.
- Modify: the abilities/enemy-skill damage paths if they do not go through `hitDamage` (check `enemyAi.ts` and the `volley`/`splash` paths), so weaken applies to every enemy hit.
- Modify: `src/scenes/battle/` FX:
  - grey tint plus a small down arrow over weakened units;
  - with reduced motion, tint only;
  - FX kind `"weaken"` announced like `"stakes"`.
- Modify: `src/ui/hub/forgeModel.ts` / `gearInfo.ts` describe cases for `weaken` and the stun suffix. Strings go in `vi.json`.
- Test: `src/core/battle/skills.chapter6.test.ts`

**Interfaces:**
- Produces: effect kind `"weaken"`, `damage.stun`, `Combatant.weakenPct/weakenMs`. Used by Task 3's `nam_quoc_son_ha` and `phuc_kich_chi_lang`.

- [ ] **Step 1: Write failing tests**, in `skills.chapter6.test.ts`:
  - `weaken lowers a foe's hit by pct and restores it exactly at expiry`:
    - foe atk 100, weaken 0.3 → its `hitDamage` is 70;
    - after `durationMs` + 1 tick → 100 (`toBe`, not `toBeCloseTo`).
  - `a weaker or shorter recast keeps the stronger pct and the longer time`.
  - `a weakened foe takes the same damage as before`: same blow, same hp loss with and without weaken.
  - `skill stun stops a foe's attack for ms; a boss for ms/2; the hero and walls never`.
  - `chapters 1–5 skills are tick-identical`: run c5s5 with a fixed seed. The final state hash equals the one recorded before the change; compute it on the base commit inside the test-writing step.
- [ ] **Step 2:** `pnpm vitest run src/core/battle/skills.chapter6.test.ts` → FAIL.
- [ ] **Step 3: Implement** the files above.
- [ ] **Step 4:** `pnpm typecheck && pnpm test` → PASS.
- [ ] **Step 5: Commit** `feat(battle): weaken and skill stun for chapter 6`.

### Task 2: Number-only chapter tabs (FR-69, design §6)

**Files:**
- Modify: `src/ui/hub/stageMap.ts`, `drawChapterTabs`:
  - tab width 56, gap 8 (constants at the top of the file, like the current 150/10);
  - label is the chapter number;
  - the accessible label and the hover hint are `ui.chapter.tab` ("Chương {n}").
- Modify: `src/i18n/vi.json`: keep `ui.chapter.tab`; add `ui.chapter.tabShort` = `"{n}"`.
- Modify: e2e specs that press "Chương N" tabs (`e2e/chapter2.spec.ts:40,42` and others found by `grep -rn "\"Chương [0-9]\"" e2e`): press the number.
- Test: `src/ui/hub/chapters.test.ts` (or the stageMap layout test if one exists).

- [ ] **Step 1: Failing test** `six chapter tabs and the title fit the map row without overlap`:
  - build the tab rects for 6 unlocked chapters at the map's layout width;
  - assert no rect intersects the title rect;
  - assert the last tab's right edge ≤ the panel's inner right edge.
- [ ] **Step 2:** run → FAIL (150 px tabs overflow).
- [ ] **Step 3: Implement.** Export the pure tab-layout function from `stageMap.ts` (or `hubModel.ts`) so the test does not need Phaser.
- [ ] **Step 4:** `pnpm typecheck && pnpm test && pnpm e2e` → PASS.
- [ ] **Step 5: Commit** `feat(hub): number-only chapter tabs so six chapters fit`.

### Task 3: Chapter 6 content (FR-66, design §2, §3)

**Files:**
- Create: `src/content/chapter6/{heroes,units,enemies,skills,items,cards,stages}.ts`, mirroring `src/content/chapter5/*` shapes and the shared `stageBuilder`.
- Modify: `src/content/index.ts`:
  - chapter entry `{ id: 6, heroIds, giftHeroIds: ["lythuongkiet"], giftLevel: 30 }`, with a placeholder comment "re-measure in Task 5";
  - spread chapter 6 into every `byId` list.
- Modify: `src/i18n/vi.json`:
  - `ui.chapter.6` = "Chương 6 · Lý Thường Kiệt";
  - names, descriptions and skill and item texts for every new id.
- Create: `src/content/chapter6.test.ts`.

**Values (design §2–§3; numbers marked "start" are tuned in Task 5):**
- Heroes:
  - `lythuongkiet`: affinity `river`, signature `nam_quoc_son_ha`, units `quan_nhu_nguyet`, `no_song_cau`, price 0. Stats start one step above `quangtrung`.
  - `lehoan`: affinity `mountain`, signature `phuc_kich_chi_lang`, units `quan_thap_dao`, `ky_hoa_lu`, price **4500**.
- Signature skills:
  - `nam_quoc_son_ha`: `{ kind: "weaken", pct: 0.3, radius: 200, offset: 160, durationMs: 5000 }` (start).
  - `phuc_kich_chi_lang`: `{ kind: "damage", amount, radius, offset, stun: { ms: 1500 } }` (start).
- ★ units, with roles (FR-44) and level skills from existing kinds (FR-45):
  - `quan_nhu_nguyet`: shield/spear tank;
  - `no_song_cau`: ranged;
  - `quan_thap_dao`: cheap infantry;
  - `ky_hoa_lu`: cavalry, charge.
- Enemies, in the order "appears from":
  - `tong_giao` melee, 6-1;
  - `tong_no` ranged, 6-1;
  - `tong_thuyen` ranged, river stages only, 6-2;
  - `tong_khien` tank, 6-3;
  - `tong_ky` fast cavalry, 6-4;
  - `tong_tuong` elite, 6-5;
  - `tong_sangno` very long range with splash, 6-6;
  - `tong_chutuong` boss, 6-10.
- Terrain order: thành, sông, thành, núi, đồng bằng, sông, núi, đồng bằng, thành, sông.
- Levels: `[25, 26, 26, 27, 28, 28, 29, 29, 30, 30]` (start).
- Content per the chapter rule: 2 shared skills, 2 items and 4 cards. You choose their names and effects:
  - use only existing effect kinds plus Task 1's;
  - write names and reasons in `design.md` §8 as "Claude chọn";
  - add the chapter 6 skills and items to the drop pool (ADR-0016).

- [ ] **Step 1: Failing tests** in `chapter6.test.ts`, mirroring `chapter5.test.ts`:
  - ids exist and are unique;
  - every stage pool holds a ranged enemy;
  - `tong_thuyen` appears only on river stages;
  - levels are ≤ 30 and follow the ADR-0015 rule against chapter 5's new curve (Task 4 moves it; until then assert against the design §5 array);
  - Lê Hoàn costs 4500 and is locked until chapter 6 opens;
  - a v3 save that cleared c5s10 gets `lythuongkiet` on load.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement** the content, the i18n and the wiring.
- [ ] **Step 4:** `pnpm typecheck && pnpm test` → PASS. `pnpm sim 40 --chapter 6` runs with no crash or NaN; record the numbers in the report, not in docs.
- [ ] **Step 5: Commit** `feat(content): chapter 6, Ly Thuong Kiet against the Song armies`.

### Task 4: Compress chapter 4–5 levels and ADR-0017 (FR-67, design §5)

**Files:**
- Modify: `src/content/chapter4/stages.ts` `LEVELS` → `[18, 19, 19, 20, 21, 22, 23, 24, 25, 25]`.
- Modify: `src/content/chapter5/stages.ts` `LEVELS` → `[22, 22, 23, 24, 25, 25, 26, 27, 27, 28]`.
- Modify: `src/content/chapter4.test.ts`, `chapter5.test.ts`: the level assertions.
- Create: `docs/decisions/0017-level-cap-held-at-30-by-compressing-chapters.md`, from `_template.md`. It supersedes ADR-0015's "Điều kiện xem lại" clause and states:
  - the cap stays 30;
  - the latest chapters are compressed;
  - from mid chapter 5 difficulty comes from rosters, ranged units and mechanics only.
- Modify: `docs/decisions/README.md` (index row); ADR-0015 header gets a "xem ADR-0017" pointer. ADRs are append-only: do not rewrite ADR-0015's body.

- [ ] **Step 1:** update the level tests to the new arrays → FAIL.
- [ ] **Step 2:** change the arrays → `pnpm test` PASS, including `levels.test.ts` across 6 chapters.
- [ ] **Step 3:** `pnpm sim 200 --chapter 4` and `--chapter 5`. Record which cells left their bands in the report; Task 5 tunes them.
- [ ] **Step 4: Commit** `feat(balance): compress chapter 4-5 enemy levels to leave room for chapter 6` (with the ADR).

### Task 5: Balance chapters 4–6, gift levels, hero floors (design §5, FR-67)

**Files:**
- Create: `src/sim/balance/chapter6-stage-01.test.ts` … `chapter6-stage-10.test.ts` (`describeStageBalance("c6sN")`).
- Create: `src/sim/balance/chapter6-lythuongkiet-c6s1.test.ts`, `-c6s5`, `-c6s10` (`describeHeroFloor(..., "lythuongkiet", 0.45)`).
- Modify (tuning): `src/content/chapter4/*`, `chapter5/*`, `chapter6/*` pools, enemy stats, EXTRA, gold. Change levels only within the ADR-0015 rule and ≤ 30.
- Modify: `src/content/index.ts`: `giftLevel` for chapters 4, 5, 6, each = Gióng's level on arrival at N-1 (`pnpm sim --chapter N`).
- Modify: `docs/specs/chapter-6/design.md` §5 (final level arrays, dated); `docs/03-design/balance-sim.md` (a new "lần" entry with bands, floors and caveats).

**Tuning order** (stop and report if a dial would break a constraint):
1. Levels within the rule.
2. Pool mix: share of ranged and tank enemies.
3. EXTRA waves.
4. Enemy stats of chapter 4–6 ids.
5. Gold.

Keep the chapter 4–5 owner ruling (ranged enemy from stage 1). Chapter 5's old timeout fix (at most one `thanh_khienmay` per base pool, `thanh_phao` via EXTRA) is a known fragile spot; keep it unless a measurement says otherwise.

- [ ] **Step 1:** add the balance test files → `pnpm test:balance chapter6` runs and reports cells.
- [ ] **Step 2:** tune with `pnpm sim 200 --chapter N` until every chapter 4–6 cell is in band with 0 timeouts and the five floors hold.
- [ ] **Step 3:** run the full `pnpm test:balance` once → 0 failures. If a chapter 1–3 cell fails, stop and report (chapter 1 stop rule).
- [ ] **Step 4:** update `design.md` §5 and `balance-sim.md` with the numbers just produced.
- [ ] **Step 5: Commit** `fix(balance): tune chapters 4-6 on the compressed level curve`.

### Task 6: e2e, docs, look

**Files:**
- Create: `e2e/chapter6.spec.ts`, mirroring `e2e/chapters4-5.spec.ts`:
  - a v3 save with 1-1…5-10 won opens "Chương 6 · Lý Thường Kiệt", gets Lý Thường Kiệt, and starts c6s1 on the citadel;
  - Lê Hoàn is on sale in the Shop.
- Modify:
  - `README.md` `## Features`: one English bullet;
  - `docs/02-requirements/scope.md`: FR-66…FR-69 rows, status xong;
  - `docs/01-product/glossary.md`: làm yếu `weaken`, choáng do kỹ năng `damage.stun`;
  - `docs/04-state/backlog.md`: §Đang làm, plus §Nợ kỹ thuật rows for the chapter 6 placeholder art (14 characters plus icons, waiting on the owner's local Chrome) and anything Task 5 parked;
  - `docs/README.md` scope row;
  - `docs/03-design/invariants.md` only if an invariant changed.

- [ ] **Step 1:** `pnpm e2e` → all PASS.
- [ ] **Step 2: Controller look pass** (Playwright screenshots at 375/768/1024/1440):
  - map with 6 number tabs;
  - 6-1 prep;
  - a river battle with Nam quốc sơn hà (grey tint, arrow);
  - Phục kích Chi Lăng stun;
  - placeholder Song units;
  - Shop with Lê Hoàn.
- [ ] **Step 3:** `pnpm typecheck && pnpm test && pnpm build && pnpm e2e` → green.
- [ ] **Step 4: Commit** `docs(chapter-6): features, scope, glossary and backlog`.
- [ ] **Step 5:** final whole-branch review → PR → merge (standing owner authorization).
