# Chương 1 · Kế hoạch 1/4: Lõi luật chơi (rules core)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây toàn bộ luật chơi của chương 1 bằng TypeScript thuần trong `src/core/`. Phần này test được bằng Vitest và chạy được mô phỏng trận không cần màn hình.

**Architecture:** Core là thư viện thuần, không import Phaser hay DOM. Core chạy bước cố định 60 lần/giây với RNG có seed. Trận đánh là một `BattleState` đổi được, nhận `Command[]` và phát ra `BattleEvent[]`. Phần ngoài trận (`Profile`) gồm các hàm thuần, trả về profile mới hoặc lỗi. Nội dung chương 1 là dữ liệu có kiểu trong `src/content/`.

**Tech Stack:** TypeScript (strict), Vite, Vitest, tsx (chạy script mô phỏng), pnpm 10.

**Spec:** `docs/specs/chapter-1/design.md`. Các quyết định nền: ADR-0001, ADR-0002, ADR-0003.

**Thứ tự 4 kế hoạch của chương 1:**
- **1 · Lõi luật chơi:** file này.
- **2 · Trận đánh chơi được:** Phaser, HUD v4, camera, minimap, input cảm ứng và phím. Trước đó phải chạy `design-bootstrap`.
- **3 · Ngoài trận:** bản đồ, chuẩn bị, cửa hàng, doanh trại, lò rèn, chọn thẻ, lưu localStorage.
- **4 · Hình vector Đông Hồ + rig, các địa hình, cân bằng 10 màn.**

## Global Constraints

- pnpm 10. Ghim `packageManager` trong `package.json`. Chỉ commit `pnpm-lock.yaml`.
- `src/core/**` và `src/content/**` **không được** import `phaser`, và không dùng `window`/`document`/`localStorage`. Task 1 có test kiểm điều này.
- Mọi số ngẫu nhiên trong core lấy từ `Rng` có seed. Không dùng `Math.random`.
- Mọi số cân bằng nằm trong `src/core/balance.ts` hoặc `src/content/`. Không có số "ma thuật" trong logic.
- Phím mặc định (spec 5.13): lính `1…0`, skill chung `J K L`, skill riêng `Space`. Core chỉ cần biết số thứ tự ô; việc gắn phím thuộc kế hoạch 2.
- Level anh hùng và lính: **1–20**. Cường hóa skill và item: **+0…+10**. Tối đa **5** nguyên liệu. Thất bại thì **giữ nguyên cấp**, mất nguyên liệu và vàng.
- Tỷ lệ cường hóa tối đa: +1 100% · +2 90% · +3 80% · +4 65% · +5 50% · +6 35% · +7 25% · +8 15% · +9 8% · +10 4%.
- Độ khó: hệ số hồi năng lượng máy Dễ 0.7 · Thường 1.0 · Khó 1.4. Hệ số vàng 0.8 · 1.0 · 1.5. Thua nhận 25% vàng.
- Tăng theo màn: máu và công +8%/màn; tốc độ +2%/màn, tối đa +20%; kích thước +3%/màn, tối đa +25%.
- Buff địa hình: +15% cho anh hùng hợp địa hình và lính ★ của người đó. Ngoài địa hình được buff, lính ★ dùng **cùng thước đo giá → sức mạnh** với lính chung.
- Commit theo Conventional Commits, tiêu đề tiếng Anh, scope theo khu vực (`feat(core):`, `test(core):`, `chore(build):`).

## Review Focus

1. **Bước thời gian khổng lồ** (chuyển tab rồi quay lại sau 30 giây): `advance()` phải kẹp elapsed ≤ 250 ms. Không được để lính "dịch chuyển" xuyên kết giới, hay máy tung một lúc cả round. Test ở Task 4.
2. **Bấm nhiều nút cùng một tick** (cảm ứng đa điểm): hai lệnh `summon` cùng loại trong một step thì chỉ ra một con (vì có hồi chiêu). Năng lượng không bao giờ âm. Test ở Task 4.
3. **Bản lưu hỏng hoặc của phiên bản lạ**: `parseSave` không bao giờ ném lỗi. Nó trả profile mới với `status: 'corrupt'`. Test ở Task 11.
4. **Nguyên liệu cường hóa không hợp lệ**: trùng uid, chính món đang cường hóa, món đang đeo, hoặc nhiều hơn 5 món thì bị từ chối, và profile không đổi. Test ở Task 10.
5. **Mua khi thiếu vàng hoặc bấm mua hai lần**: hàm mua là hàm thuần. Thiếu vàng thì trả `{ok:false, reason:'insufficientGold'}` và profile không đổi. Mua anh hùng đã có thì trả `alreadyOwned`. Test ở Task 9.

---

### Task 1: Dựng dự án và RNG có seed

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts` (chỉ `export {}`; kế hoạch 2 sẽ thay)
- Create: `src/core/rng.ts`
- Test: `src/core/rng.test.ts`, `src/core/purity.test.ts`
- Modify: `.gitignore`: thêm `node_modules/`, `dist/`, `.worktrees/`, `.superpowers/`
- Modify: `docs/03-design/architecture.md`: điền mục module theo cây thư mục ở spec §8, đổi trạng thái sang 🟡

**Interfaces:**
- Produces: `interface Rng { next(): number; int(min: number, maxInclusive: number): number; pick<T>(items: readonly T[]): T; state(): number }`, `createRng(seed: number): Rng`, `restoreRng(state: number): Rng`

- [ ] **Step 1:** `pnpm init`, ghim `"packageManager": "pnpm@<bản pnpm -v hiện có>"`, rồi `pnpm add -D typescript vite vitest tsx`. Thêm các script `"test": "vitest run"`, `"typecheck": "tsc --noEmit"`, `"dev": "vite"`, `"build": "tsc --noEmit && vite build"`, `"sim": "tsx scripts/sim.ts"`. `tsconfig` bật `strict`, `noUncheckedIndexedAccess`, `module: ESNext`, `moduleResolution: bundler`, `target: ES2022`.
- [ ] **Step 2: Viết test.** Trong `rng.test.ts`:
  - `same seed → same sequence`: hai `createRng(42)` cho ra 100 giá trị `next()` giống hệt nhau.
  - `next in [0,1)`: 10 000 lần, mọi giá trị ≥ 0 và < 1.
  - `int bounds inclusive`: 10 000 lần `int(3,6)` cho ra đúng tập {3,4,5,6}.
  - `restore continues sequence`: lấy `state()` sau 5 lần gọi, `restoreRng(s).next()` bằng lần gọi thứ 6 của rng gốc.
- [ ] **Step 3: Viết test** `purity.test.ts`: đọc đệ quy mọi file `.ts` trong `src/core` và `src/content` (dùng `fs`, trừ file `*.test.ts`), rồi assert không file nào khớp `/from ['"]phaser['"]|\bwindow\.|\bdocument\.|\blocalStorage\b|Math\.random/`.
- [ ] **Step 4:** chạy `pnpm test`. Kỳ vọng: FAIL vì chưa có `rng.ts`.
- [ ] **Step 5:** viết `src/core/rng.ts` theo thuật toán mulberry32. `state()` trả trạng thái nội bộ 32-bit.
- [ ] **Step 6:** chạy `pnpm test && pnpm typecheck`. Kỳ vọng: PASS.
- [ ] **Step 7:** commit `chore(build): scaffold vite + vitest project with seeded rng`.

---

### Task 2: Kiểu nội dung, hằng số cân bằng, công thức chỉ số

**Files:**
- Create: `src/core/types.ts`, `src/core/balance.ts`, `src/core/stats.ts`
- Test: `src/core/stats.test.ts`

**Interfaces:**
- Produces (`types.ts`):
  ```ts
  type TerrainId = 'village' | 'plain' | 'bamboo' | 'mountain' | 'river';
  type Difficulty = 'easy' | 'normal' | 'hard';
  type UnitClass = 'infantry' | 'spear' | 'cavalry' | 'archer' | 'shield' | 'support';
  interface CombatStats { hp: number; atk: number; atkIntervalMs: number; range: number; speed: number; size: number }
  type UnitAbility =
    | { kind: 'heal'; amount: number; radius: number }
    | { kind: 'aura'; stat: 'atk' | 'speed'; pct: number; radius: number }
    | { kind: 'splash'; radius: number }
    | { kind: 'charge'; bonusPct: number };
  interface UnitDef { id: string; side: 'player' | 'enemy'; unitClass: UnitClass; cost: number; cooldownMs: number; stats: CombatStats; heroId?: string; unlockPrice?: number; levelPriceBase?: number; ability?: UnitAbility; elite?: boolean; boss?: boolean }
  interface HeroDef { id: string; affinity: TerrainId; stats: CombatStats; signatureSkillId: string; uniqueUnitIds: string[]; price: number; levelPriceBase: number }
  type SkillEffect =
    | { kind: 'damage'; amount: number; radius: number; offset: number }
    | { kind: 'heal'; amount: number }
    | { kind: 'shield'; amount: number; durationMs: number }
    | { kind: 'unitEnergy'; amount: number }
    | { kind: 'haste'; pct: number; durationMs: number }
    | { kind: 'wall'; hp: number; damage: number; radius: number; durationMs: number };
  interface SkillDef { id: string; cost: number; cooldownMs: number; effect: SkillEffect; plusPct: number; price: number; signature: boolean }
  type StatKey = keyof CombatStats | 'unitEnergyRegen' | 'skillEnergyRegen' | 'baseHp' | 'goldGain' | 'respawnMs';
  type ModTarget = 'units' | 'hero' | 'base' | 'economy' | { unitClass: UnitClass } | { unitId: string } | { skillId: string };
  interface Modifier { target: ModTarget; stat: StatKey | 'power'; pct: number }
  interface ItemDef { id: string; price: number; mods: Modifier[]; plusPct: number }
  type SpecialBonus = { kind: 'pierce'; pct: number } | { kind: 'repeatSkill'; skillId: string } | { kind: 'killEnergy'; amount: number };
  interface CardDef { id: string; maxLevel: number; perLevel: Modifier; maxBonus: Modifier | SpecialBonus; requires?: { heroId?: string; unitId?: string } }
  type MissionKind = 'kill' | 'summon' | 'cast' | 'holdBase';
  interface MissionTemplate { kind: MissionKind; target: number }
  interface DropEntry { kind: 'skill' | 'item'; defId: string; plus: [number, number]; weight: number }
  interface StageDef { id: string; chapter: number; index: number; terrain: TerrainId; length: number; rounds: [number, number]; quotaPerRound: number; boss: boolean; enemyPool: string[]; eliteId: string; bossId?: string; goldReward: number; missions: number; drops?: DropEntry[] }
  interface ContentIndex { units: Record<string, UnitDef>; heroes: Record<string, HeroDef>; skills: Record<string, SkillDef>; items: Record<string, ItemDef>; cards: Record<string, CardDef>; stages: StageDef[]; missionTemplates: MissionTemplate[]; giftHeroIds: string[]; starterUnitIds: string[] }
  ```
- Produces (`balance.ts`): hằng `DIFFICULTY: Record<Difficulty, { enemyRegen: number; gold: number }>`, `STAGE_SCALING = { hpAtkPerStage: 0.08, speedPerStage: 0.02, speedCap: 0.2, sizePerStage: 0.03, sizeCap: 0.25 }`, `LEVEL = { min: 1, max: 20, statPctPerLevel: 0.06, priceGrowth: 1.25 }`, `TERRAIN_BUFF_PCT = 0.15`, `ENHANCE = { maxPlus: 10, maxRate: [1, 0.9, 0.8, 0.65, 0.5, 0.35, 0.25, 0.15, 0.08, 0.04], maxMaterials: 5 }`, `LOSS_GOLD_PCT = 0.25`, `RESPAWN_MS = 5000`, `ROUND_PAUSE_MS = 3000`, `TICK_MS = 1000 / 60`, `MAX_ELAPSED_MS = 250`, `BARRIER_OFFSET = 60`, `ENERGY = { unitMax: 100, unitRegenPerSec: 8, skillMax: 100, skillRegenPerSec: 5, enemyMax: 100, enemyRegenPerSec: 7 }`
- Produces (`stats.ts`): `levelMultiplier(level: number): number`, `stageMultiplier(stage: StageDef): { hpAtk: number; speed: number; size: number }`, `unitPower(s: CombatStats): number`, `levelPrice(base: number, level: number): number`, `resolveStats(base: CombatStats, opts: { level: number; buffed: boolean; mods: Modifier[]; match: (t: ModTarget) => boolean }): CombatStats`, `sumPct(mods: Modifier[], stat: StatKey | 'power', match: (t: ModTarget) => boolean): number`

- [ ] **Step 1: Viết test** `stats.test.ts`:
  - `levelMultiplier(1) === 1`, `levelMultiplier(20)` gần bằng `1 + 19 * 0.06`, `levelMultiplier(0)` và `levelMultiplier(25)` bị kẹp về 1 và 20.
  - `stageMultiplier({index:1})` → `{hpAtk:1, speed:1, size:1}`. `index:6` → hpAtk gần bằng `1.08 ** 5`. `index:20` → speed `1.2`, size `1.25` (đã chạm trần).
  - `levelPrice(100, 1) === 100`, `levelPrice(100, 3) === 156` (làm tròn `100 * 1.25 ** 2`).
  - `resolveStats` với `buffed: true` nhân hp và atk với 1.15. Một modifier `{target:'units', stat:'atk', pct:0.1}` khớp `match` thì cộng thêm 10%. `stat:'power'` áp lên cả hp lẫn atk.
  - `unitPower({hp:100, atk:10, atkIntervalMs:1000, ...}) === 100 * 10 / 1` (công thức: `hp * atk * 1000 / atkIntervalMs / 1000`, tức là hp × dps).
- [ ] **Step 2:** chạy `pnpm test src/core/stats.test.ts`. Kỳ vọng: FAIL.
- [ ] **Step 3:** viết `types.ts`, `balance.ts` và các hàm trong `stats.ts` theo đúng chữ ký trên. Các phần trăm (level, buff, mods) **cộng dồn rồi nhân một lần**: `base * levelMul * (1 + buff + Σpct)`.
- [ ] **Step 4:** chạy test và `pnpm typecheck`. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add content types, balance constants and stat formulas`.

---

### Task 3: Năng lượng

**Files:**
- Create: `src/core/energy.ts`
- Test: `src/core/energy.test.ts`

**Interfaces:**
- Produces: `interface EnergyPool { value: number; max: number; regenPerSec: number }`, `createPool(max: number, regenPerSec: number, start?: number): EnergyPool`, `tickPool(p: EnergyPool, dtMs: number): void`, `trySpend(p: EnergyPool, cost: number): boolean`, `addEnergy(p: EnergyPool, amount: number): void`

- [ ] **Step 1: Viết test:**
  - regen 10/s, sau 500 ms thì `value` tăng đúng 5.
  - Không vượt `max`.
  - `trySpend(p, 30)` khi `value=20` trả `false` và `value` vẫn là 20. Khi `value=30` trả `true` và `value` về 0.
  - `addEnergy` kẹp theo `max`.
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** viết `energy.ts`.
- [ ] **Step 4:** chạy test. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add energy pools`.

---

### Task 4: Trận đánh: thế giới, lính, nhà, kết giới, thắng/thua

**Files:**
- Create: `src/core/battle/state.ts`, `src/core/battle/step.ts`, `src/core/battle/combat.ts`
- Test: `src/core/battle/step.test.ts`, `src/core/testFixtures.ts` (ContentIndex tối thiểu chỉ dùng cho test, gồm 2 anh hùng giả, mỗi người 1 lính ★, 2 lính chung, 2 quái, 1 elite, 1 boss, 2 skill, 1 item, 3 thẻ. Các task sau mở rộng file này thay vì tạo fixture mới)

**Interfaces:**
- Consumes: `Rng` (Task 1); `types`, `balance`, `stats` (Task 2); `energy` (Task 3)
- Produces:
  ```ts
  interface Combatant { id: number; side: 'player' | 'enemy'; unitId: string; x: number; hp: number; stats: CombatStats; unitClass: UnitClass; atkTimerMs: number; ability?: UnitAbility; isHero?: boolean }
  interface BaseState { hp: number; maxHp: number; x: number }
  type BattlePhase = 'fighting' | 'roundPause' | 'won' | 'lost';
  interface RosterEntry { def: UnitDef; level: number }
  interface BattleConfig { content: ContentIndex; stage: StageDef; difficulty: Difficulty; hero: { def: HeroDef; level: number }; roster: RosterEntry[]; skills: { signature: SkillDef; slots: ({ def: SkillDef; plus: number } | null)[] }; mods: Modifier[]; specials: SpecialBonus[]; seed: number }
  type Command = { type: 'move'; dir: -1 | 0 | 1 } | { type: 'summon'; rosterIndex: number } | { type: 'cast'; slot: 0 | 1 | 2 | 'sig' };
  type BattleEvent =
    | { type: 'spawned'; id: number; side: 'player' | 'enemy'; unitId: string }
    | { type: 'died'; id: number; side: 'player' | 'enemy'; unitId: string }
    | { type: 'baseHit'; side: 'player' | 'enemy' }
    | { type: 'roundStarted'; round: number }
    | { type: 'barrierDown' }
    | { type: 'skillCast'; skillId: string; x: number }
    | { type: 'missionComplete'; index: number }
    | { type: 'heroDied' } | { type: 'heroRespawned' }
    | { type: 'ended'; result: 'won' | 'lost' };
  interface BattleState { cfg: BattleConfig; rng: Rng; nowMs: number; phase: BattlePhase; phaseTimerMs: number; round: number; roundsTotal: number; barrierUp: boolean; nextId: number; units: Combatant[]; bases: { player: BaseState; enemy: BaseState }; energy: { unit: EnergyPool; skill: EnergyPool; enemy: EnergyPool }; cooldowns: { units: number[]; skills: Record<string, number> }; events: BattleEvent[] }
  createBattle(cfg: BattleConfig): BattleState;
  step(s: BattleState, commands: readonly Command[]): void;          // đúng một TICK_MS
  advance(s: BattleState, elapsedMs: number, commands: readonly Command[]): void; // kẹp MAX_ELAPSED_MS, lệnh áp ở step đầu
  ```
  Các task 5, 6, 8 thêm trường `hero`, `ai`, `missions` vào `BattleState`. Task 7 thêm `shield: number`, `hasteMs: number`, `stationary: boolean` vào `Combatant`.

Luật cần hiện thực (spec 5.2, 5.3, 5.6):
- Nhà ta ở `x = 0`, nhà địch ở `x = stage.length`. Kết giới đứng ở `stage.length - BARRIER_OFFSET`.
- Lính đi theo hướng của phe mình với tốc độ `stats.speed` (đơn vị/giây). Gặp đối phương trong `range` thì dừng lại và đánh mỗi `atkIntervalMs`.
- Khi `barrierUp`, lính ta **dừng ở kết giới** và nhà địch không nhận sát thương.
- Nhà nhận sát thương khi lính đối phương tới trong tầm. Nhà ta hết máu thì `ended: lost`, nhà địch hết máu thì `ended: won`. Sau khi `phase` là `won` hoặc `lost`, `step` không làm gì nữa.
- `summon` lấy `roster[rosterIndex]` và chỉ chạy khi cooldown của ô đó bằng 0 và `trySpend` thành công. Chỉ số tính bằng `resolveStats`, `buffed` khi `def.heroId === hero.id` và `hero.affinity === stage.terrain`.
- `events` bị xóa ở đầu mỗi `step`. `advance` gom events của mọi step con.

- [ ] **Step 1: Viết test** (dùng `testFixtures.ts`, gồm 1 lính ta cận chiến, 1 lính địch, stage dài 1000, 1 round):
  - `summon spends energy and spawns at x=0`: có event `spawned`, `energy.unit.value` giảm đúng `cost`.
  - `two summons same tick spawn once` *(Review Focus 2)*: gửi 2 lệnh `summon` cùng `rosterIndex` trong một `step` → đúng 1 `spawned`, và năng lượng ≥ 0.
  - `insufficient energy does nothing`.
  - `units stop at barrier while barrierUp`: một lính ta chạy 60 s → `x ≤ length - BARRIER_OFFSET`, máu nhà địch không đổi.
  - `huge elapsed is clamped` *(Review Focus 1)*: `advance(s, 30000, [])` chỉ chạy `floor(250 / TICK_MS)` step, kiểm bằng `nowMs` tăng ≤ 250.
  - `melee fight resolves`: lính ta và lính địch gặp nhau, bên yếu hơn chết, có event `died`.
  - `player base destroyed → lost`: đặt `bases.player.hp = 1` cạnh một lính địch → `phase === 'lost'` và có `ended`.
  - `enemy base destroyed when barrier down → won`.
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** hiện thực `createBattle`, `step`, `advance` và phần đi/đánh trong `combat.ts`. Mục tiêu của mỗi lính là đối phương gần nhất phía trước, nằm trong `range`.
- [ ] **Step 4:** chạy test. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add battle world with bases, barrier and combat`.

---

### Task 5: Anh hùng: di chuyển, tự đánh, hồi sinh

**Files:**
- Create: `src/core/battle/hero.ts`
- Modify: `src/core/battle/state.ts` (thêm `hero`), `src/core/battle/step.ts`
- Test: `src/core/battle/hero.test.ts`

**Interfaces:**
- Produces: `interface HeroState { combatantId: number | null; x: number; moveDir: -1 | 0 | 1; respawnMs: number }`, thêm vào `BattleState` trường `hero: HeroState`. Anh hùng là một `Combatant` có `isHero: true`, để dùng chung đường đánh nhau.

Luật: lệnh `move` đặt `moveDir`. Anh hùng không vượt khỏi `[0, barrierX]` khi kết giới còn, và `[0, length]` khi kết giới đã vỡ. Anh hùng tự đánh như lính, nhưng không tự đi: chỉ đi theo `moveDir`. Hết máu thì có event `heroDied`, sau `RESPAWN_MS` (đã áp modifier `respawnMs`) hồi sinh ở `x = 0` với đầy máu và event `heroRespawned`. Anh hùng ngã **không** làm thua trận.

- [ ] **Step 1: Viết test:** di chuyển phải 1 s thì `x` tăng bằng `speed`; không vượt kết giới; chết rồi sau 5000 ms thì hồi sinh ở 0; trận vẫn là `fighting` khi anh hùng chết; được buff địa hình thì `stats.atk` lớn hơn 15%.
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** hiện thực.
- [ ] **Step 4:** chạy test. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add hero control, auto-attack and respawn`.

---

### Task 6: Máy địch, round, độ khó, quái mạnh dần

**Files:**
- Create: `src/core/battle/enemyAi.ts`
- Modify: `src/core/battle/state.ts` (thêm `ai`), `src/core/battle/step.ts`
- Test: `src/core/battle/enemyAi.test.ts`

**Interfaces:**
- Produces: `interface AiState { spentThisRound: number; quota: number; pendingSpawnId: string | null }`, thêm `ai: AiState` vào `BattleState`, `pickEnemy(s: BattleState): UnitDef` (dùng `s.rng`)

Luật (spec 5.2, 5.7, 5.8):
- `roundsTotal = rng.int(stage.rounds[0], stage.rounds[1])`, tính ở `createBattle`.
- Năng lượng máy hồi với `ENERGY.enemyRegenPerSec * DIFFICULTY[d].enemyRegen`.
- Ở các round không phải round cuối: máy chọn ngẫu nhiên một quái trong `enemyPool` (giữ nó làm `pendingSpawnId` cho tới khi đủ năng lượng) rồi tung ra. Cộng `cost` vào `spentThisRound`. Khi `spentThisRound ≥ quota` thì `phase = 'roundPause'` trong `ROUND_PAUSE_MS`, rồi sang round sau và phát `roundStarted`. Lính đang có trên sân giữ nguyên.
- **Round cuối:** khi bắt đầu thì `barrierUp = false`, phát `barrierDown`, và tung ngay `eliteId` (hoặc `bossId` ở màn trùm) không tốn năng lượng. Sau đó máy tiếp tục tung quân không giới hạn quota cho tới khi trận kết thúc.
- Chỉ số quái = `resolveStats(base, { level: 1, buffed: false, mods: [], ... })`, sau đó nhân hp và atk với `stageMultiplier.hpAtk`, speed với `.speed`, size với `.size`.

- [ ] **Step 1: Viết test:**
  - `same seed same spawn sequence` (5 lần tung đầu tiên giống nhau).
  - `hard spawns faster than easy`: sau 60 s, số quái tung ra ở `hard` > `normal` > `easy`, cùng seed.
  - `round advances after quota with pause`.
  - `final round drops barrier and spawns elite`.
  - `boss stage spawns bossId on final round`.
  - `enemies at stage 6 have hp × 1.08^5`.
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** hiện thực.
- [ ] **Step 4:** chạy test. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add enemy ai with rounds, difficulty and stage scaling`.

---

### Task 7: Kỹ năng (skill riêng + 3 ô) và hiệu ứng

**Files:**
- Create: `src/core/battle/skills.ts`
- Modify: `src/core/battle/step.ts`
- Test: `src/core/battle/skills.test.ts`

**Interfaces:**
- Produces: `castSkill(s: BattleState, slot: 0 | 1 | 2 | 'sig'): boolean`, `skillPower(def: SkillDef, plus: number, mods: Modifier[]): number` (`= 1 + plus * def.plusPct + Σ mods khớp {skillId}`)

Luật: dùng skill tốn `energy.skill` và có cooldown riêng theo `skillId`. Ô trống hoặc thiếu năng lượng thì không làm gì. Hiệu ứng tính quanh vị trí anh hùng (`x + offset`):
- `damage`: trúng mọi quái trong `radius`.
- `heal`: hồi cho mọi lính ta và anh hùng.
- `shield`: giáp tạm, hấp thụ sát thương trước máu.
- `unitEnergy`: cộng năng lượng lính.
- `haste`: tăng tốc lính ta.
- `wall`: tạo một combatant phe ta đứng yên, không đánh. Khi xuất hiện, nó gây `damage` trong `radius`.

Lượng của mọi hiệu ứng nhân với `skillPower`. Có `SpecialBonus` `repeatSkill` của đúng skill đó thì hiệu ứng chạy 2 lần. Skill riêng luôn có `plus = 0`.

- [ ] **Step 1: Viết test:** cast thành công trừ năng lượng và đặt cooldown; cast lần hai trong cooldown thì trả `false`; `damage` chỉ trúng quái trong bán kính; `plus 5` với `plusPct 0.1` gây sát thương ×1.5; `repeatSkill` gây gấp đôi; `wall` chặn quái đi qua cho tới khi bị phá.
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** hiện thực.
- [ ] **Step 4:** chạy test. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add hero skills and effects`.

---

### Task 8: Nhiệm vụ nhỏ và chia thẻ

**Files:**
- Create: `src/core/battle/missions.ts`, `src/core/cards.ts`
- Modify: `src/core/battle/state.ts` (thêm `missions`), `src/core/battle/step.ts`
- Test: `src/core/battle/missions.test.ts`, `src/core/cards.test.ts`

**Interfaces:**
- Produces:
  - `interface MissionState { kind: MissionKind; target: number; progress: number; done: boolean }`; thêm `missions: MissionState[]` vào `BattleState`. Chọn `stage.missions` mẫu bằng rng ở `createBattle`, không trùng nhau.
  - `applyCardMidBattle(s: BattleState, mods: Modifier[], specials: SpecialBonus[]): void`: thêm vào `cfg.mods`/`cfg.specials`, tính lại chỉ số anh hùng và tốc độ hồi năng lượng. Lính đã ra sân giữ nguyên, lính ra sau dùng chỉ số mới.
  - `rollCardOffer(rng: Rng, content: ContentIndex, owned: { cards: Record<string, number>; heroes: string[]; units: string[] }, count = 3): string[]`
  - `cardModifiers(content: ContentIndex, cards: Record<string, number>): { mods: Modifier[]; specials: SpecialBonus[] }`

Luật (spec 5.10):
- `kill` đếm quái chết, `summon` đếm lính đã triệu, `cast` đếm skill đã dùng.
- `holdBase`: mỗi lần qua hết một round mà máu nhà ta ≥ `target`% thì progress +1, `target` lớn hơn 1 coi là phần trăm.
- Đạt mục tiêu thì `done` và phát `missionComplete` **đúng một lần**.
- `rollCardOffer` bỏ thẻ đã đạt `maxLevel` và thẻ có `requires` mà người chơi chưa sở hữu. Không trùng nhau. Nếu ít hơn `count` thẻ hợp lệ thì trả ít hơn, mảng rỗng nghĩa là "thưởng vàng" (kế hoạch 3 xử lý).
- `cardModifiers`: mỗi cấp nhân `perLevel.pct`. Đạt `maxLevel` thì cộng thêm `maxBonus`.

- [ ] **Step 1: Viết test:** nhiệm vụ kill 3 thì sau 3 quái chết có đúng 1 event; offer không chứa thẻ đã tối đa, không chứa thẻ của Sơn Tinh khi chưa sở hữu Sơn Tinh, không có thẻ trùng; khi mọi thẻ đã tối đa thì trả `[]`; `cardModifiers` với thẻ cấp 3/5 có `pct = 3 × perLevel.pct` và chưa có maxBonus, cấp 5/5 thì có maxBonus; `applyCardMidBattle` làm lính triệu ra sau mạnh hơn lính đã có.
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** hiện thực.
- [ ] **Step 4:** chạy test. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add missions and card offers`.

---

### Task 9: Profile và kinh tế ngoài trận

**Files:**
- Create: `src/core/profile.ts`
- Test: `src/core/profile.test.ts`

**Interfaces:**
- Produces:
  ```ts
  interface GearInstance { uid: string; kind: 'skill' | 'item'; defId: string; plus: number }
  interface HeroLoadout { items: (string | null)[]; skills: (string | null)[] } // 2 items, 3 skills
  interface Profile { version: 1; gold: number; heroes: Record<string, { level: number }>; units: Record<string, { level: number }>; gear: GearInstance[]; loadouts: Record<string, HeroLoadout>; cards: Record<string, number>; stages: Record<string, Difficulty>; settings: { volume: number }; nextUid: number }
  type Fail = { ok: false; reason: 'insufficientGold' | 'notOwned' | 'alreadyOwned' | 'maxLevel' | 'invalid' };
  type Result<T = Profile> = { ok: true; profile: T } | Fail;
  newProfile(content: ContentIndex): Profile;
  buyHero(p: Profile, c: ContentIndex, heroId: string): Result;          // cấp luôn lính ★ ở level 1
  levelHero(p: Profile, c: ContentIndex, heroId: string): Result;        // giá levelPrice(def.levelPriceBase, level hiện tại)
  unlockUnit(p: Profile, c: ContentIndex, unitId: string): Result;       // chỉ lính chung có unlockPrice
  levelUnit(p: Profile, c: ContentIndex, unitId: string): Result;
  buyGear(p: Profile, c: ContentIndex, kind: 'skill' | 'item', defId: string, plus?: number): Result; // giá = price × (1 + plus × 0.5)
  equip(p: Profile, heroId: string, slot: { kind: 'skill' | 'item'; index: number }, uid: string | null): Result; // gỡ món đó khỏi anh hùng khác
  isEquipped(p: Profile, uid: string): boolean;
  stageReward(c: ContentIndex, stage: StageDef, d: Difficulty, won: boolean, goldGainPct: number): number;
  applyStageResult(p: Profile, c: ContentIndex, stage: StageDef, d: Difficulty, won: boolean, rng: Rng, goldGainPct: number): { profile: Profile; gold: number; drop: GearInstance | null };
  chooseCard(p: Profile, c: ContentIndex, cardId: string): Result;      // +1 cấp, maxLevel thì 'maxLevel'
  rosterFor(p: Profile, c: ContentIndex, heroId: string): RosterEntry[]; // lính chung đã mở + lính ★ của anh hùng, theo thứ tự cost tăng dần
  ```

Luật (spec 5.6, 5.7, 5.11):
- `newProfile` tặng `giftHeroIds` cùng lính ★ của họ, mở `starterUnitIds` (Dân binh), `gold = 0`.
- Mọi hàm là **thuần**: không sửa `p`, lỗi thì profile không đổi.
- Thưởng = `goldReward × DIFFICULTY.gold × (won ? 1 : LOSS_GOLD_PCT) × (1 + goldGainPct)`, làm tròn xuống.
- Thắng thì `stages[id]` = độ khó cao hơn giữa độ khó cũ và độ khó vừa thắng.
- `drop` chỉ có khi thắng màn `boss` có `drops`: bốc theo `weight`, `plus = rng.int(range)`.

- [ ] **Step 1: Viết test:**
  - (dùng `testFixtures.ts`) `newProfile` có anh hùng được tặng, lính ★ của người đó, và lính khởi đầu.
  - `buyHero` khi thiếu vàng → `insufficientGold` và profile cũ không đổi (so bằng `toEqual` với bản sao) *(Review Focus 5)*.
  - Mua anh hùng lần hai → `alreadyOwned` *(Review Focus 5)*.
  - Mua anh hùng thứ hai thì có luôn lính ★ của người đó ở level 1.
  - `levelUnit` ở level 20 → `maxLevel`.
  - Lính ★ không `unlockUnit` được → `invalid`.
  - `equip` một item sang anh hùng B thì món đó tự gỡ khỏi anh hùng A.
  - Thua ở normal nhận 25%.
  - Thắng easy sau khi đã thắng hard thì vẫn giữ `hard`.
  - Trùm có drops thì luôn ra món với `plus` trong khoảng.
  - `rosterFor` sắp theo cost và không có lính chưa mở.
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** hiện thực.
- [ ] **Step 4:** chạy test. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add profile economy for heroes, units, gear and rewards`.

---

### Task 10: Lò rèn: cường hóa có tỷ lệ

**Files:**
- Create: `src/core/forge.ts`
- Test: `src/core/forge.test.ts`

**Interfaces:**
- Consumes: `Profile`, `GearInstance`, `isEquipped` (Task 9), `Rng`, `ENHANCE`
- Produces:
  ```ts
  materialValue(c: ContentIndex, g: GearInstance): number;   // giá gốc của def × (1 + plus × 0.5)
  requiredValue(c: ContentIndex, target: GearInstance): number; // giá gốc × (target.plus + 1)
  enhanceCost(c: ContentIndex, target: GearInstance): number;   // round(giá gốc × 0.2 × (target.plus + 1))
  previewEnhance(p: Profile, c: ContentIndex, targetUid: string, materialUids: string[]): { ok: true; rate: number; fill: number; gold: number } | Fail;
  enhance(p: Profile, c: ContentIndex, targetUid: string, materialUids: string[], rng: Rng): { ok: true; profile: Profile; success: boolean } | Fail;
  ```

Luật (spec 5.11a): `fill = min(1, Σ materialValue / requiredValue)`, `rate = ENHANCE.maxRate[target.plus] × fill`. Thành công khi `rng.next() < rate`. Thành công thì plus +1. Thất bại thì plus giữ nguyên. Cả hai trường hợp đều xóa nguyên liệu và trừ vàng. Từ chối (`invalid`) khi: 0 nguyên liệu hoặc nhiều hơn 5, uid trùng, nguyên liệu là chính target, nguyên liệu đang được đeo, uid không tồn tại, hoặc target đã +10 (`maxLevel`). Thiếu vàng thì `insufficientGold`.

- [ ] **Step 1: Viết test:**
  - Từ +0 với nguyên liệu đủ đầy → `rate 1`, luôn thành công.
  - Từ +9 với thanh đầy → `rate 0.04`.
  - Nửa thanh → rate bằng một nửa.
  - Thất bại (rng giả trả 0.99) → plus giữ nguyên, nguyên liệu mất, vàng bị trừ.
  - 6 nguyên liệu, uid trùng, target nằm trong nguyên liệu, nguyên liệu đang đeo → đều `invalid` và profile không đổi *(Review Focus 4)*.
  - +10 → `maxLevel`.
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** hiện thực.
- [ ] **Step 4:** chạy test. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add forge enhancement with success rates`.

---

### Task 11: Lưu trữ có phiên bản

**Files:**
- Create: `src/core/save.ts`
- Test: `src/core/save.test.ts`

**Interfaces:**
- Produces:
  ```ts
  type SaveStatus = 'ok' | 'new' | 'migrated' | 'corrupt';
  serialize(p: Profile): string;
  parseSave(raw: string | null, c: ContentIndex): { profile: Profile; status: SaveStatus };
  interface SaveStorage { load(): string | null; save(data: string): void }
  ```
  Adapter `localStorage` thuộc kế hoạch 3 (`src/platform/`), vì core không được đụng `localStorage`.

Luật:
- `raw === null` thì trả `newProfile` với status `new`.
- JSON lỗi, thiếu trường, sai kiểu, hoặc `version` lạ thì trả `newProfile` với status `corrupt`, **không ném lỗi**.
- Khi gặp id không còn trong content (anh hùng, lính, thẻ hay gear đã bị xóa khỏi dữ liệu) thì bỏ id đó và status là `migrated`.
- Một mảng `MIGRATIONS: Record<number, (old: unknown) => unknown>` hiện còn rỗng, làm chỗ cho v2.

- [ ] **Step 1: Viết test:**
  - Lưu rồi đọc lại cho ra profile y hệt.
  - `null` → status `new`.
  - `"{oops"`, `"[]"`, `{"version":99}` → `corrupt` và không ném lỗi *(Review Focus 3)*.
  - Thẻ có id lạ bị bỏ → `migrated`.
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** hiện thực. Kiểm từng trường bằng hàm guard viết tay, không thêm thư viện.
- [ ] **Step 4:** chạy test. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(core): add versioned save parsing`.

---

### Task 12: Nội dung chương 1

**Files:**
- Create: `src/content/chapter1/units.ts`, `enemies.ts`, `heroes.ts`, `skills.ts`, `items.ts`, `cards.ts`, `stages.ts`, `missions.ts`, `src/content/index.ts` (xuất `content: ContentIndex`)
- Create: `src/i18n/vi.json` (tên hiển thị theo id), `src/i18n/index.ts` (`t(key: string): string`, trả lại key khi thiếu)
- Test: `src/content/content.test.ts`
- Modify: `docs/01-product/glossary.md`: bảng id ↔ tên tiếng Việt, đổi trạng thái sang 🟡

Danh sách và id (spec §6):
- **Anh hùng:** `giong` (affinity `plain`, price 0, nằm trong `giftHeroIds`), `sontinh` (affinity `mountain`, price > 0).
- **Lính chung:** `danbinh` (infantry, nằm trong `starterUnitIds`), `cungthu` (archer), `giaobinh` (spear), `khienmay` (shield), `thaylang` (support, `heal`), `trongdong` (support, `aura`).
- **Lính ★:** `ngua_sat` (cavalry, heroId giong, `charge`), `doi_tre` (spear, heroId giong), `voi_chin_nga` (cavalry, heroId sontinh, `charge`), `son_binh` (shield, heroId sontinh).
- **Quái:** `an_giao`, `an_cung`, `an_khien`, `an_chienxa` (cavalry), `an_phuthuy` (support, `aura`), `an_thuchien`, elite `an_tinhnhue`, boss `an_tuong`.
- **Skill riêng:** `nho_tre` (`damage`, signature), `doi_non` (`wall`, signature). **Skill chung:** `hoi_mau`, `mua_ten`, `khien`, `com_nam`, `sam_set`, `trong_tran`.
- **Item:** 6 món: `giap_sat`, `kiem_dong`, `ngoc_trai`, `bao_gao`, `bua_ho_menh`, `cung_dai`.
- **Thẻ:** 30 thẻ: công/máu cho từng `UnitClass` (12) · công/máu/tốc độ anh hùng (3) · máu nhà · hồi năng lượng lính · hồi năng lượng kỹ năng · vàng · hồi sinh nhanh (5) · mỗi skill chung (6) · mỗi skill riêng (2, `requires` heroId) · mỗi anh hùng thêm 1 thẻ cho lính ★ (2, `requires` heroId). `maxLevel` từ 3 tới 5. Mỗi thẻ có `maxBonus`.
- **Màn:** 10 màn `c1s1…c1s10`. Địa hình theo thứ tự `village, plain, bamboo, plain, mountain, village, bamboo, mountain, plain, mountain`. `length` từ 2400 tới 3200, tăng dần. `rounds` là `[3,4]` ở màn 1–3, `[3,5]` ở màn 4–6, `[4,6]` ở màn 7–10. Màn 10 có `boss: true`, `bossId: an_tuong`, `missions: 2`, `drops` (các skill chung và item, plus `[0,2]`). Các màn khác `missions: 1`.
- **Mẫu nhiệm vụ:** `kill 15`, `kill 25`, `summon 12`, `cast 4`, `holdBase 70`.

Con số cụ thể (máu, công, giá…) do người làm đặt (spec §10), nhưng phải qua được các test dưới đây.

- [ ] **Step 1: Viết test** `content.test.ts`:
  - Mọi id được tham chiếu (`heroId`, `uniqueUnitIds`, `signatureSkillId`, `enemyPool`, `eliteId`, `bossId`, `drops.defId`, `requires`) đều có trong content.
  - Đủ 2 anh hùng, 6 lính chung, 4 lính ★, 10 màn, 30 thẻ, 6 skill chung, 6 item.
  - **Thước đo giá** (spec 5.6): với mọi lính phe ta, `unitPower(stats) / cost` nằm trong ±20% so với trung vị. Lính đắt hơn có `unitPower` lớn hơn.
  - Lính ★ không có `unlockPrice`, lính chung (trừ `danbinh`) có `unlockPrice`.
  - Mọi id có tên trong `vi.json`.
  - Không có chuỗi tiếng Việt hiển thị nào nằm trong `src/content` hay `src/core` (regex có dấu tiếng Việt `/[À-ỹ]/` không khớp, trừ trong comment) (NFR-I18N-01).
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** viết dữ liệu, `vi.json` và `glossary.md`.
- [ ] **Step 4:** chạy `pnpm test && pnpm typecheck`. Kỳ vọng: PASS.
- [ ] **Step 5:** commit `feat(content): add chapter 1 heroes, units, enemies, gear, cards and stages`.

---

### Task 13: Mô phỏng cân bằng không cần màn hình

**Files:**
- Create: `src/sim/bot.ts`, `src/sim/simulate.ts`, `src/sim/expectedProfile.ts`, `scripts/sim.ts`
- Test: `src/sim/simulate.test.ts`

**Interfaces:**
- Consumes: mọi thứ ở trên.
- Produces:
  - `botCommands(s: BattleState): Command[]`. Chiến thuật đơn giản: triệu lính đắt nhất đủ năng lượng; tung skill khi có ≥ 3 quái trong bán kính; anh hùng đi theo lính đầu tiên của phe ta và lùi về khi máu < 30%.
  - `simulateStage(cfg: BattleConfig, maxMs = 600000): 'won' | 'lost' | 'timeout'`.
  - `expectedProfileAt(c: ContentIndex, stageIndex: number): Profile`. Profile "người chơi bình thường" ở màn đó: level anh hùng và lính = `1 + floor(1.5 × (stageIndex − 1))`; đã mở các lính chung có giá ≤ tổng vàng ước tính tới màn đó; số cấp thẻ = `2 × (stageIndex − 1)` rải đều.
  - `scripts/sim.ts` in ra bảng tỷ lệ thắng (100 seed) theo màn × độ khó.

- [ ] **Step 1: Viết test:**
  - `simulateStage` với cùng seed cho cùng kết quả (tất định).
  - Không có trận nào `timeout` ở normal màn 1.
  - Với `expectedProfileAt`, **tỷ lệ thắng ở normal của mọi màn nằm trong [0.5, 0.95]** (50 seed). Easy ≥ normal ≥ hard. Đây là mục tiêu "người chơi bình thường qua được, không quá khó" (spec §2).
- [ ] **Step 2:** chạy test. Kỳ vọng: FAIL.
- [ ] **Step 3:** hiện thực bot và mô phỏng.
- [ ] **Step 4:** chạy `pnpm sim`, rồi chỉnh **chỉ dữ liệu** trong `src/content/` và `balance.ts` cho tới khi test tỷ lệ thắng PASS. Ghi bảng kết quả cuối cùng vào `docs/specs/chapter-1/balance-sim.md`.
- [ ] **Step 5:** chạy `pnpm test && pnpm typecheck`. Kỳ vọng: PASS.
- [ ] **Step 6:** cập nhật `docs/04-state/backlog.md` §Đang làm: kế hoạch 1 xong, tiếp theo là `design-bootstrap` rồi kế hoạch 2. Commit `feat(sim): add headless balance simulation and tune chapter 1`.
