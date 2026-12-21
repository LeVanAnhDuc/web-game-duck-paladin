# Chương 4 · Ngô Quyền và Chương 5 · Quang Trung — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship chapters 4 (Ngô Quyền · Trần Hưng Đạo vs the Southern Han and Yuan armies) and 5 (Quang Trung · Lê Lợi vs the Ming and Qing armies) on the multi-chapter frame, after paying the three debts the backlog says must go first.

**Architecture:** Debts first: one shared stage builder for every chapter's `stages.ts`, a compact "Có thể rơi" icon row, and a bot that saves for ★ units (then Vạn Xuân is toned down on the new bot). Then four optional fields/kinds in `src/core/battle` (slow, inspire, rush, summon offset) — absent fields keep chapters 1–3 tick-identical. Chapter data lives in `src/content/chapter4/`, `src/content/chapter5/`; art comes from `.art-staging/` through a new `art:stage` script (copies and erases the Gemini watermark) and then `pnpm art:import`, full-body + rig-lite only.

**Tech Stack:** TypeScript 7, Phaser 4, Vite 8, Vitest 5, Playwright, pnpm 10 (through `corepack pnpm`).

**Spec:** `docs/specs/chapters-4-5/design.md` (approved) · ADR-0009 · ADR-0012 · ADR-0013 · ADR-0015 · ADR-0016 · model plan `docs/specs/chapter-3/plan.md`

## Global Constraints

- Work in `.worktrees/chapters-4-5` on `feat/chapters-4-5`. Never commit to `main`, never push.
- Read `docs/03-design/invariants.md` before touching code: #1 rng order (no new random draw anywhere), #2 tick order in `step`, #5 core/content purity, #6 numbers only in `src/content/` or `src/core/balance.ts` (bot constants stay in `BOT`), #8 hand-measured art coordinates, #9 cooldowns via `summonCooldownMs`/`skillCooldownMs`, #10 run the balance gate after touching content/balance/sim, #11 stages by campaign position, #12 enemy level via `enemyLevelFor`, #13 damage via `dealDamage`.
- Every display string through `src/i18n/vi.json` (NFR-I18N-01). Identifiers and commits in English, Conventional Commits, bodies explain why, end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Commands: `pnpm` is not on PATH — use `corepack pnpm …`. `corepack pnpm test:balance` takes ~50 min: iterate with `corepack pnpm sim 200 --chapter N` and run the gate on a file subset with `corepack pnpm test:balance <path-filter>`; run the full gate once at the end of each balance task. `corepack pnpm e2e` needs `pnpm` on PATH for its webServer: put a temp shim (`pnpm.cmd` → `corepack pnpm %*`) in the scratchpad and prepend it to PATH for that command only.
- Ids are fixed by the art file names (design §4.1, §5.1); never rename one.
- Save gets no new version. `LEVEL.max` stays 30. Normal enemy level never above 30: if balance asks for more, **stop and ask the owner** (ADR-0015).
- Enemy level rule (ADR-0015, `src/content/levels.test.ts`): non-decreasing; chapter N+1 first ∈ [mid(N) − 1, mid(N) + 1], > first(N), ≤ last(N). Chapter 1 levels never change.
- Balance bands: Easy 0.85–0.97 · Normal 0.60–0.80 · Hard 0.25–0.50, 0 timeouts, seeds 1..200. Hero floors Normal ≥ 0.45: Hai Bà Trưng `c2s1/c2s5/c2s10`, Lý Bí `c3s1/c3s5/c3s10`, Ngô Quyền `c4s1/c4s5/c4s10`, Quang Trung `c5s1/c5s5/c5s10`.
- **Chapter 1 stop rule (owner):** if any chapter 1 cell leaves its band, stop and report the numbers before touching any chapter 1 data, pools included.
- Art: an id's art is imported only **after** the content task has registered that id (the importer skips ids not in `content`). No `RIG_MANIFEST` entry and no `templates.ts` entry for any chapter 4–5 id (rig-lite). Source files in `.art-staging/` (`D:/DeleteByDuc/web-game/web-game-duck-paladin/.art-staging/`, outside git) are never edited.
- Enemy display names follow the textbook ("quân Nam Hán", "quân Nguyên", "quân Minh", "quân Thanh"); no modern country names.
- Browser checks are done by the controller with Claude in Chrome, not by implementers.

## Review Focus

1. A foe already slowed and hit again by a weaker or shorter slow keeps the stronger pct and the longer time; slow never changes its attack interval; when it runs out the foe walks at full speed again — tests in Task 4.
2. Hịch tướng sĩ expiring on a damaged unit never kills it, and casting it twice (recast or `repeatSkill`) never stacks max hp — tests in Task 4.
3. During Thần tốc a unit's cooldown never goes below 0 and its HUD total is unchanged; a unit summoned (roster or skill summon) while the rush runs gets haste for the remaining time only; a wall gets none — tests in Task 5.
4. Lam Sơn tụ nghĩa cast near the enemy gate, or twice through its max card, spawns every ambusher inside `[player base, enemy base]` — test in Task 5.
5. The "Có thể rơi" row on 1-1 at the narrowest layout that still shows icons draws no icon over another; on 5-1 it lists the chapter 5 items first and `shown + more === 28` — test in Task 2.

---

### Task 1: One stage builder for every chapter (design §2.1)

**Files:**
- Create: `src/content/stageBuilder.ts`, `src/content/stageBuilder.test.ts`
- Modify: `src/content/chapter2/stages.ts`, `src/content/chapter3/stages.ts`, and `src/content/chapter1/stages.ts` if it fits (implementer's call, see Step 3)
- Temporary (created and deleted in this task): `src/content/stages.snapshot.json`, `src/content/stages.snapshot.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface ChapterStagesSpec {
    chapter: number;
    terrains: TerrainId[];          // 10
    gold: number[]; pools: string[][]; extra: string[][]; levels: number[];
    eliteId: string; bossId: string;
    length: { start: number; span: number };   // stage i: start + round(((i-1) * span) / 9)
    quota: { start: number; step: number };    // stage i: start + (i-1) * step
    rounds?: (index: number) => [number, number]; // default: chapters 2-3 roundsFor
  }
  export function buildChapterStages(spec: ChapterStagesSpec): StageDef[];
  ```
  Ids `c<chapter>s<index>`, pool = `pools[i]` three times then `extra[i]`, stage 10 is the boss with 2 missions. Chapter 2: length `{2600, 900}`, quota `{200, 20}`; chapter 3: `{2700, 900}`, `{220, 20}`. Tasks 7 and 8 call it with `{2800, 900}`/`{240, 20}` and `{2900, 900}`/`{260, 20}`.

- [ ] **Step 1:** Write the temporary snapshot: a one-off `tsx -e` (or a test with `writeFileSync`) dumping `JSON.stringify(content.stages)` to `src/content/stages.snapshot.json`; `stages.snapshot.test.ts` asserts `content.stages` `toEqual` the parsed file. Run `corepack pnpm vitest run src/content/stages.snapshot.test.ts` → PASS.
- [ ] **Step 2: Failing test** `stageBuilder.test.ts` "builds ten stages with a boss on 10": a 10-stage spec with distinct pools → ids `c9s1…c9s10`, `enemyPool` of stage 3 equals `[...p3, ...p3, ...p3, ...extra3]`, stage 10 `boss` true, `bossId` set, `missions` 2, stages 1–9 no `bossId`; length of stage 10 = `start + span`, quota of stage 10 = `start + 9 * step`; default rounds `[3,5]` at 3, `[4,5]` at 6, `[4,6]` at 7. Run → FAIL (module missing).
- [ ] **Step 3:** Implement `buildChapterStages`; rewrite chapters 2 and 3 `stages.ts` to keep only their data and the doc comments, then call it. Chapter 1 goes through it only if its array stays deep-equal (pass `length {2400, 800}`, `quota {120, 20}` and its own `rounds`); otherwise leave chapter 1 as is.
- [ ] **Step 4:** `corepack pnpm vitest run src/content` → snapshot test and builder test PASS. Deep equality is the proof that `test:balance` cannot move (Task 3's baseline run re-confirms it).
- [ ] **Step 5:** Delete the snapshot file and test; remove the "Trùng bộ dựng màn" row from `docs/04-state/backlog.md` §Việc tiếp theo. `corepack pnpm test`, `corepack pnpm typecheck` → green.
- [ ] **Step 6:** Commit `refactor(content): one stage builder for every chapter`.

### Task 2: Compact "Có thể rơi" icon row (FR-65, design §2.2)

**Files:**
- Modify: `src/core/drops.ts` (`DropOdds.chapter`), `src/ui/dropText.ts`, `src/ui/hub/prepPanel.ts`, `src/i18n/vi.json` (`ui.drops.more` = `"+{n}"`)
- Test: `src/ui/dropText.test.ts`, `src/core/drops.test.ts`

**Interfaces:**
- Produces: `DropOdds.chapter: number` (the chapter whose `dropIds` listed it); in `dropText.ts`:
  ```ts
  export const DROP_ICON_SLOT = 26;
  /** k = floor(width / DROP_ICON_SLOT); all fit → all, more 0; else k-1 icons + more. */
  export function dropIconRow(entries: readonly DropOdds[], width: number, chapter: number): { shown: DropOdds[]; more: number };
  ```
  Order: entries with `chapter === chapter` first, then the rest in table order (stable).

- [ ] **Step 1: Failing tests** (`dropText.test.ts`, entries from `dropTable(content, stage, "normal")`):
  - "fits every icon when there is room": 12 entries, width 12 × 26 → 12 shown, more 0.
  - "1-1 at the narrowest icon layout never overlaps": `NARROW_PW` = the prep plate's `pw − 24` at the narrowest window where `compact` is false (measure it from `prepPanel.ts`'s formula, write it as a constant with a comment) → `shown.length + more === 12` and `(shown.length + (more > 0 ? 1 : 0)) * 26 <= NARROW_PW`.
  - "3-1 lists chapter 3 first": width 10 × 26 → 9 shown, the first 4 are `da_lan, phong_hoa_dai, lay_no_dong, giap_la`, more 11.
  - "5-1 sums to 28" is added in Task 8 (chapter 5 does not exist yet).
  - `drops.test.ts`: every entry of `dropTable(content, c3s1, "normal")` carries `chapter` 1, 2 or 3 matching its `ChapterDef`.
- [ ] **Step 2:** `corepack pnpm vitest run src/ui/dropText.test.ts src/core/drops.test.ts` → FAIL.
- [ ] **Step 3:** Implement; in `prepPanel.ts` replace the overlapping `step = min(26, …)` loop with `dropIconRow(pool.entries, pw - 24, stage.chapter)`: icons at a full 26 px step, then a `+N` text cell (`tf("ui.drops.more", { n })`, body 14 px) in the next slot. Compact layout stays icon-free; the rate line below is unchanged.
- [ ] **Step 4:** Same command → PASS; `corepack pnpm test`, `corepack pnpm typecheck`. Remove the "Hàng biểu tượng Có thể rơi" row from backlog §Việc tiếp theo.
- [ ] **Step 5:** Commit `feat(hub): compact drop icon row with a +N cell (FR-65)`.

### Task 3: Bot saves for ★ units, then tone Vạn Xuân down (design §2.3)

**Files:**
- Modify: `src/sim/bot.ts`, `src/content/chapter3/skills.ts` (`van_xuan`), `src/content/chapter2/stages.ts` / `src/content/chapter3/stages.ts` (pools only, if a cell leaves its band), `docs/specs/chapter-1/balance-sim.md` (lần 7), `docs/specs/chapter-3/design.md` (§4.2 note replaces the Task 8 note), `docs/04-state/backlog.md` (delete "Bot không gọi lính ★")
- Create: `src/sim/bot.test.ts`

**Interfaces:**
- Produces: `BOT.dangerRange: number` (px from `s.bases.player.x`). Rule in `summonCommand`: let `star` = the roster entry with `def.heroId === s.cfg.hero.def.id` and the highest `def.cost` (tie → earlier in `hero.def.uniqueUnitIds`). If `star` exists, its cooldown is 0 and no living enemy is within `BOT.dangerRange` of the player base: summon it when affordable, otherwise summon nothing (save). Else the old rule (dearest affordable).

- [ ] **Step 0: Baseline, before any bot change.** `corepack pnpm sim 200 --chapter 1`, `--chapter 2`, `--chapter 3` → must equal the lần 6 tables cell for cell (this also re-confirms Task 1). Keep the output for lần 7.
- [ ] **Step 1: Failing tests** `bot.test.ts` (state from `src/core/testFixtures.ts`, a hero with two ★ units of cost 30 and 45 and `danbinh` in the roster):
  - "saves for the dearest ★ unit": unit energy 20, no enemies → no `summon` command.
  - "summons the ★ unit once affordable": energy 45 → `summon` with the ★ 45 roster index.
  - "spends as before with a foe near the gate": an enemy at `bases.player.x + BOT.dangerRange − 1`, energy 20 → summons `danbinh`.
  - "spends as before while the ★ unit cools down": ★ cooldown > 0, energy 35 → summons the ★ 30 unit.
  - "breaks a cost tie by uniqueUnitIds order".
- [ ] **Step 2:** `corepack pnpm vitest run src/sim/bot.test.ts` → FAIL. **Step 3:** Implement, update the `botCommands` doc comment. **Step 4:** → PASS.
- [ ] **Step 5: Measure.** With the new bot, run the same three sims; write every cell before (Step 0) / after in `balance-sim.md` "Lần 7", drifted cells marked.
- [ ] **Step 6: Chapter 1 gate.** Any chapter 1 cell out of band → **STOP**, report BLOCKED with the table; touch no chapter 1 data.
- [ ] **Step 7:** Chapters 2–3: a cell out of band → tune that stage's `POOLS`/`EXTRA`; level only within ADR-0015 if pools cannot.
- [ ] **Step 8: Vạn Xuân.** Lower `damage` first, then `radius`, then raise `cooldownMs`/`cost` back; keep `hp` 500 and `baseHeal` 150. Stop at the weakest setting where `corepack pnpm test:balance chapter3-lybi` stays green (Normal ≥ 0.45 at 3-1/3-5/3-10) and chapter 3 cells stay in band. Record the numbers and why in `chapter-3/design.md` §4.2 and lần 7.
- [ ] **Step 9:** Full `corepack pnpm test:balance` → green (chapters 1–3, both floors). `corepack pnpm test` → green. Delete the backlog debt row.
- [ ] **Step 10:** Commit `fix(sim): the bot saves for star units; Van Xuan back to a defensive skill`.

### Task 4: Slow and inspire (FR-63, chapter 4 part, design §4.3)

**Files:**
- Modify: `src/core/types.ts` (`SkillEffect`), `src/core/battle/state.ts` (`Combatant`, `statusDefaults`), `src/core/battle/combat.ts` (`tickStatus`, `stepOf`), `src/core/battle/skills.ts` (`applyEffect`), `src/scenes/battle/fx/skillFx.ts` (new `"stakes"` kind), `src/scenes/battle/unitView.ts` (slow tint), `src/ui/gearInfo.ts`, `src/i18n/vi.json`
- Create: `src/core/battle/skills.chapter4.test.ts`
- Test: `src/scenes/battle/fx/skillFx.test.ts`, `src/ui/gearInfo.test.ts`

**Interfaces:**
- Produces:
  - `damage` gains `slow?: { pct: number; durationMs: number }`; new kind `{ kind: "inspire"; hpPct: number; healPct: number; durationMs: number }`.
  - `Combatant` gains `slowPct`, `slowMs`, `inspireAdd`, `inspireMs` (all 0 in `statusDefaults`).
  - Walk step = `speed × (1 + speedBonus) × (1 − slowPct)` in `stepOf` (both `move` and `retreat`); attack interval untouched.
  - `tickStatus`: `slowMs` counts down, at 0 `slowPct = 0`; `inspireMs` counts down, at 0 `maxHp −= inspireAdd`, `hp = min(hp, maxHp)`, `inspireAdd = 0`.
  - `skillFxFor`: a `damage` with `slow` → `"stakes"` (stakes rising across `skillArea`, fewer particles when reduced motion); `inspire` → `"healLeaves"`. Slowed units (`slowMs > 0`) carry a pale water tint.
  - `skillEffectText`: damage-with-slow line ("… làm chậm {pct}% trong {s} giây") and an inspire line (+{hp}% máu tối đa, hồi {heal}%, {s} giây), `power` scaling only damage and heal.

- [ ] **Step 1: Failing tests** `skills.chapter4.test.ts`:
  - "slow hits every living foe in the area, not allies": `pct` 0.4, 3000 ms.
  - "a weaker or shorter second slow keeps the stronger pct and longer time" (0.4/3000 then 0.2/1000 → 0.4, ≥ 2000 left after 1000 ms).
  - "a slowed foe walks (1 − pct) as far per tick and attacks on the same interval": compare x delta and `atkTimerMs` against an unslowed twin.
  - "slow wears off": after `durationMs` the foe walks full speed; bosses and elites are slowed too.
  - "power scales the damage, not the slow".
  - "inspire raises max hp by hpPct of current max and heals healPct × power": unit at 50/100, `hpPct` 0.2, `healPct` 0.15, power 1 → `maxHp` 120, `hp` 50 + 20 + 18 = 88.
  - "a second inspire refreshes the time, adds no max hp, heals again".
  - "inspire expiry never kills": damaged to 5 hp → after `durationMs` `maxHp` back to 100, `hp` 5, alive; a unit at 115/120 ends at 100/100.
  - "inspire skips the hero, walls, and units summoned after it".
  - "a damage effect without slow and a battle without these kinds step exactly as before" (same seed, two states, equal after 200 ticks).
- [ ] **Step 2:** `corepack pnpm vitest run src/core/battle/skills.chapter4.test.ts` → FAIL.
- [ ] **Step 3:** Implement. **Step 4:** → PASS; add `skillFx.test.ts` (`stakes` for slow damage, `healLeaves` for inspire) and `gearInfo.test.ts` cases → PASS; `corepack pnpm test`, `corepack pnpm typecheck`.
- [ ] **Step 5:** Commit `feat(battle): slow on damage skills and a temporary max-hp inspire`.

### Task 5: Rush and summon offset (FR-63, chapter 5 part, design §5.3)

**Files:**
- Modify: `src/core/types.ts`, `src/core/battle/state.ts` (`BattleState.rush`, init in `createBattle`), `src/core/battle/step.ts` (cooldown countdown, roster summon), `src/core/battle/skills.ts`, `src/sim/bot.ts` (`targetsFor`), `src/ui/gearInfo.ts`, `src/i18n/vi.json`
- Create: `src/core/battle/skills.chapter5.test.ts`
- Test: `src/sim/bot.test.ts`, `src/ui/gearInfo.test.ts`

**Interfaces:**
- Consumes: `Combatant.hasteMs/hastePct` (existing).
- Produces:
  - `haste` gains `summonCdPct?: number`; `summon` gains `offset?: number` (ally i at `heroX + (offset ?? 0) + i × spacing`, clamped as today).
  - `BattleState.rush: { speedPct: number; cdPct: number; ms: number }`, `{0,0,0}` at start. A `haste` with `summonCdPct` sets `speedPct = max(running, pct × power)`, `cdPct = max(running, summonCdPct)`, `ms = max(running, durationMs)` (a stopped rush is replaced, not maxed).
  - In `step`: unit cooldowns count down `TICK_MS × (1 + rush.cdPct)` while `rush.ms > 0`, else `TICK_MS`; then `rush.ms` counts down (at 0 the pcts reset). Skill cooldowns and `unitTotals` unchanged.
  - `export function applyRushHaste(s: BattleState, u: Combatant): void` in `skills.ts`: while `rush.ms > 0`, gives a non-hero, non-stationary player unit `hastePct = max(hastePct, rush.speedPct)`, `hasteMs = max(hasteMs, rush.ms)`. Called after `addCombatant` in `step.ts` `summon` and in the `summon` effect. `inspire` is never applied to later arrivals.
  - Bot `targetsFor`: `summon` with `offset` counts monsters around `heroX + offset` with `BOT.defaultSkillRadius`.

- [ ] **Step 1: Failing tests** `skills.chapter5.test.ts`:
  - "haste without summonCdPct leaves the rush idle" (`rush.ms` 0, behaviour as before).
  - "rush doubles the unit cooldown countdown and never goes below 0": cooldown 1000, `summonCdPct` 1 → after 300 ms 400 left; after 600 ms 0; `unitTotals` unchanged; skill cooldown counts at 1×.
  - "rush ends after durationMs and the countdown returns to 1×".
  - "a roster summon and a skill summon during the rush get haste for the time left; a wall gets none".
  - "power scales the speed, not summonCdPct".
  - "summon with offset spawns ahead of the hero": offset 160, spacing 30 → x = heroX+160, +190, +220.
  - "offset near the enemy gate and a repeated cast stay inside the lane": hero at `bases.enemy.x − 50`, repeat → 6 units, all x ≤ `bases.enemy.x`.
  - "summon without offset is unchanged" (the chapter 3 suite still passes untouched).
  - `bot.test.ts` "counts targets around heroX + offset for an offset summon".
- [ ] **Step 2:** `corepack pnpm vitest run src/core/battle/skills.chapter5.test.ts src/sim/bot.test.ts` → FAIL.
- [ ] **Step 3:** Implement; keep `step`'s existing order (invariant #2). gearInfo: haste line gains "lính hồi nhanh {pct}%" when `summonCdPct`; summon line says "phía trước" when `offset`.
- [ ] **Step 4:** → PASS; `corepack pnpm test`, `corepack pnpm typecheck`.
- [ ] **Step 5:** Commit `feat(battle): rush summon cooldowns and summon ahead of the hero`.

### Task 6: River backdrop and the watermark-erasing stage script (FR-64, design §3.1)

**Files:**
- Create: `src/art/watermark.ts`, `src/art/watermark.test.ts`, `src/art/watermarks.ts`, `scripts/stage-art.ts`
- Modify: `package.json` (`"art:stage": "tsx scripts/stage-art.ts"`), `src/scenes/ambient/spec.ts` (`AMBIENT.river` art sun decision), `src/scenes/ambient/schedule.test.ts`, `docs/03-design/invariants.md` #8 (if `artSun` added), `docs/04-state/backlog.md` (add `river_far` to the "nền PNG nặng" debt row)
- Generated: `assets/incoming/backgrounds/river_far.png`, `public/art/backgrounds/river_far.png`, `src/art/manifest.generated.ts`

**Interfaces:**
- Produces:
  - `export function patchRegion(img: Rgba, rect: [x: number, y: number, w: number, h: number]): Rgba` — each row inside the rect becomes the linear blend between the pixel just left and just right of the rect (one side only when the rect touches an edge); rect clipped to the image; pixels outside unchanged. `Rgba` from `src/art/rig/slice`.
  - `export const WATERMARKS: ReadonlyArray<{ file: string; rect: [number, number, number, number] }>` — `file` like `"backgrounds/river_far.png"`; first entry around (1222, 628) on the 1344 × 756 source, measured.
  - `corepack pnpm art:stage --from <staging dir> [name…]`: copies `<group>/<name>.png` (name = `river_far`, `ngoquyen_full`, …; no names = all) from the staging dir to `assets/incoming/<group>/`, applying `WATERMARKS` on the way. Never writes to the staging dir.

- [ ] **Step 1: Failing tests** `watermark.test.ts`: inside pixels equal the row blend; outside pixels byte-equal; a rect touching the right edge copies the left neighbour; a rect beyond the image is clipped without throwing. Run `corepack pnpm vitest run src/art/watermark.test.ts` → FAIL.
- [ ] **Step 2:** Implement `patchRegion`, `WATERMARKS`, `stage-art.ts`. Look at `river_far.png` and all 23 character `_full.png` in staging (Read the images); add an entry for every one showing the Gemini sparkle.
- [ ] **Step 3:** `corepack pnpm art:stage --from D:/DeleteByDuc/web-game/web-game-duck-paladin/.art-staging river_far`, then `corepack pnpm art:import` → `public/art/backgrounds/river_far.png` stays 1344 × 756 (only downscaled, never enlarged) with seams cross-faded; no star in the corner (view the imported file). The far layer already scales by the texture's own height (`world.ts` `drawFar`, `FAR_H / src.height`): confirm nothing else assumes 768 px for river (grep `768` in `src/scenes`).
- [ ] **Step 4:** Sun on painted river: measure `river_far`; if it paints a sun, add `artSun` (texture px of the imported 1344 × 756 file) and list it in invariant #8; if not, make the painted river add no sun (an `artSun: null` meaning "none", typed in `AmbientSpec`). Water ripples/glints already stay off on art (`water && !hasArt`); clouds, cranes, reeds stay.
- [ ] **Step 5:** `schedule.test.ts`: river with `hasArt` true stays ≤ `AMBIENT_CAP` and has no water count; reduced motion keeps everything still (follow the citadel cases). `corepack pnpm test`, `corepack pnpm typecheck` → green.
- [ ] **Step 6:** Commit `feat(art): river backdrop from AI art, with a script that erases the watermark`.

### Task 7: Chapter 4 content and art (FR-61, design §4)

**Files:**
- Create: `src/content/chapter4/{heroes,units,enemies,skills,items,cards,stages}.ts`, `src/content/chapter4.test.ts`
- Modify: `src/content/index.ts` (register; `{ id: 4, heroIds: ["ngoquyen","tranhungdao"], giftHeroIds: ["ngoquyen"], giftLevel: 26 /* placeholder, Task 9 */, dropIds: ["thuyen_moi","hoi_dien_hong","mai_cheo","mui_giao_sat"] }`), `src/i18n/vi.json` (every id, level-skill names, `ui.chapter.4` "Chương 4 · Ngô Quyền", `c4s1…c4s10`, skill info), `src/art/icons.ts` (4 gear + 4 card pictograms, as chapter 3)
- Generated (after content): `assets/incoming/{heroes,units,enemies}/<id>_full.png` for the 14 chapter 4 ids, `public/art/**`, `src/art/manifest.generated.ts`

**Interfaces:**
- Consumes: `damage.slow`, `inspire` (Task 4); `buildChapterStages` (Task 1).
- Produces (ids fixed):
  - Heroes: `ngoquyen` (affinity `river`, signature `coc_bach_dang`, units `thuy_binh_thuyen_nhe`, `linh_dong_coc`, price 0), `tranhungdao` (affinity `river`, signature `hich_tuong_si`, units `sat_that`, `thuy_binh_tran`, price > 3000). Stats a little above chapter 3's heroes.
  - Skills: `coc_bach_dang` = `damage` + `slow { pct: 0.4, durationMs: 3000 }`; `hich_tuong_si` = `inspire { hpPct: 0.2, healPct: 0.15, durationMs: 8000 }`; `thuyen_moi` = `wall` (no `baseHeal`); `hoi_dien_hong` = `shield`.
  - Items: `mai_cheo` (`"units"`, `speed`), `mui_giao_sat` (`{ unitClass: "spear" }`, `atk`).
  - Cards (requires `heroId`): `card_coc_bach_dang`, `card_hich_tuong_si` (skill power, `repeatSkill`); `card_linh_dong_coc` (unit power, max +15% hp); `card_sat_that` (unit power, max +15% atk).
  - ★ units (design §4.4): `thuy_binh_thuyen_nhe` melee fast cheap `charge` / `knockback`; `linh_dong_coc` shield guard slow / `reflect`, cost 45; `sat_that` melee high atk low hp / `cleave`, cost 45; `thuy_binh_tran` spear reach / `pierce`. Costs by the chapter 1 yardstick (hp × dps ≈ 50 per energy).
  - Enemies (design §4.5): `namhan_thuy` spear/`pierce`; `namhan_thuyen` shield slow tank/`cleave`; `namhan_trong` drummer `aura` atk + `defPct`/`tempo`; `nguyen_kycung` cavalry `role: "ranged"` fast/`volley`; `nguyen_thietky` cavalry `charge`/`stun`; `nguyen_khien` shield/`stoneskin`; `nguyen_vanho` elite/`cleave`; `nguyen_nguyensoai` boss/`cleave`. Chapter-neutral base stats "as X" (ADR-0012).
  - Stages: terrains `river, plain, village, mountain, river, plain, village, river, mountain, river`; levels `[18,19,19,20,22,22,23,24,25,26]`; gold rising from above 1200; length `{2800, 900}`, quota `{240, 20}`; pools: Southern Han only on 4-1…4-3 (`namhan_thuyen` absent on 4-1, via `EXTRA` from 4-2), `nguyen_khien` + `nguyen_thietky` from 4-4, `nguyen_kycung` from 4-6, Yuan > half the pool on 4-8…4-10; elite `nguyen_vanho` every stage; boss `nguyen_nguyensoai`. Placeholder pools until Task 9.

- [ ] **Step 1: Failing test** `chapter4.test.ts`, mirroring `chapter3.test.ts`: 10 stages, boss on 4-10 with 2 missions; terrains exact, 4 river stages; Southern Han only on 4-1…4-3, `namhan_thuyen` not on 4-1 and on 4-2, Yuan ids from 4-4, `nguyen_kycung` not before 4-6, Yuan > half on 4-8…4-10, chapter 4 enemies nowhere else; enemy flags/classes/abilities and every level-skill kind per the table; `roleOf(nguyen_kycung) === "ranged"`; `nguyen_kycung` range < `luong_cung`'s and speed > it; `nguyen_thietky` hp > `duong_ky`'s and speed < it; heroes, affinities, prices (`tranhungdao` > `maithucloan`), `heroChapter` 4; hero hp × atk > `lybi`'s; signature effects incl. `slow` and `inspire` values above; dearest ★ per hero is `linh_dong_coc` / `sat_that` (the bot saves for it); `thuy_binh_thuyen_nhe` has `charge` (so `knockback` fires); 2 common skills, 2 items, 4 gated cards with their `maxBonus`; `dropIds` exact; every id named in `vi.json`, no chapter 4 display name containing "Trung Quốc" or "Mông Cổ", `tranhungdao`'s name/description not mentioning "đồng bằng" (single `river` affinity, design §4.2); every gear id `hasIcon`; every character `ART_MANIFEST[id]?.ext === "png"` and `RIG_MANIFEST[id]` undefined.
- [ ] **Step 2:** `corepack pnpm vitest run src/content/chapter4.test.ts` → FAIL.
- [ ] **Step 3:** Write content, i18n, icons. Run → only the art assertions fail.
- [ ] **Step 4: Art, now that the ids exist.** `corepack pnpm art:stage --from D:/DeleteByDuc/web-game/web-game-duck-paladin/.art-staging ngoquyen_full tranhungdao_full thuy_binh_thuyen_nhe_full linh_dong_coc_full sat_that_full thuy_binh_tran_full namhan_thuy_full namhan_thuyen_full namhan_trong_full nguyen_kycung_full nguyen_thietky_full nguyen_khien_full nguyen_vanho_full nguyen_nguyensoai_full`, then `corepack pnpm art:import` → 14 PNGs ≤ 512 px in `public/art/`, paper cleared; `corepack pnpm art:preview` contact sheet: player ids face right, enemies left.
- [ ] **Step 5:** `chapter4.test.ts` → PASS; `corepack pnpm test` (incl. `levels.test.ts`), `corepack pnpm typecheck` → green.
- [ ] **Step 6:** Commit `feat(content): chapter 4, Ngo Quyen against the Southern Han and Yuan armies`.

### Task 8: Chapter 5 content and art (FR-62, design §5, §7.3)

**Files:**
- Create: `src/content/chapter5/{heroes,units,enemies,skills,items,cards,stages}.ts`, `src/content/chapter5.test.ts`
- Modify: `src/content/index.ts` (`{ id: 5, heroIds: ["quangtrung","leloi"], giftHeroIds: ["quangtrung"], giftLevel: 30 /* placeholder, Task 9 */, dropIds: ["hoa_phao","an_tet_som","guom_thuan_thien","co_lenh"] }`), `src/i18n/vi.json`, `src/art/icons.ts`, `src/ui/dropText.test.ts` (5-1 case), `docs/04-state/backlog.md` (§Việc tiếp theo: "5 hình chương 5" with the `ART_PENDING` ids)
- Generated (after content): the 9 chapter 5 PNGs, `public/art/**`, `src/art/manifest.generated.ts`

**Interfaces:**
- Consumes: `haste.summonCdPct`, `summon.offset`, `applyRushHaste` (Task 5); `buildChapterStages`; `dropIconRow` (Task 2).
- Produces (ids fixed):
  - Heroes: `quangtrung` (affinity `plain`, signature `than_toc`, units `tayson_vong`, `voi_tayson`, price 0), `leloi` (affinity `mountain`, signature `lam_son_tu_nghia`, units `nghia_quan_lamson`, `hoa_ho`, price > `tranhungdao`'s).
  - Skills: `than_toc` = `haste { pct: 0.6, durationMs: 6000, summonCdPct: 1 }`; `lam_son_tu_nghia` = `summon { unitId: "nghia_quan_lamson", count: 3, offset: 160, … }`; `hoa_phao` = `damage` with a large offset, medium radius; `an_tet_som` = `heal` stronger than `hoi_mau`.
  - Items: `guom_thuan_thien` (`"hero"`, `atk`, 0.20, `plusPct` 0.03), `co_lenh` (`economy`, `unitCooldown`).
  - Cards: `card_than_toc` (skill power, max bonus a further `power` modifier — no `repeatSkill`), `card_lam_son_tu_nghia` (power, `repeatSkill`), `card_voi_tayson` (unit power, max +15% hp), `card_hoa_ho` (unit power, max `pierce` 0.15).
  - ★ units (§5.4): `tayson_vong` melee fast cheap/`stoneskin`; `voi_tayson` cavalry `charge` tank/`stun` (heavier than `voi_me_linh`); `nghia_quan_lamson` spear reach cheap/`crowd`; `hoa_ho` short ranged `splash`/`pierce`. Dearest per hero: `voi_tayson`, `hoa_ho`.
  - Enemies (§5.5): `minh_giao` spear/`pierce`; `minh_hoathuong` archer short range heavy slow/`volley`; `minh_tuongtrong` drummer aura atk + `defPct`/`tempo`; `thanh_ky` cavalry `charge`/`knockback`; `thanh_khienmay` shield/`reflect`; `thanh_phao` archer very slow `splash`, range > every player unit's/`volley`; `thanh_dedoc` elite/`cleave`; `thanh_tongdoc` boss/`cleave`.
  - Stages: terrains `plain, mountain, village, citadel, plain, mountain, village, citadel, mountain, plain`; levels `[23,23,24,25,26,27,27,28,29,30]`; gold rising from above 4-10's; length `{2900, 900}`, quota `{260, 20}`; Ming only on 5-1…5-3; `thanh_ky`/`thanh_khienmay` from 5-4; `thanh_phao` via `EXTRA`, not before 5-5; Qing > half on 5-8…5-10; elite `thanh_dedoc`; boss `thanh_tongdoc`.
  - `ART_PENDING = ["thanh_khienmay", "thanh_phao", "minh_tuongtrong", "thanh_dedoc", "thanh_tongdoc"]` in `chapter5.test.ts`.

- [ ] **Step 1: Failing tests** `chapter5.test.ts` (as Task 7's, for chapter 5's tables; no display name containing "Trung Quốc") plus: every Normal level ≤ 30; `thanh_phao` range > max range over `side === "player"` units; `than_toc`/`lam_son_tu_nghia` values above; art two ways — id outside `ART_PENDING` → `ART_MANIFEST[id]?.ext === "png"`, id inside → no `ART_MANIFEST` entry and `artRequestFor(id).kind === "placeholder"`; `RIG_MANIFEST[id]` undefined for all. `dropText.test.ts` "5-1 lists chapter 5 first and sums to 28": `shown` starts with the 4 chapter 5 ids, `shown.length + more === 28`.
- [ ] **Step 2:** `corepack pnpm vitest run src/content/chapter5.test.ts src/ui/dropText.test.ts` → FAIL.
- [ ] **Step 3:** Write content, i18n, icons. **Step 4: Art:** `corepack pnpm art:stage --from D:/DeleteByDuc/web-game/web-game-duck-paladin/.art-staging quangtrung_full leloi_full tayson_vong_full voi_tayson_full nghia_quan_lamson_full hoa_ho_full minh_giao_full minh_hoathuong_full thanh_ky_full`, then `corepack pnpm art:import`; `corepack pnpm art:preview` check.
- [ ] **Step 5:** → PASS; `corepack pnpm test`, `corepack pnpm typecheck`; add the backlog row.
- [ ] **Step 6:** Commit `feat(content): chapter 5, Quang Trung against the Ming and Qing armies`.

### Task 9: Balance chapters 4–5: levels, pools, gold, gift levels, hero floors (design §6)

**Files:**
- Modify: `src/content/chapter4/stages.ts`, `src/content/chapter5/stages.ts` (`LEVELS` within the rule, `POOLS`, `EXTRA`, `GOLD`), `src/content/index.ts` (`giftLevel` 4 and 5), signature/★ numbers in `chapter4/*`, `chapter5/*` only if a floor fails, `docs/specs/chapter-1/balance-sim.md` (§Chương 4, §Chương 5 tables, lần 7 note)
- Create: `src/sim/balance/chapter4-stage-01…10.test.ts`, `chapter5-stage-01…10.test.ts` (`describeStageBalance("c4s1")` …), `chapter4-ngoquyen-c4s1/c4s5/c4s10.test.ts`, `chapter5-quangtrung-c5s1/c5s5/c5s10.test.ts` (`describeHeroFloor(id, hero, 0.45)`)

- [ ] **Step 1:** `corepack pnpm sim 200 --chapter 4` → read Giong's level on arrival at 4-1 and set chapter 4 `giftLevel` (capped at the strongest hero, as chapter 3). Same for chapter 5 (30 if the profile has reached the cap).
- [ ] **Step 2:** Tune chapter 4 `GOLD` (rising, enough for the price path to the chapter's enemy levels), `LEVELS` (rule, ≤ 30), pools/`EXTRA` until every cell is in band at 200 seeds; `corepack pnpm test:balance chapter4-ngoquyen` → floor holds (tune `coc_bach_dang` / Ngô Quyền ★ numbers if not).
- [ ] **Step 3:** Same for chapter 5 with `chapter5-quangtrung`. A Normal level above 30 needed → **stop and ask the owner**.
- [ ] **Step 4:** Full `corepack pnpm test:balance` → five chapters green, 0 timeouts, all four hero floors (Lý Bí and Hai Bà Trưng still hold). `corepack pnpm test` → green.
- [ ] **Step 5:** Write the chapter 4 and 5 tables in `balance-sim.md`. Commit `fix(balance): tune chapters 4 and 5 on the star-unit bot`.

### Task 10: e2e, docs, and the look

**Files:**
- Create: `e2e/chapters4-5.spec.ts` (mirror `e2e/chapter3.spec.ts`: a v3 save with 1-1…3-10 won opens "Chương 4 · Ngô Quyền", Ngô Quyền joins, 4-1 starts on the river; a save with 4-10 won opens "Chương 5 · Quang Trung", Quang Trung joins, the 5-1 prep panel shows a `+N` text from `texts(page)`; Trần Hưng Đạo is on sale once chapter 4 is open)
- Modify: `README.md` `## Features` (one English bullet for chapters 4–5), `docs/02-requirements/scope.md` (FR-61…FR-65 → xong), `docs/01-product/glossary.md` (làm chậm `slow`, hịch `inspire`, thần tốc `rush`, phục binh `summon.offset`), `docs/04-state/backlog.md` (§Đang làm), `docs/03-design/invariants.md` only if an invariant changed

- [ ] **Step 1:** `corepack pnpm e2e` (with the pnpm shim on PATH) → new spec PASS, existing specs still PASS.
- [ ] **Step 2:** Controller (Claude in Chrome, `corepack pnpm dev`), at 375/768/1024/1440: Hub chapter 4 and 5 tabs; 3-1 and 5-1 prep drop rows (no overlap, `+N`), 1-1 row; a 4-1 river battle (painted backdrop, sun/glow sane, reeds on a believable bank, reduced motion still); Cọc Bạch Đằng stakes and the slow tint; Hịch tướng sĩ; Thần tốc streaks and the faster cooldown rings; Lam Sơn ambushers appearing ahead; a chapter 5 stage with a placeholder enemy; Shop with Trần Hưng Đạo / Lê Lợi locked then on sale. Divergences go back to the owning task or, if deliberate, to backlog §Nợ kỹ thuật.
- [ ] **Step 3:** Docs above. `corepack pnpm typecheck`, `corepack pnpm test`, `corepack pnpm test:balance`, `corepack pnpm e2e` all green.
- [ ] **Step 4:** Commit `docs(chapters-4-5): features, scope and backlog after chapters 4 and 5`.
- [ ] **Step 5:** `superpowers:requesting-code-review` → `superpowers:verification-before-completion` → `superpowers:finishing-a-development-branch`.
