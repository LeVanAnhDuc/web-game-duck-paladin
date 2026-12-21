# Chương 7 · Phùng Hưng — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship chapter 7 (Phùng Hưng · Khúc Thừa Dụ vs the Tang armies of the An Nam protectorate) at Normal enemy level 30 on every stage, with a per-stage enemy power factor (ADR-0018), one new mechanic (rout), and a map title that survives seven chapter tabs. Placeholder art.

**Architecture:**
- `StageDef.enemyPower?` (absent = 1) multiplies enemy hp/atk and enemy base hp in `src/core`; chapters 1–6 never set it, so they stay tick-identical.
- One optional field `damage.rout` and `Combatant.routMs` in `src/core/battle`; absent, nothing changes.
- Chapter 7 data lives in `src/content/chapter7/`, wired through `src/content/index.ts`.
- New ids have no art file, so `src/art/placeholder.ts` draws them; 6 icons go to `PENDING_ART`.
- A pure `chapterTitleFits` in `hubModel.ts` picks the full or the short map title.

**Tech Stack:** TypeScript, Phaser 4, Vite 8, Vitest, Playwright, pnpm 10.

**Spec:** `docs/specs/chapter-7/design.md` (direction approved 2026-12-21). Model plan: `docs/specs/chapter-6/plan.md`. ADR-0012 · ADR-0015 · ADR-0016 · ADR-0017 · **ADR-0018**.

## Global Constraints

- Work in `.worktrees/chapter-7` on `feat/chapter-7`. Never commit to `main`, never push.
- Read `docs/03-design/invariants.md` before touching code:
  - #1 rng order: no new random draw anywhere;
  - #2 tick order in `step` (rout lives inside `updateField`, `countKills` stays right after it);
  - #5 core/content purity;
  - #6 numbers only in `src/content/` or `src/core/balance.ts`;
  - #10 run the balance gate after touching content, balance or sim;
  - #11 stages by campaign position;
  - #12 enemy level via `enemyLevelFor`; from Task 1 also enemy power via `enemyPowerFor`;
  - #13 damage via `dealDamage`.
- Every display string goes through `src/i18n/vi.json` (NFR-I18N-01).
- Commits: identifiers and messages in English, Conventional Commits, bodies explain why. End each commit with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Edits: files are often CRLF and hold Vietnamese text. Use the Edit tool or UTF-8 scripts that keep line endings. Never use PowerShell `Get-Content`/`Set-Content` on them.
- Commands:
  - `pnpm test`, `pnpm typecheck`, `pnpm e2e`, `pnpm sim 200 --chapter N`.
  - `pnpm test:balance` takes about 50 min. Iterate with `pnpm sim` and `pnpm test:balance chapter7`. Run the full gate once, at the end of Task 5 only.
- **`LEVEL.max` stays 30.** Every chapter 7 stage is Normal `enemyLevel` 30. Save gets no new version.
- **Chapters 1–6 data never changes**: levels, pools, EXTRA, enemy and unit stats, gold, gifts. Chapter 7 enemies copy their stats ("as X") and are tuned on their own ids only.
- Enemy strength rule (ADR-0018, `src/content/levels.test.ts`, rewritten in Task 1): E = `enemyLevelMultiplier(level).hpAtk × enemyPower`; non-decreasing within a chapter; first(N+1) > first(N) and ≤ last(N); within ±0.06 of mid(N) when both chapters are flat at 30, or (old rule, levels) when neither is; the 6→7 seam is exempt from the middle bound only. 7-1 power is exactly 1.
- **Chapter 1 stop rule (owner):** if any chapter 1 cell leaves its band, stop and report. Same for any chapter 2–6 cell: chapter 7 must not move them, so a red cell there is a bug, not a tuning target.
- Balance bands: Easy 0.85–0.97 · Normal 0.60–0.80 · Hard 0.25–0.50, 0 timeouts, seeds 1..200.
- Hero floors, Normal ≥ 0.45: Hai Bà Trưng `c2s1/5/10`, Lý Bí `c3s1/5/10`, Ngô Quyền `c4s1/5/10`, Quang Trung `c5s1/5/10`, Lý Thường Kiệt `c6s1/5/10`, **Phùng Hưng `c7s1/5/10`**.
- Owner ruling: every stage's **base pool** holds a ranged enemy, from 7-1.
- Enemy names follow the textbook ("quân Đường"); the boss by rank and seat ("Đô hộ Tống Bình"), never a real person's name. Chapter 7 names must not repeat chapter 3's (`duong_*`).
- Browser and look checks are done by the controller (Playwright screenshots), not by implementers.

## Review Focus

1. Enemy power multiplies hp and atk of every enemy spawn (elite and boss too) and the enemy base hp, at all three difficulties, and nothing else (not speed, size, skill strength, energy, gold). The prep Enemy step and the unit popover show the same numbers the battle uses. Task 1.
2. Chapters 1–6 are tick-identical after Tasks 1 and 2: the existing c5s5 hash test stays green unedited, and a new c6s5 hash recorded on base `a2b24b1` stays green. Tasks 1–2.
3. A routed foe never attacks (unit, hero or base), walks home at its own (slowed / aura-hastened) speed, never past its own base; a stun on top freezes it; a boss routs for `ms / 2`; a foe killed by the blow is not routed; a recast keeps the longer time; player-side units are never routed. Task 2.
4. Seven tabs never overlap the map title at touch floors 48, 62, 85 and 100; desktop and 915×412 keep the full "Chương N · …" title. Task 3.
5. A save that cleared 6-10 before chapter 7 existed opens chapter 7 and receives Phùng Hưng at level 30. Khúc Thừa Dụ is "Mở ở chương 7" until then, then 5000 gold. Task 4 and the e2e in Task 6.

---

### Task 1: Enemy power past the level cap (FR-72, design §5, ADR-0018)

**Files:**
- Modify: `src/core/types.ts`: `StageDef.enemyPower?: number` with a doc comment pointing at ADR-0018.
- Modify: `src/content/stageBuilder.ts`: `ChapterStagesSpec.power?: number[]`; the builder spreads `enemyPower: spec.power[i]` **only when `power` is given**, so chapter 1–6 stage objects are unchanged (deep-equal).
- Modify: `src/core/stats.ts`: `export function enemyPowerFor(stage: Pick<StageDef, "enemyPower">): number` → `stage.enemyPower ?? 1`.
- Modify: `src/core/battle/state.ts`:
  - `BattleState.enemyPower: number`, set in `createBattle` from `enemyPowerFor(stage)`;
  - `enemyBaseHp = BASE_HP × enemyLevelMultiplier(level).hpAtk × enemyPower`;
  - `enemyStats(def, level, power = 1)`: hp and atk × power; speed and size untouched.
- Modify: `src/core/battle/enemyAi.ts`: spawn with `enemyStats(def, s.enemyLevel, s.enemyPower)`.
- Modify: `src/ui/unitInfo.ts` `enemyRoster`: pass `enemyPowerFor(stage)`.
- Modify: `src/ui/hub/enemyPanel.ts`: when power > 1, append `ui.prep.enemies.power` ("uy lực +{pct}%", pct = round((power − 1) × 100)) to the title line. If the battle top bar shows the enemy level (`grep -rn "enemyLevel" src/scenes src/ui`), append the same suffix there.
- Modify: `src/i18n/vi.json`: `ui.prep.enemies.power`.
- Modify: `src/content/levels.test.ts` (rewrite as below).
- Modify: `docs/03-design/invariants.md` #12: "chỉ số quái lấy từ `enemyStats(def, cấp, s.enemyPower)`", header date.
- Create: `src/core/battle/enemyPower.test.ts`.

**Interfaces:**
- Produces: `StageDef.enemyPower`, `ChapterStagesSpec.power`, `enemyPowerFor`, `enemyStats(def, level, power?)`, `BattleState.enemyPower`. Used by Task 4's `POWER` array.

- [ ] **Step 1: Failing tests**, `enemyPower.test.ts`:
  - `enemyStats multiplies hp and atk by power and leaves speed and size`: `enemyStats(def, 30, 1.1)` hp = `enemyStats(def, 30).hp × 1.1` (`toBeCloseTo`), speed/size `toBe` equal.
  - `power 1 is exact`: `enemyStats(def, 30, 1)` `toEqual` `enemyStats(def, 30)`.
  - `a stage with enemyPower spawns stronger foes and a stronger base at every difficulty`: synthetic stage copy of c6s10 with `enemyPower: 1.2`; for easy/normal/hard, spawned enemy maxHp and `bases.enemy.maxHp` = the power-less battle's × 1.2.
  - `the Enemy step roster shows the battle's numbers`: `enemyRoster(content, stage, "hard")[i].stats` equals `enemyStats(def, enemyLevelFor(stage,"hard"), 1.2)`.
  - `chapter 1-6 stages carry no enemyPower`: every `content.stages` with `chapter ≤ 6` has `enemyPower === undefined`.
  - `chapters 1–6 are tick-identical (c6s5, fixed seeds)`: dump `content` at base `a2b24b1` to `src/core/battle/fixtures/content-a2b24b1.json` (same pattern as `content-cf4ea03.json` in `skills.chapter6.test.ts`), hash c6s5 Normal with `lythuongkiet` seed 1 and `lehoan` seed 2 **on the base commit first**, then assert those values. The snapshot leaves out new fields (`routMs`) on purpose.
- [ ] **Step 2: Rewrite `levels.test.ts`** with `strengthOf(stage) = enemyLevelMultiplier(stage.enemyLevel ?? 1).hpAtk × (stage.enemyPower ?? 1)` and `flatAtCap(levels) = levels.every(l => l === LEVEL.max)`:
  - `every Normal enemy level is between 3 and LEVEL.max`;
  - `chapters below the cap follow the overlapping level rule` (the current pair loop, applied to pairs where the next chapter is not flat at the cap; unchanged assertions);
  - `chapters past the cap stay at Normal level 30 with non-decreasing power ≥ 1 (ADR-0018)`;
  - `a chapter past the cap opens above the previous chapter's first strength and within its last` (E, tolerance 1e-9); `near the previous chapter's middle (±0.06 E) when both are flat at the cap`;
  - `keeps chapter 1 as shipped` (unchanged) and `keeps chapters 2–6 levels as shipped` (literal arrays read from the base: ch2 `[8…16]`, ch3 `[15…21]`, ch4–6 per `chapter-6/design.md` §5 final table).
  - With no chapter 7 yet these pass; Task 4 makes the past-cap tests bite.
- [ ] **Step 3:** `pnpm vitest run src/core/battle/enemyPower.test.ts` → FAIL.
- [ ] **Step 4: Implement** the files above.
- [ ] **Step 5:** `pnpm typecheck && pnpm test` → PASS (including the unedited c5s5 hash test).
- [ ] **Step 6: Commit** `feat(balance): per-stage enemy power past the level cap`.

### Task 2: Rout (FR-71, design §4)

**Files:**
- Modify: `src/core/types.ts`: `rout?: { ms: number }` beside `stun?` on the `damage` effect (extend its doc comment); `Combatant.routMs: number`.
- Modify: `src/core/balance.ts`: `BOSS_SKILL_ROUT_SHARE = 0.5` beside `BOSS_SKILL_STUN_SHARE`.
- Modify: `src/core/battle/state.ts`: `statusDefaults` → `routMs: 0`; `UnitSkillKind` gets `"rout"`.
- Modify: `src/core/battle/skills.ts`: `damageFoes(..., slow?, stun?, rout?)`: survivors get `routMs = max(routMs, boss ? ms × share : ms)`; one `unitSkill` `"rout"` event from the hero (id −1 when down) listing them; the `damage` case passes `e.rout`.
- Modify: `src/core/battle/combat.ts`:
  - `tickStatus` counts `routMs` down;
  - `updateField`, right after `if (u.stunMs > 0) continue;`: `if (u.routMs > 0) { flee(s, u, bonus, dtMs); continue; }` where `flee` steps by `stepOf(u, auraSpeed + haste, dtMs)` towards `s.bases[u.side].x`, clamped there. No attack, no atk-timer countdown, `blocking` stays false.
- Modify: `src/scenes/battle/` (unit view and `fx/skillFx.ts`): a routed unit faces its own base; small sweat drops over it; with reduced motion, the facing only. FX kind `"rout"` handled like `"stun"`. Keep within NFR-PERF-05.
- Modify: `src/ui/gearInfo.ts`, `src/ui/hub/forgeModel.ts`: a rout suffix on the damage description ("quân trúng đòn tháo chạy {s} giây, trùm {b} giây"); strings in `vi.json`.
- Test: `src/core/battle/skills.chapter7.test.ts`, `src/scenes/battle/fx/skillFx.test.ts`, `src/ui/gearInfo.test.ts`.

**Interfaces:**
- Produces: `damage.rout`, `Combatant.routMs`, `UnitSkillKind "rout"`, `BOSS_SKILL_ROUT_SHARE`. Used by Task 4's `danh_ho_vat_trau`.

- [ ] **Step 1: Failing tests**, `skills.chapter7.test.ts` (helpers as in `skills.chapter6.test.ts`):
  - `a routed foe walks home and lands no hit`: foe in range of a player unit, cast rout 2500 → over 2500 ms its x rises by ≈ speed × 2.5 (`toBeCloseTo`, 0) and the unit's / base's hp is unchanged; after expiry it walks forward and hits again.
  - `a routed foe never passes its own base`: foe 10 px from the enemy base → x = `bases.enemy.x` at the end.
  - `slow slows the flight; a stun on top freezes it`.
  - `a boss routs for ms / 2; a foe killed by the blow is not routed; a longer running rout is kept`.
  - `only enemy-side units are routed`: the hero and a wall in the radius keep `routMs` 0.
  - `one rout event from the hero lists every routed foe`.
  - `a routed foe takes the same damage as before` (#13).
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** `pnpm typecheck && pnpm test` → PASS; both hash tests (c5s5, c6s5) green unedited.
- [ ] **Step 5: Commit** `feat(battle): rout, the chapter 7 skill effect`.

### Task 3: Seven chapter tabs and the map title (FR-73, design §6)

**Files:**
- Modify: `src/ui/hub/hubModel.ts`: `export function chapterTitleFits(label: string, titleX: number, tabsLeft: number, fontPx = 32): boolean` → `titleX + label.length × fontPx × 0.65 + 80 ≤ tabsLeft` (the same estimate the tab test already uses; move the constants next to `TAB_W`).
- Modify: `src/ui/hub/stageMap.ts`: compute the tab rects before the title; draw `ui.chapter.N` when it fits before the first tab's left edge, else `ui.chapterShort.N`.
- Modify: `src/i18n/vi.json`: `ui.chapterShort.1…7` = "Thánh Gióng", "Hai Bà Trưng", "Lý Bí", "Ngô Quyền", "Quang Trung", "Lý Thường Kiệt", "Phùng Hưng" (and `ui.chapter.7` lands in Task 4).
- Test: `src/ui/hub/chapters.test.ts`.

- [ ] **Step 1: Failing tests** in the `chapter tab row` describe:
  - `seven tabs keep the full title at touch floor %i` for 48 and 62: `chapterTitleFits` true for every `ui.chapter.1…6` and "Chương 7 · Phùng Hưng" against `chapterTabRects(7, 40, 1200, mt)[0]` left edge.
  - `seven tabs fall back to the hero-only title at touch floor %i` for 85 and 100: the full chapter 6 title does not fit; every `ui.chapterShort.N` does.
  - Keep the six-tab test as is; add a 7-tab "no two tabs overlap and the last tab stays inside the plate" case.
- [ ] **Step 2:** run → FAIL (`chapterTitleFits` missing).
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** `pnpm typecheck && pnpm test && pnpm e2e` → PASS.
- [ ] **Step 5: Commit** `feat(hub): short map title when seven chapter tabs crowd it`.

### Task 4: Chapter 7 content (FR-70, design §2, §3, §8)

**Files:**
- Create: `src/content/chapter7/{heroes,units,enemies,skills,items,cards,stages}.ts`, mirroring `src/content/chapter6/*` and the shared `stageBuilder` (with `power`).
- Modify: `src/content/index.ts`:
  - `{ id: 7, heroIds, giftHeroIds: ["phunghung"], giftLevel: 30, dropIds: ["trong_hoi_duong_lam", "luy_tre_lang", "dai_dao", "an_tiet_do"] }`, comment: "past the cap, ADR-0018";
  - spread chapter 7 into every `byId` list and `stages`.
- Modify: `src/i18n/vi.json`: `ui.chapter.7` = "Chương 7 · Phùng Hưng"; names, descriptions, skill and item texts for every new id.
- Modify: `src/art/icons.test.ts`: add the 6 chapter 7 skill/item ids to `PENDING_ART`; count 44 → 50, "(chapters 1 to 7)".
- Create: `src/content/chapter7.test.ts`.

**Values (design; "start" numbers are tuned in Task 5):**
- Heroes:
  - `phunghung`: affinity `village`, signature `danh_ho_vat_trau`, units `trang_si_duong_lam`, `cung_phong_chau`, price 0, levelPriceBase 190, stats start `{ hp: 920, atk: 37, atkIntervalMs: 900, range: 50, speed: 106, size: 1.25 }`.
  - `khucthuadu`: affinity `plain`, signature `tu_chu`, units `quan_hong_chau`, `trong_hong_chau`, price **5000**, levelPriceBase 200, stats start `{ hp: 980, atk: 35, … }`.
- Signature skills:
  - `danh_ho_vat_trau`: cost 45, cd 14000, `{ kind: "damage", amount: 260, radius: 100, offset: 160, rout: { ms: 2500 } }`, plusPct 0.06.
  - `tu_chu`: cost 50, cd 16000, `{ kind: "summon", unitId: "quan_hong_chau", count: 3, lifeMs: 10000, spacing: 30, offset: 160 }`, plusPct 0.06.
- ★ units (roles FR-44, level skills from existing kinds FR-45, chapter 1 price yardstick):
  - `trang_si_duong_lam`: infantry, melee, `cleave` [2, 3];
  - `cung_phong_chau`: archer, ranged, `volley` (the hero's dearest: the bot saves for it);
  - `quan_hong_chau`: spear, melee, cheap, `pierce`; range ≥ 60 (`BARRIER_OFFSET`);
  - `trong_hong_chau`: support drum, `aura` atk + defPct (as chapter 1's drum, a step up), the hero's dearest.
- Enemies (design §3 table, "as X" stats copied, then tuned on their own ids): `annam_giao`, `annam_cung`, `annam_giapsi`, `annam_trong`, `annam_ky`, `annam_lauten`, elite `annam_tuong`, boss `annam_doho`.
- Stages: terrains `village, plain, village, mountain, village, river, plain, river, citadel, citadel`; `LEVELS` = ten × 30; `POWER` = `[1.00, 1.02, 1.03, 1.05, 1.06, 1.08, 1.09, 1.11, 1.12, 1.14]`; `GOLD` = `[2150, 2175, 2200, 2225, 2250, 2275, 2300, 2325, 2350, 2400]`; `length: { start: 3100, span: 900 }`; `quota: { start: 300, step: 20 }`; every base pool holds `annam_cung`.
- Shared skills, items, cards: the design §8 start picks (only existing effect kinds plus rout). Record any change and its reason in design §8.

- [ ] **Step 1: Failing tests** in `chapter7.test.ts`, mirroring `chapter6.test.ts`:
  - ids exist, unique, never clashing with another chapter's;
  - 10 stages, the 10th a boss stage with 2 missions; the design's terrains;
  - every base pool (`POOLS`) holds a ranged enemy; appearance order per design §3;
  - every stage is Normal level 30 and power matches the start array, 7-1 exactly 1 (Task 5 updates the array);
  - gold above chapter 6's last and rising;
  - Phùng Hưng gifted at 30; Khúc Thừa Dụ 5000 and locked until chapter 7 opens;
  - `danh_ho_vat_trau` is a damage with `rout`; `tu_chu` summons `quan_hong_chau`;
  - star unit roles; 2 common skills, 2 items, 4 hero-gated cards; chapter 7 gear in `dropIds`;
  - a v3 save that cleared c6s10 gets `phunghung` at level 30 on load;
  - every id named in `vi.json`, no name equal to a chapter 3 `duong_*` name.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3: Implement** content, i18n, wiring.
- [ ] **Step 4:** `pnpm typecheck && pnpm test` → PASS, including `levels.test.ts` past-cap tests and the scenery budget test (village stages ≤ 3500 px). If the budget test fails, follow the backlog row "Vật cảnh địa hình Làng" rather than lengthening the cap. `pnpm sim 40 --chapter 7` runs with no crash or NaN; record the numbers in the report, not in docs.
- [ ] **Step 5: Commit** `feat(content): chapter 7, Phung Hung against the Tang protectorate`.

### Task 5: Balance chapter 7 and the full gate (design §5, FR-70, FR-72)

**Files:**
- Create: `src/sim/balance/chapter7-stage-01.test.ts` … `chapter7-stage-10.test.ts` (`describeStageBalance("c7sN")`).
- Create: `src/sim/balance/chapter7-phunghung-c7s1.test.ts`, `-c7s5`, `-c7s10` (`describeHeroFloor(..., "phunghung", 0.45)`).
- Modify (tuning, chapter 7 only): `src/content/chapter7/*` pools, EXTRA, `POWER`, `annam_*` stats, ★ unit and hero stats, gold.
- Modify: `src/content/chapter7.test.ts` power array; `docs/specs/chapter-7/design.md` §5 (final power array, dated, "Kết quả cân"); `docs/specs/chapter-1/balance-sim.md` (a new "lần 10": bands, floors, caveats).

**Tuning order** (stop and report if a dial would break a constraint):
1. Pool mix (ranged share, `annam_trong` support, tanks) and EXTRA.
2. `POWER` within the ADR-0018 rule (7-1 stays 1.00; non-decreasing).
3. `annam_*` stats.
4. Chapter 7 star units and heroes (for the Phùng Hưng floor).
5. Gold.

Known fragile spots: chapter 4–6 bot bias (melee ids in base pools make stages easier for the bot, backlog "Bot làm bộ quái chương 4–6 dễ hơn thật"); timeouts from long-range splash plus tanks (chapter 5 debt) — `annam_lauten` + `annam_giapsi` is the same pair; rout makes enemies retreat, so watch the timeout count first.

- [ ] **Step 1:** add the balance test files → `pnpm test:balance chapter7` runs and reports cells.
- [ ] **Step 2:** tune with `pnpm sim 200 --chapter 7` until every chapter 7 cell is in band with 0 timeouts and the Phùng Hưng floor holds.
- [ ] **Step 3:** run the full `pnpm test:balance` once → 0 failures. A failing chapter 1–6 cell means chapter 7 code leaked into them: stop and report.
- [ ] **Step 4:** update design §5 and `balance-sim.md` with the numbers just produced.
- [ ] **Step 5: Commit** `fix(balance): tune chapter 7 on level 30 and enemy power`.

### Task 6: e2e, docs, look

**Files:**
- Create: `e2e/chapter7.spec.ts`, mirroring `e2e/chapter6.spec.ts`:
  - a v3 save with 1-1…6-10 won opens "Chương 7 · Phùng Hưng", gets Phùng Hưng, starts c7s1 on the village;
  - the 7-1 prep Enemy step shows level 30 and no power suffix; 7-2 shows "uy lực +2%";
  - Khúc Thừa Dụ is on sale in the Shop.
- Modify:
  - `README.md` `## Features`: one English bullet;
  - `docs/02-requirements/scope.md`: FR-70…FR-73 → xong;
  - `docs/01-product/glossary.md`: tháo chạy `rout` / `damage.rout`; uy lực quái `enemyPower`;
  - `docs/04-state/backlog.md`: §Đang làm; §Nợ kỹ thuật rows for the chapter 7 placeholder art (14 characters + 6 icons) and the 6 `PENDING_ART` ids; rewrite the "Dư địa cấp chương 6" row's "khi nào trả" (ADR-0018 answers it); a §Việc tiếp theo note that the short title fits up to 8 tabs at 667×375;
  - `docs/README.md` scope row;
  - `docs/03-design/invariants.md` only if an invariant changed beyond Task 1's #12.

- [ ] **Step 1:** `pnpm e2e` → all PASS.
- [ ] **Step 2: Controller look pass** (Playwright screenshots at 375/768/1024/1440 and 667×375 landscape):
  - map with 7 number tabs, full title on desktop, short title on 667×375;
  - 7-2 prep Enemy step with the power suffix and the popover numbers;
  - a village battle with Đánh hổ vật trâu (foes turn and flee, sweat drops; reduced motion: facing only);
  - Dựng quyền tự chủ summons;
  - placeholder Tang units and the boss on the citadel;
  - Shop with Khúc Thừa Dụ.
- [ ] **Step 3:** `pnpm typecheck && pnpm test && pnpm build && pnpm e2e` → green.
- [ ] **Step 4: Commit** `docs(chapter-7): features, scope, glossary and backlog`.
- [ ] **Step 5:** final whole-branch review → PR → merge (standing owner authorization).
