# Chương 3 · Lý Bí — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship chapter 3 (Lý Bí · Mai Thúc Loan vs the Liang and Tang armies) on the existing multi-chapter frame, with the player level cap at 30, enemy levels re-divided by the overlapping-chapter rule, and random, chapter-scaled drops on every stage.

**Architecture:** Rules live in `src/core` (pure, no Phaser), numbers in `src/content` and `src/core/balance.ts`. Chapter 3 is mostly data (`src/content/chapter3/`) plus two new skill effects, one new terrain and a drop-system rework that replaces per-stage boss tables with per-chapter gear lists. Art is already in `assets/incoming` (full-body, 13 part sheets, `citadel_far.png`) and goes in through `pnpm art:import`.

**Tech Stack:** TypeScript 7, Phaser 4, Vite 8, Vitest 5, Playwright, pnpm 10.

**Spec:** `docs/specs/chapter-3/design.md` (approved 2026-12-17) · ADR-0015 · ADR-0016

## Global Constraints

- Read `docs/03-design/invariants.md` before touching code. In particular: #1 rng order, #5 core/content purity, #6 numbers only in `src/content/` or `src/core/balance.ts`, #10 run `pnpm test:balance` after touching content/balance/sim, #11 stages by campaign position, #12 enemy level via `enemyLevelFor`, #13 damage via `dealDamage`.
- Every display string through `src/i18n/vi.json` (NFR-I18N-01); identifiers and commits in English, Conventional Commits, commit bodies explain why, end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Never commit to `main`; work on `feat/chapter-3` in `.worktrees/chapter-3`.
- Save does **not** get a new version (design §2, owner).
- `LEVEL.max` = 30. Tier colours: 1–5 plain · 6–10 green · 11–15 blue · 16–29 rose · 30 gold.
- Enemy level rule (ADR-0015): non-decreasing within a chapter; chapter N+1's first stage is within ±1 of chapter N's middle stage (stage ⌈n/2⌉), greater than chapter N's first, not greater than chapter N's last; every Normal level ≥ 3. Chapter 1 keeps `[3,3,5,6,7,8,9,9,10,10]`.
- Drops (ADR-0016): normal-stage chance Easy 0.10 · Normal 0.20 · Hard 0.30; boss always; plus range chapter N: normal `[N−1, N]`, boss `[N, N+1]`, clamped to `ENHANCE.maxPlus`; pool = gear of chapters ≤ N, weight 3 for chapter N, 1 for older; nothing on a loss.
- Balance bands (`src/sim/balanceSuite.ts` `BANDS`): Easy 0.85–0.97 · Normal 0.60–0.80 · Hard 0.25–0.50, 0 timeouts, seeds 1..200 under `pnpm test:balance`. Lý Bí floor: Normal ≥ 0.45 at 3-1, 3-5, 3-10.
- Browser checks go through Claude in Chrome on the owner's machine (not Playwright MCP); `pnpm e2e` stays the e2e runner.

## Review Focus

1. An old v3 save with level-20 units and boss drops in its gear loads unchanged, shows those units rose (not gold) and lets them level to 21 — test in Task 1.
2. A summon cast near the enemy gate, or twice through a `repeatSkill` card, spawns units inside the lane, and summoned units never advance a "summon N units" mission — tests in Task 3.
3. Vạn Xuân on a full-health base, or repeated by its max card, never lifts base hp above its max — test in Task 3.
4. Replaying a chapter 1 stage after reaching chapter 3 rolls only chapter 1 gear at chapter 1 plus; a high chapter (12) clamps plus at +10; a loss never drops — tests in Task 2.
5. The prep panel's drop line on a normal stage follows the difficulty picker (10/20/30%) and the boss line says "chắc chắn" — test in Task 2 (text model) and the Task 8 look.

---

### Task 1: Player level cap 30 and the new tier bands (FR-56)

**Files:**
- Modify: `src/core/balance.ts` (`LEVEL.max`), `src/ui/tiers.ts` (`unitTier`, comment), `src/core/campaign.ts` (comment only if it names 20)
- Test: `src/core/profile.test.ts`, `src/core/save.test.ts`, `src/ui/tiers.test.ts`

**Interfaces:**
- Produces: `LEVEL.max === 30`; `unitTier(level)` returning `"rose"` for 16–29 and `"gold"` for ≥ 30.

- [ ] **Step 1: Write the failing tests**
  - `profile.test.ts` "levels a unit from 20 to 21 and refuses past 30": a profile with `danbinh` at 20 and enough gold → `levelUpUnit` ok, level 21; at 30 → `{ ok: false, reason: "maxLevel" }`. Same for a hero.
  - `save.test.ts` "keeps a level 25 unit and still reads an old level-20 v3 save": round-trip a v3 save with `danbinh.level = 25` → 25; a v3 save with level 20 units and two gear pieces parses with the same units and gear, version unchanged.
  - `tiers.test.ts`: `unitTier(15) === "blue"`, `unitTier(16) === "rose"`, `unitTier(20) === "rose"`, `unitTier(29) === "rose"`, `unitTier(30) === "gold"`, `unitTier(34) === "gold"` (enemies above 30).
- [ ] **Step 2:** `pnpm vitest run src/core/profile.test.ts src/core/save.test.ts src/ui/tiers.test.ts` → the new cases FAIL.
- [ ] **Step 3:** Set `LEVEL.max = 30`; change `unitTier` thresholds (`>= 30` gold, `>= 16` rose) and its doc comment; update the `tierStyle` comment ("a level 16–29 unit").
- [ ] **Step 4:** Same command → PASS. Then `pnpm test` (smoke) and fix any test that hard-coded 20 as the cap (keep their intent, read `LEVEL.max`).
- [ ] **Step 5:** Commit `feat(core): raise the player level cap to 30 (ADR-0015)`.

### Task 2: Drops on every stage, scaled by chapter (FR-60, ADR-0016)

**Files:**
- Modify: `src/core/types.ts` (add `ChapterDef.dropIds: string[]`; remove `StageDef.drops` and `DropEntry`), `src/core/balance.ts` (add `DROPS`), `src/core/drops.ts`, `src/core/profile.ts` (`rollDrop`, `applyStageResult`), `src/content/index.ts` (dropIds for chapters 1–2), `src/content/chapter1/stages.ts`, `src/content/chapter2/stages.ts` (remove `drops` / `BOSS_DROPS`), `src/ui/dropText.ts`, `src/ui/hub/prepPanel.ts`, `src/i18n/vi.json`
- Test: `src/core/drops.test.ts`, `src/core/profile.test.ts`, `src/ui/dropText.test.ts`, `src/content/chapter2.test.ts` (its "drops only on the boss" assertion becomes "every stage can drop")

**Interfaces:**
- Produces:
  - `DROPS = { chance: { easy: 0.1, normal: 0.2, hard: 0.3 }, newestWeight: 3, olderWeight: 1 }` in `balance.ts`.
  - `dropPlusRange(chapter: number, boss: boolean): [number, number]` in `drops.ts`.
  - `dropTable(c: ContentIndex, stage: StageDef, d: Difficulty): DropTable | null` — `DropTable` gains `chance: number` (1 on a boss stage); null only when the pool is empty.
  - `applyStageResult(p, c, stage, d, won, rng, goldGainPct)` unchanged signature; rolls through `dropTable`.
  - `describeDropPool(c: ContentIndex, stage: StageDef, d: Difficulty): string | null`.
  - `ChapterDef.dropIds`: chapter 1 = `hoi_mau, mua_ten, khien, com_nam, sam_set, trong_tran, giap_sat, kiem_dong, ngoc_trai, bao_gao, bua_ho_menh, cung_dai`; chapter 2 = `hoa_cong, khi_the, khien_lim, vong_ngoc`. Kind comes from whether the id is in `c.skills` or `c.items`.

- [ ] **Step 1: Write the failing tests** (`drops.test.ts`)
  - `dropPlusRange(1,false)` → `[0,1]`, `(1,true)` → `[1,2]`, `(3,false)` → `[2,3]`, `(3,true)` → `[3,4]`, `(12,true)` → `[10,10]`.
  - `dropTable(content, c1s3, "normal")` → chance 0.2, 12 entries, all plus `[0,1]`, chances sum to 1; `"easy"` → 0.1; `"hard"` → 0.3.
  - `dropTable(content, c2s10, "easy")` → chance 1, 16 entries, a chapter 2 entry's chance is 3× a chapter 1 entry's, plus `[2,3]`.
  - `dropTable(content, c1s4, "normal")` after chapter 2 exists still lists only chapter 1 gear.
- [ ] **Step 2: Write the failing tests** (`profile.test.ts`) — `applyStageResult` with a stub rng: loss → `drop === null`; normal-stage win with first `next()` 0.19 at Normal → a drop; with 0.21 → none; boss win → always a drop with plus in `[2,3]` for c2s10; the rng draws are: chance roll (non-boss only), then entry pick, then plus.
- [ ] **Step 3: Write the failing test** (`dropText.test.ts`) — normal stage Normal → text contains "20%" and "+0" "+1"; boss → contains the "chắc chắn" wording; Easy → "10%".
- [ ] **Step 4:** `pnpm vitest run src/core/drops.test.ts src/core/profile.test.ts src/ui/dropText.test.ts` → FAIL.
- [ ] **Step 5:** Implement: `DROPS` and `dropPlusRange` (clamp to `ENHANCE.maxPlus`); `dropTable` builds the pool from `chapterList(c)` entries with `id <= stage.chapter`, weights by chapter; `rollDrop(c, stage, d, rng)` rolls `rng.next() < chance` first on non-boss stages only, then the weighted pick, then `rng.int(plus)`; move the boss lists to `ChapterDef.dropIds`; delete `StageDef.drops`, `DropEntry`, `BOSS_DROPS`.
- [ ] **Step 6:** i18n: `ui.drops.title` → "Có thể rơi"; `ui.drops.pool` → "{pct}% rơi 1 trong {total} món ({skills} kỹ năng, {items} vật phẩm), +{from} đến +{to}"; add `ui.drops.poolBoss` → "Chắc chắn rơi 1 trong {total} món ({skills} kỹ năng, {items} vật phẩm), +{from} đến +{to}". `prepPanel.ts` shows the block on every stage, passing the selected difficulty, and redraws it when the difficulty changes (follow how the panel already redraws on difficulty change).
- [ ] **Step 7:** Same command → PASS; then `pnpm test` and `pnpm typecheck`.
- [ ] **Step 8:** Commit `feat(core): drops on every stage, better by chapter (ADR-0016)`.

### Task 3: Two new skill effects: base heal and temporary summons (FR-59)

**Files:**
- Modify: `src/core/types.ts` (`SkillEffect`), `src/core/battle/state.ts` (`BattleEvent`), `src/core/battle/skills.ts`, `src/scenes/battle/fx/battleFx.ts` (show the heal number over the base, as unit heals show theirs), `src/ui/gearInfo.ts`, `src/i18n/vi.json`
- Test: `src/core/battle/skills.chapter3.test.ts` (new), `src/ui/gearInfo.test.ts`, `src/scenes/battle/fx/battleFx.test.ts`

**Interfaces:**
- Produces:
  - `wall` gains optional `baseHeal?: number` (healed on the player base, × power, capped at the base's max hp).
  - `BattleEvent` gains `{ type: "baseHealed"; side: "player"; amount: number }` (the hp actually restored), pushed by the base heal.
  - new `{ kind: "summon"; unitId: string; count: number; lifeMs: number; spacing: number }`: adds `count` player combatants of `c.units[unitId]`, spaced `spacing` px ahead of the hero starting at the hero's x, clamped to `[s.bases.player.x, s.bases.enemy.x]`; level = the roster entry's level for that unit if in the roster, else the hero's level; stats via `resolveStats` with the same terrain-buff rule as `summon` in `step.ts`; `lifeMs` set; no unit energy spent; **no** `advanceMissions(s, "summon")`. `power` scales nothing but `lifeMs` (× power).
  - `gearInfo` lines for both (base heal amount; "Gọi {count} {unit} trong {s} giây").
- [ ] **Step 1: Write the failing tests** (`skills.chapter3.test.ts`, fixtures from `src/core/testFixtures.ts`)
  - "Vạn Xuân heals the base and never past its max": base at max − 50, `baseHeal` 200 → base at max; base at half → +200 × power.
  - "a repeated Vạn Xuân builds two walls and caps the base heal".
  - "summon adds 3 units that expire after lifeMs and are not counted by a summon mission": after cast, 3 new player combatants of the unit id with `lifeMs`; a summon-mission's progress unchanged; after stepping past `lifeMs` they are gone and no enemy kill was counted.
  - "summon near the enemy gate stays inside the lane": hero at `bases.enemy.x − 10` → every summoned x ≤ `bases.enemy.x`.
  - "summoned level follows the roster, else the hero".
- [ ] **Step 2:** `pnpm vitest run src/core/battle/skills.chapter3.test.ts` → FAIL.
- [ ] **Step 3:** Implement in `applyEffect` (`skills.ts`); base heal writes `s.bases.player.hp` (read the field name in `state.ts`).
- [ ] **Step 4:** Same → PASS; `gearInfo.test.ts` cases for both lines → PASS; `pnpm test`.
- [ ] **Step 5:** Commit `feat(battle): base heal and temporary summons for chapter 3 skills`.

### Task 4: Citadel terrain (FR-58)

**Files:**
- Modify: `src/core/types.ts` (`TerrainId` adds `"citadel"`), `src/art/terrain.ts` (code far layer + ground palette), `src/scenes/ambient/spec.ts` (`AMBIENT.citadel`, plus a `flags` field), the ambient renderer that draws `smoke` (find it from `spec.ts` users) for waving pennants, `src/i18n/vi.json` (`terrain.citadel` name, following the existing terrain keys)
- Test: `src/art/terrain.test.ts`, `src/scenes/ambient/schedule.test.ts` (battle scenery budget already loops every terrain)

**Interfaces:**
- Produces: `AmbientSpec.flags: { art: ReadonlyArray<readonly [number, number]> } | null` (pennant tips in `citadel_far` texture px, 1536 × 768 raster) — `null` for every other terrain; `AMBIENT.citadel` with clouds 4, birds "crane", sway null, flags at the three tower tops (measure on the imported raster, invariant #8 — record it in `invariants.md` #8's list).
- [ ] **Step 1: Failing tests:** `terrainLayers("citadel")` returns non-empty far and ground SVG; the scenery budget test covers citadel (≤ `AMBIENT_CAP`); `flags` is null outside citadel and motion-reduced flags do not move (follow how smoke is tested).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS, `pnpm test`, `pnpm typecheck`.
- [ ] **Step 5:** Commit `feat(art): citadel terrain with waving tower flags`.

### Task 5: Import the chapter 3 art

**Files:**
- Create: `.gitattributes` (`*.svg text eol=lf`, `*.json text eol=lf`) — pays the backlog debt "pnpm art:import trên Windows"; `assets/incoming/parts/duong_ky_rig.json`; any other `<id>_rig.json` a sheet needs
- Modify: `src/art/rig/templates.ts` (`HUMANOID` += `lybi, maithucloan, quan_van_xuan, no_thanh, nghia_binh_hoan_chau, dan_phu_da, luong_giao, luong_cung, luong_thaytuong, duong_khien, duong_douy, duong_doho`; `NON_HUMANOID.duong_ky = "rider"`), `src/scenes/battle/rig/config.ts` (`MOUNTS`: `quan_van_xuan` and `duong_khien` "shield", `no_thanh`/`luong_cung` "back", `dan_phu_da` "back" (basket), `maithucloan`/`duong_douy`/`duong_doho` cape mount as for other caped ids, `luong_thaytuong` "hip" (fan); `duong_ky: { mirror: "all", shoulder: [...] }` measured like `han_ky`; `WEAPON_LENGTH` for the polearms)
- Generated: `src/art/manifest.generated.ts`, `public/art/**`
- Test: `src/art/manifest.test.ts`, `src/art/rig/atlas.test.ts` (existing suites)

- [ ] **Step 1:** Add `.gitattributes`, run `git add --renormalize .` and commit it alone (`chore: pin LF for svg and json`), so the import diff is only real changes.
- [ ] **Step 2:** Declare templates and mounts; write `duong_ky_rig.json` (copy `han_ky_rig.json`'s keys; re-measure head/tail anchors on the sheet; its upper arm keeps the borrowed pauldron).
- [ ] **Step 3:** `pnpm art:import` → no refusal; `citadel_far` lands in `public/art/backgrounds/`; check its left/right seam (preview with `pnpm art:preview`); if the seam shows, cross-fade the edges in the importer for that file rather than redrawing.
- [ ] **Step 4:** `pnpm art:preview` contact sheet: every chapter 3 rig stands upright, enemies face left. Fix sheets with `<id>_rig.json` cells/scale, not by editing PNGs.
- [ ] **Step 5:** `pnpm test` (manifest/atlas suites) → PASS. Commit `feat(art): import chapter 3 characters, rigs and the citadel backdrop`.

### Task 6: Chapter 3 content (FR-57)

**Files:**
- Create: `src/content/chapter3/{heroes,units,enemies,skills,items,cards,stages}.ts`, `src/content/chapter3.test.ts`
- Modify: `src/content/index.ts` (register; `ChapterDef { id: 3, heroIds: ["lybi","maithucloan"], giftHeroIds: ["lybi"], giftLevel: 17 /* placeholder, measured in Task 8 */, dropIds: ["da_lan","phong_hoa_dai","lay_no_dong","giap_la"] }`), `src/i18n/vi.json` (every id, `ui.chapter.3` "Chương 3 · Lý Bí", `c3s1…c3s10`, level-skill names), `src/art/icons.ts` (pictograms for `da_lan`, `phong_hoa_dai`, `lay_no_dong`, `giap_la`)

**Interfaces (ids fixed by the art):**
- Heroes: `lybi` (affinity `citadel`, signature `van_xuan`, units `quan_van_xuan`, `no_thanh`, price 0), `maithucloan` (affinity `plain`, signature `nghia_quan_hoan_chau`, units `nghia_binh_hoan_chau`, `dan_phu_da`, price > 0, sold once chapter 3 is open).
- Skills: `van_xuan` = `wall` + `baseHeal`; `nghia_quan_hoan_chau` = `summon` of `nghia_binh_hoan_chau`, count 3; `da_lan` = `trample` weaker than `voi_xung_tran`; `phong_hoa_dai` = `unitEnergy`.
- Items: `lay_no_dong` (`{ unitClass: "archer" }` atk), `giap_la` (`"hero"` hp).
- Cards: `card_van_xuan`, `card_nghia_quan_hoan_chau` (skill power, `repeatSkill`), `card_no_thanh` (unit power, `pierce`), `card_dan_phu_da` (unit power, hp) — `requires.heroId` of the owner.
- Units (roles per design §4.4): `quan_van_xuan` shield/guard, `no_thanh` archer ranged slow strong, `nghia_binh_hoan_chau` cheap fast melee/reach, `dan_phu_da` ranged with `{ kind: "splash" }` ability. Each gets a `levelSkill` from existing kinds.
- Enemies: `luong_giao` spear, `luong_cung` archer, `luong_mayda` ranged siege with splash, `luong_thaytuong` support aura `speed`, `duong_ky` cavalry charge, `duong_khien` shield, `duong_douy` elite, `duong_doho` boss — chapter-neutral base stats like chapter 2's, costs by the chapter 1 rule.
- Stages `c3s1…c3s10`: terrains `citadel, plain, village, mountain, citadel, plain, village, mountain, plain, citadel`; pools Liang-only for 3-1…3-3 (catapult from 3-2), Tang (`duong_ky`, `duong_khien`) joining from 3-4, Tang-heavy 3-8…3-10; elite `duong_douy` every stage; boss `duong_doho` on 3-10; placeholder levels and pools until Task 8 tunes them.

- [ ] **Step 1: Failing test** `chapter3.test.ts`, mirroring `chapter2.test.ts`: 10 stages, boss on 3-10 with 2 missions; terrains as listed, ≥ 3 citadel and ≥ 3 plain; Liang-only pools on 3-1…3-3, Tang ids appear from 3-4; enemy sides/elite/boss flags; heroes, affinities, star units, signature kinds (`wall` with `baseHeal`, `summon`); 2 common skills, 2 items, 4 hero-gated cards; every id named in `vi.json`, every skill/item `hasIcon`, every character has art (`artRequestFor`) and a rig except `luong_mayda`.
- [ ] **Step 2:** `pnpm vitest run src/content/chapter3.test.ts` → FAIL. **Step 3:** Write the content and i18n, icons. **Step 4:** → PASS; `pnpm test`; `pnpm typecheck`.
- [ ] **Step 5:** Commit `feat(content): chapter 3, Ly Bi against the Liang and Tang armies`.

### Task 7: The enemy level rule as a test, chapter 2 re-levelled (FR-56, ADR-0015)

**Files:**
- Create: `src/content/levels.test.ts`
- Modify: `src/content/chapter2/stages.ts` (`LEVELS`), `src/content/chapter2.test.ts` (drop "chapter 2 opens where chapter 1 ends" and the "+15 over the campaign" check; the rule now lives in `levels.test.ts`)

- [ ] **Step 1: Failing test** `levels.test.ts` "every chapter follows the overlapping level rule": for each chapter (by `chapterList`), Normal levels non-decreasing, all ≥ 3; for each chapter N+1, first ∈ [mid(N) − 1, mid(N) + 1] with mid = stage ⌈n/2⌉, first > first(N), first ≤ last(N). Chapter 1 equals `[3,3,5,6,7,8,9,9,10,10]`.
- [ ] **Step 2:** Run → FAIL (chapter 2 starts at 11).
- [ ] **Step 3:** Set chapter 2 `LEVELS` to a rule-abiding starting curve (start 7, about +1 per stage) and chapter 3's (start = chapter 2's stage 5 level ±1). These are starting points; Task 8 tunes within the rule.
- [ ] **Step 4:** Run → PASS. Commit `feat(content): re-level chapter 2 by the overlapping chapter rule`.

### Task 8: Rebalance chapters 1–3 on the cap-30 profile

**Files:**
- Modify: `src/content/chapter2/stages.ts`, `src/content/chapter3/stages.ts` (levels within the rule, `POOLS`, `EXTRA`, `GOLD`), `src/content/index.ts` (`giftLevel` for chapter 3), `src/content/chapter1/stages.ts` (pools only, levels untouched, only if a cell drifts)
- Create: `src/sim/balance/chapter3-stage-01…10.test.ts`, `src/sim/balance/chapter3-lybi-c3s1.test.ts`, `-c3s5`, `-c3s10` (same one-liners as chapter 2's)
- Modify: `docs/specs/chapter-1/balance-sim.md` (lần 6: chapters 1–3 tables, what moved and why)

- [ ] **Step 1:** `pnpm sim 200 --chapter 1` and `--chapter 2` with the cap-30 profile (Task 1) and the new chapter 2 levels (Task 7). Record the tables. If a chapter 1 cell leaves its band, stop and report the numbers to the owner before touching chapter 1 data (design §2).
- [ ] **Step 2:** Tune chapter 2 pools/`EXTRA` (and levels inside the rule) until every chapter 2 cell is in band at 200 seeds, Hai Bà Trưng floors ≥ 0.45 still hold.
- [ ] **Step 3:** Measure chapter 3's `giftLevel` (Giong's level in the expected profile at 3-1, `pnpm sim --chapter 3` prints it as for chapter 2) and set it.
- [ ] **Step 4:** Tune chapter 3 `GOLD` (rising, first above 2-10's), levels within the rule, pools/`EXTRA`, until every cell is in band and the Lý Bí floor holds at 3-1, 3-5, 3-10. Tune the two signature skills' numbers here if the floor fails (as Hịch Mê Linh was).
- [ ] **Step 5:** `pnpm test:balance` → all three chapters green, 0 timeouts. `pnpm test` → green.
- [ ] **Step 6:** Write lần 6 in `balance-sim.md`. Commit `fix(balance): chapters 1-3 on the level-30 profile, chapter 3 tuned`.

> Note (Task 8, level skill per spec §4.4): `luong_mayda` takes `da_vang` (knockback 30–50) instead of the planned cleave: the bot keeps its hero on the front unit, so each cleave target's splash struck the hero again and every stage from 3-2 on read 0–1% Normal (`balance-sim.md` lần 6).

### Task 9: See it running, e2e, docs

**Files:**
- Create: `e2e/chapter3.spec.ts` (mirror `e2e/chapter2.spec.ts`: a v3 save with 2-10 won opens chapter 3, Lý Bí joins, 3-1 starts on the citadel, the prep panel shows a drop line on a normal stage)
- Modify: `README.md` `## Features` (one English bullet for chapter 3, cap 30 and random drops), `docs/02-requirements/scope.md` (FR-56…FR-60 → xong; FR-15 note: chapter 3 ids have sheets), `docs/04-state/backlog.md` (§Đang làm; remove the paid `.gitattributes` debt; any new deliberate shortcut), `docs/01-product/journeys.md` only if a flow changed, `docs/03-design/invariants.md` #8 (citadel flag positions)

- [ ] **Step 1:** `pnpm e2e` with the new spec → PASS (and the existing specs still pass).
- [ ] **Step 2:** `pnpm dev`, then with Claude in Chrome on the owner's machine screenshot at 375, 768, 1024, 1440: Hub chapter-3 tab, 3-1 prep (enemy step, drop line at Easy/Normal/Hard), Barracks with a level-25 unit (rose) and a level-30 one (gold), a 3-5 battle on the citadel (flags wave; reduced motion on → still), Vạn Xuân and Nghĩa quân casts, the result panel with a drop. Note any divergence from the design in the conversation.
- [ ] **Step 3:** Update docs listed above. `pnpm typecheck`, `pnpm test`, `pnpm test:balance`, `pnpm e2e` all green.
- [ ] **Step 4:** Commit `docs(chapter-3): features, scope and backlog after chapter 3`.
- [ ] **Step 5:** `superpowers:requesting-code-review` → `superpowers:verification-before-completion` → `superpowers:finishing-a-development-branch`.
