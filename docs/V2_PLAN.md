# UMIUSI GT v2.0「返航大更新 / The Return Tour」实施规划与技术规格书

<p>
  <a href="../README.md#中文">首页说明</a> &nbsp;·&nbsp;
  <a href="DESIGN.md#中文">策划与技术方案</a> &nbsp;·&nbsp;
  <a href="ROADMAP.md#中文">路线图</a> &nbsp;·&nbsp;
  <a href="README.md#中文">文档索引</a> &nbsp;·&nbsp;
  <a href="../NOTICE.md#中文">第三方声明</a>
</p>

> - **目标版本**：`v2.0.0` — *The Return Tour*（返航大更新）
> - **开发分支**：`v2.0`（隔离分支，不直接修改 `main`）
> - **基线版本**：`v1.5.12`（`main` 分支线上部署：<https://terranmmg.github.io/UmiusiGT/>）
> - **文档状态**：M1–M6 已在 `v2.0` 分支全部完成（PR 就绪，`main` 保持隔离待用户批准合并）

本文档为 `v2.0.0` 的中文主规格书（关键技术术语、标识符、常量与文件名保留英文对照），旨在保持与 [DESIGN.md](DESIGN.md#中文) 同等的工程可执行性。

---

## 1. 分支与发布策略（Branch & Release Strategy）

### 1.1 分支隔离
- 所有 `v2.0.0` 策划、资产与代码改动均在独立分支 `v2.0`（本地 + 远端 `origin/v2.0`）上推进。
- **`main` 分支保持零改动**：线上 GitHub Pages 部署（`.github/workflows/deploy.yml`）继续稳定托管 `v1.5.12`，直至 `v2.0` 完整通过 M6 验收与 PR 评审后再执行合并发布。
- 若需回退或对比基准，始终以 `main` 当前的 `v1.5.x` 行为、榜单格式与录像码兼容性为对照线。

### 1.2 必须保留的五大核心支柱
1. **5–10 分钟紧凑街机节奏（Coin-op Cadence）**：即开即玩、节奏利落、一周目约 4.5 分钟、二周目总流程控制在 9–10 分钟内。
2. **零后端静态包（Zero-Backend Static Bundle）**：纯 Vite + TypeScript + Canvas 2D + Web Audio（`base: './'`），兼容 GitHub Pages 子路径与 PWA 离线安装，零外部运行时依赖。
3. **版权合规单金拱门（Single Golden Arch）**：所有 UI 徽章、掉落招牌、背景路标、敌机拖船、小票与首领结构统一使用单抛物线明黄拱门（`#FFC928`）+ 猩红底座（`#E8353E`）+ 奶油白空白灯牌（`#F4ECD8`）+ 粗靛墨轮廓（`#130D24`）。
4. **真实原型非拟人化生物（Real-Prototype Non-Humanoid Roster）**：全部海洋伙伴、P2 副船长与反派陆蛞蝓严格保留现实物种剪影（无人类手臂、手掌、肩膀或躯干），仅佩戴轻量复古街机配件。
5. **固定 `60 Hz` 确定性仿真（Deterministic Simulation Purity）**：保持 `FIXED_DT = 1/60 s`，仿真随机流 `simRng`（`Mulberry32`）与视觉粒子随机流 `fxRng` 彻底隔离，保障 Daily GT、回放码与双打测试的可复现性。

---

## 2. 已锁定的产品决策（Locked Product Decisions）

### 决策 1：Stage 4「太空得来速高速路」入口
- Stage 4（`stage4`）作为**战役二周目（Campaign Loop 2）的 Stage `2-3`**（`1.85 → 0.50 LY`）登场；
- 同时在以下模式中**直接可达**：
  - **无限 GT（Endless GT）**：由 3 关循环升级为 **4 关循环**（`stage1 → stage2 → stage3 → stage4`）；
  - **每日特快（Daily GT）**：纳入随机航段池；
  - **选关练习（Stage Practice）**：新增 Stage 4 全关/直跳 Boss 练习入口；
  - **Boss Rush EX**：独立扩展为 **8 场连战**（新增 Stage 4 Boss 与 TLB 或中场/主 Boss 组合，与原版 6 场榜单严格分离）。
- **设计理由**：
  - 保证一周目（`1-ALL`）紧凑在 **3 关 / ~4.5 分钟**，新手与轻度玩家通关曲线不被拉长；
  - 保留原版 6 场 `BOSS_RUSH_ENCOUNTERS` 排行榜的历史公平性与可比性。

### 决策 2：伙伴编队容量——6 选 4 出战编队（6-Buddy Roster, 4 Active Combat Slots）
- 总可用海洋伙伴扩展至 **6 位**：`pigeon`、`jellyfish`、`pufferfish`、`mantis`、`heron`、`octopus`。
- 单局实际出战上限锁定为 **4 个战斗槽位（Active Combat Slots）**：
  - **`Slot #1` 永久锁定 `pigeon`（最优质的鸽子）**，保留初始无线电吐槽担当与招牌叙事定位；
  - **`Slot #2–#4`** 可在机库面板（`ov-modes`）从 `[jellyfish, pufferfish, mantis, heron, octopus]` 中任选 3 位，并提供 **3 组一键预设**：

| 预设名称 | 预设 ID | 出战编队（Slot #1–#4） | 战术定位 |
| --- | --- | --- | --- |
| **经典远航** | `classic` | `pigeon + jellyfish + pufferfish + mantis` | 均衡开荒、破盾与追踪补刀（对齐 v1.x 经典手感） |
| **返航护卫** | `night_watch` | `pigeon + heron + mantis + octopus` | 截弹保命 + 抗热浪 + 破盾 + 易伤标记，适合 2-ALL 与 TLB |
| **极速刷分** | `score_attack` | `pigeon + jellyfish + pufferfish + octopus` | 高频清场 + 蓝环增伤多掉薯条，冲刺 Overfizz 高倍链 |

- **2P 本地双打分工**：4 个出战槽位按 **2+2 均分**：
  - `P1` 编队：`Slot #1 & Slot #3`
  - `P2` 编队：`Slot #2 & Slot #4`
  - 任一玩家暂时倒下（waiting for rescue / continue）期间，其伙伴槽位由存活搭档**实时接管（Live Takeover）**，保障火力与被动不中断。

---

## 3. 新海洋伙伴规格（New Crewmates）

### 3.1 Crew #5 — 夜鹭 / Night Heron（`heron`, *Nycticorax nycticorax*）

- **真实原型与轮廓**：
  - 圆敦驼背的「哨兵」站姿剪影，短颈收拢、宽肩背弧线、锐利直喙，绝无人类手臂或躯干；
  - 配色：炭藏青头顶与背部（`#1F2A44`）、洁白胸腹与面颊（`#F4F7FA`）、石板灰羽翼（`#6A7B96`）、宝石红眼（`#E8353E`）、明黄双足，头后拖垂 2–3 根白色细长饰羽；
  - 轻量街机配件：单眼夹式迷你琥珀夜视单片镜 + 新月徽章细丝带。
- **武器：`夜影喙击波 / Moonlit Spear-Wave`（`style: 'heron-wave'`）**
  - 冷却时间：`1.65 s`（玩家聚焦或处于 `focus` 阵型时缩短至 `1.35 s`）；
  - 出手动作：利落的前探颈击动画（`heronStrikeTimer = 0.24 s`）；
  - 弹道参数：新月暮色波刃，速度 `640 px/s`，视觉半径 `r = 26 px`，消弹扫掠半径 `34 px`，单段伤害 `32 dmg`，穿透 `pierce = 2`，单发截弹上限 `bulletCancels = 2`。
- **主动截弹（Active Parry）**：
  - 每发波刃最多切碎 **2 颗**敌弹；
  - 每切碎 1 颗奖励 **`+250` 分** 与 **`+2%` Fizz**，触发 `heron_parry` 音效与 **`"SWOOP! / 截弹!"`** 漫画跳字。
- **被动技能：`夜露镇温 / Nocturnal Chill`**
  - 编队内存在 `heron` 时，热浪环境（Stage 3、Stage `2-1` / `2-4`、TLB P3 及 `solar_flare` 词条）的**升温速率降低 `-15%`**。

### 3.2 Crew #6 — 蓝环章鱼 / Blue-Ringed Octopus（`octopus`, *Hapalochlaena*）

- **真实原型与轮廓**：
  - 紧凑圆润的头足纲外套膜轮廓，底色蓝灰/淡赭石渐变，体表分布会随蓄力发光的**电光钴蓝 / 冰青环纹（`#3388FF` / `#63F2FF`）**；
  - 8 条利落蜷曲的腕足（最外侧一对呈俏皮螺旋卷曲，模拟按拨号键与挥舞致意）；
  - 轻量街机配件：1980s 呼叫中心风格迷你头戴式单边麦克风 + 小红金蝴蝶结发夹。
- **角色气质与轻幽默设定（Night Desk）**：
  - 一本正经、过度礼貌的「**宇宙夜班客服 / Night Desk**」；
  - 无线电台词风格温和却冷面：热衷于劝人「**忘却一切烦恼（forget past troubles）**」，并礼貌地请挡路的陆蛞蝓「按 1 办理强制上市手续」；
  - 每当金拱门招牌被陆蛞蝓盗走时，会气鼓鼓地同时挥动全部 8 条腕足抗议。
- **武器：`忘却蓝环光束 / Oblivion Ring-Beam`（`style: 'octopus-beam'`）**
  - 冷却时间：`1.15 s`（发波脉冲动画 `octopusPulseTimer = 0.24 s`）；
  - 弹道参数：高速穿透生物光束，速度 `980 px/s`，判定半径 `r = 6 px`，伤害 `34 dmg`，穿透 `pierce = 2`，携带 `appliesVenom = true`。
- **减益效果：`蓝环标记 / Blue-Ring Mark`（`venomTimer = 3.5 s`）**
  - 可附加于普通敌机、Boss 可破坏部件及 Boss 核心；
  - 标记生效期间，目标承受**来自所有来源的伤害 `+20%`**（渲染 Canvas 脉冲蓝环光环 aura）；
  - 被标记的普通敌机在击破时额外掉落 **`+1` 份薯条**，触发 `venom_mark` 音效。

---

## 4. 全量 v2.0 支柱规格（M1–M6 Full Specification）

### 4.1 M1 — 引擎模块化拆分与双输入底座（Engine Refactor & Dual Input）

1. **拆分 `src/game/engine.ts`**（降低单文件耦合，便于 2P 与新关卡并行演进）：
   - `src/game/systems/weapons.ts`：玩家主炮、副机武器（含 `heron-wave` / `octopus-beam`）、截弹与 `venomTimer` 伤害倍率结算；
   - `src/game/systems/enemies.ts`：敌机波次刷新、AI 机动、复仇弹/封印判定、掉落与全灭奖；
   - `src/game/systems/bosses.ts`：中场强敌、关底 Boss、部件减伤与阶段切换状态机；
   - 上述系统统一接收 **`players: readonly PlayerState[]`**（不再假设单机 `this.player`），并复用共享编队锚点函数 **`getCrewOffsets()`**。
2. **双控制器支持（`src/game/input/gamepad.ts`）**：
   - 新增 `DualGamepadPoller`，按控制器索引隔离死区摇杆、十字键与边沿触发按钮（`dash` / `super` / `formation` / `pause` / `coin`），支持 1P/2P 独立双马达震动反馈。
3. **统一输入管理器（`src/game/input/inputManager.ts`）**：
   - 1P 模式保持现有兼容别名（`WASD` 与方向键均可移动等）；
   - 2P 模式自动切换至**零冲突双键盘映射**（见 4.4 节）并叠加手柄输入。
4. **增补式存档迁移（`src/game/storage.ts`）**：
   - 在不破坏既有 `umiusi_gt_settings_v1` 与前 8 名排行榜的前提下，无损补充字段：
     - `p2KeyBindings`：2P 自定义按键映射；
     - `p2Chassis`：2P 默认可乐冰底盘口味；
     - `crewLoadout`：当前保存的 6 选 4 编队与预设 ID（缺省回退至 `classic`）。

### 4.2 M2 — 新伙伴与 6 选 4 编队（New Crewmates & 6-to-4 Loadout）

- 新增 `src/game/systems/crew.ts`：统一管理 6 位伙伴元数据、槽位合法性校验（`Slot #1` 固定 `pigeon`、长度 `<= 4`、去重）、3 组一键预设与 2P 的 2+2 拆分逻辑；
- 扩展 `src/game/render/pixelSprites.ts`：绘制 `heron` 与 `octopus` 的 16-bit 像素精灵、颈击/发光动作帧；
- 扩展 `src/game/render/sprites.ts`：绘制新月暮色波刃（`heron-wave`）、蓝环光束（`octopus-beam`）与敌机/Boss 身上的脉冲蓝环光环（venom ring aura）；
- UI 接入（`src/ui/arcadeApp.ts` + `src/i18n/`）：
  - 在机库面板（`ov-modes`）加入 6 选 4 编队选择器与 3 键预设按钮；
  - 练习模式（Stage Practice）同步支持从 6 位伙伴中自选最多 4 位出战；
- 单元测试：`tests/v2_crew.test.ts` 覆盖预设合法性、`heron` 截弹上限与减温被动、`octopus` 蓝环易伤 `+20%` 与 `+1` 薯条掉落、确定性 `simRng` 一致性。

### 4.3 M3 — 2-ALL 返航二周目、Stage 4「太空得来速」与隐藏真 Boss（TLB）

#### 4.3.1 二周目触发规则
- 满足以下任一条件即可从 `1-ALL` 无缝进入 `2-ALL` 返航二周目：
  - 非 `NOVICE` 难度下，**`0` 续币（1CC）** 通关一周目；
  - **或** `continuesUsed <= 1 && arches >= 18`；
  - 同时在 `TEST / SERVICE` DIP 菜单提供 `LOOP 2` 强制开关：**`AUTO` / `ALWAYS` / `OFF`**。

#### 4.3.2 返航航段表（`4.24 → 0.00 LY`）

| 航段 | 名称（ZH / EN） | 光年倒数 | 常规时长 | 核心变化 |
| --- | --- | --- | --- | --- |
| **Stage `2-1`** | 比邻星突围 / Proxima Breakout | `4.24 → 3.10 LY` | `42 s` + Boss | 反向突围、热浪升温与强化编队 |
| **Stage `2-2`** | 炸锅星云回程 / Fryer Nebula Return | `3.10 → 1.85 LY` | `42 s` + Boss | 密集芝士护盾与高速薯条流星 |
| **Stage `2-3`** | **太空得来速高速路 / Space Drive-Thru (`stage4`)** | `1.85 → 0.50 LY` | `54 s`（12 波）+ Boss | 双车道指令信号、3 种新敌机、三阶段穿窗跳跃得来速 Boss |
| **Stage `2-4`** | 地轨收费站 Ω / Orbital Toll Ω（Stage 5） | `0.50 → 0.00 LY` | `46 s`（10 波 + 中场强敌）+ TLB | 高密度围攻序曲与中场强敌后直面四阶段 `tlb-fortress` |

#### 4.3.3 二周目全局倍率与复仇弹封印
- 敌机与 Boss 生命值倍率：`enemyHpMult = × 1.32`
- 敌弹飞行速度倍率：`bulletSpeedMult = × 1.14`
- 敌机开火间隔倍率：`fireIntervalMult = × 0.86`
- 基础得分倍率：`scoreMult = × 1.5`
- **贴脸复仇弹封印（Point-Blank Revenge Bullet Sealing）**：击破距玩家核心 **`<= 120 px`** 的敌机时，封印其原本应发射的复仇弹，鼓励贴脸进攻节奏。

#### 4.3.4 Stage 4「太空得来速高速路」机制与敌机
- **车道指令信号（Lane Order Signals）**（伴随 `lane_warn` 提示音）：
  - **`EXPRESS`（青色快车道）**：停留该车道获得 **`+25%` 擦弹 Fizz** 与更快的薯条磁吸速度；
  - **`CONVOY`（琥珀色护航道）**：驶入高价值装甲配送车，击破必掉 **1 座单金拱门**。
- **3 种新敌机**：
  - `order-drone`（点单无人机）：`78 HP`，快速编队切入；
  - `delivery-van`（装甲配送车）：`165 HP`，护航道主力靶，击破必掉金拱门/高阶补给；
  - `toll-barrier`（收费栏杆机）：`110 HP`，支持碳酸冲刺强行穿闸，触发 **`GATE DASH! +3000`** 奖励。
- **关底 Boss：`drive-thru-boss`**（最终实装已随打磨阶段演进）
  - 5 首领递进式血量曲线：**`3600 / 7000 / 12800 / 16500 / 21500`**；
  - `drive-thru-boss` 本体生命值：**`16,500 HP`**，共 **3 阶段穿窗跳跃战斗（3-phase window-hopping）**；
  - 两侧配可破坏扩音喇叭部件，破坏后削减环形点单弹幕压力并掉落高分薯条。

#### 4.3.5 隐藏真 Boss（TLB）：`tlb-fortress`
- **解锁条件**：二周目期间 **`0` 续币**，**或**累计夺回 **`>= 36` 座单金拱门**，**或**在 DIP 菜单强制开启。
- **结构与数值**：
  - 核心本体：**`21,500 HP`**（衔接递进式 5 首领血量曲线 `3600 / 7000 / 12800 / 16500 / 21500`）；
  - **3 个可破坏模块（各 `3,600 HP`）**；其中左右外侧双塔存活期间，使核心本体承受伤害降低 **`50%`**。
- **4 阶段战斗编排**：
  1. **Phase 1 — 盛大开业（Grand Opening）**：双塔协同齐射与单金拱门点阵；
  2. **Phase 2 — 高峰得来速（Rush-Hour Drive-Thru）**：车道信号切换叠加高速封锁线；
  3. **Phase 3 — 恶意收购过载（Hostile Takeover Overdrive）**：激活强热浪升温（`heron` 减温被动价值凸显）；
  4. **Phase 4 — 终极敲钟上市（Final Listing Bell）**：高速复合弹幕与极限清场窗口。
- **终局演出与评价**：击破后触发 **`3.2 s` 慢动作终局爆裂（Slowmo Finale）**，播放 `ending-true-return` 真结局插画，颁发 **`2-ALL★`** 最高评级封蜡。

### 4.4 M4 — 2P 本地同屏双打（2P Local Co-op）

#### 4.4.1 副船长与底盘
- **P2 角色**：珊瑚海蛞蝓副船长（Coral Nudibranch Co-Captain，立绘 `portrait-p2-slug`）；
- **默认底盘**：莓果粉可乐冰（Berry-Pink Ice Raft），支持在机库独立切换任意已解锁口味底盘（`p2Chassis`）；
- **伙伴分工**：继承 4 槽出战编队，默认 `P1: #1 & #3`、`P2: #2 & #4`，倒下时存活方实时接管。

#### 4.4.2 共享 vs 独立规则矩阵

| 机制维度 | 归属 | 规则说明 |
| --- | --- | --- |
| 移动、聚焦、位置 | **独立** | 双玩家独立碰撞判定与无敌帧 |
| 可乐冰耐久 / 热浪体温 | **独立** | 各自结算碎冰清弹与热浪降温 |
| 冲刺冷却 / 个人 Fizz 槽 | **独立** | 各自通过擦弹与汽水积攒 |
| 连击数 & 薯条倍率链 | **共享** | 任意一方受击使共享连击**减半**，若处于 Overfizz 则跌落 **`50%`** |
| 主炮等级追赶 | **共享辅助** | 当双方武器等级差距 **`>= 2`** 时，低等级方自动 **`+1`** |
| 动态血量缩放 | **全局** | 双人同时存活期间，敌机/Boss 应用 **`× 1.45`** 动态血量缩放 |

#### 4.4.3 双人协同特色机制
- **碳酸羁绊线（Fizz Tether）**：双机间距 **`<= 150 px`** 时连接电光气泡羁绊线：共享 **`+1.5%`** 擦弹 Fizz，交叉火力击破得分 **`+10%`**。
- **冰泡冲刺/拖曳救援（Cryo-Bubble Dash/Tow Rescue）**：替代早期仅悬停分冰方案；存活方可在队友进入倒地信标后通过冲刺穿过或贴近拖曳护送，消耗冰格或充能完成原地救援，降低高密度弹幕下站桩风险。
- **合体大招「联合上市！/ DOUBLE IPO BELL!!」**：双方同时就绪或协同触发时释放，持续 **`2.4 s`**，转化双倍阶段金薯条，对 Boss 造成 **`× 1.6`** 爆发伤害，并**重置双人热浪体温**。
- **无限续关（Campaign / Endless GT / Practice）**：战役、无限 GT 与练习模式支持无限次续关并满血重冻可乐冰；`1CC`、二周目（Loop 2）与 TLB 解锁条件仍严格依据 `continuesUsed` 追踪判定。

#### 4.4.4 默认键位、模式锁定与机台入口
- **双键盘默认零冲突映射**（同时提供 `IJKL` 紧凑预设，并由 `isControlModeLockedToKeyboard` 在双人键盘/特定状态下锁定键盘/手柄模式防止误切鼠标）：

| 动作 | P1 键位 | P2 默认键位 |
| --- | --- | --- |
| 移动 | `WASD` | `Arrow Keys`（方向键） |
| 聚焦 / 慢速 | `Left Shift` | `L` |
| 阵型切换（`WIDE`/`FOCUS`） | `Q` | `U` |
| 碳酸冲刺（Fizz Dash） | `Space` | `J` |
| 终极大招（Super） | `X` | `K` |
| 暂停 / 菜单 | `P` / `Esc` | `Esc` |

- **中途投币加入（Drop-in Coin）**：机台新增珊瑚粉 **`2P START`** 按钮（快捷键 `Digit2`），标题界面或单人局中随时投币切入 2P；
- **HUD 与排行榜**：双人模式启用自适应紧凑双侧 HUD 布局；新增第 6 个排行榜分页，存储键为 **`umiusi_gt_leaderboard_coop_v1`**。

### 4.5 M5 — 美术资产、音频、录像（`UGT3-`）、成就与小票

#### 4.5.1 合成器音频增量（`src/game/audio/synth.ts`）
- **新增 4 首 BGM**（7 → 11 首）：
  - `stage4`（`144 BPM`）：霓虹高速路放克节奏；
  - `return_cruise`（`150 BPM`）：二周目返航疾走主题；
  - `tlb`（`164 BPM`，64 步序列）：最终要塞高燃交响合成器；
  - `true_victory`（`128 BPM`）：真结局凯旋落幕曲。
- **新增 5 种 SFX**（20 → 25 种）：
  - `tag_ipo`（合体大招敲钟）、`join_2p`（2P 投币加入）、`lane_warn`（车道切换警报）、`heron_parry`（夜鹭截弹斩波）、`venom_mark`（蓝环标记挂毒）。

#### 4.5.2 复古漫画插画与离线缓存（`12 → 19` 张）
- 新增 **7 张**插画（全部注册于 `public/assets/art/manifest.json`，并在 `src/game/render/comicFallbackArt.ts` 补齐同色板离线 SVG 兜底）：
  1. `portrait-heron`（`512×512`）— 夜鹭立绘
  2. `portrait-octopus`（`512×512`）— 蓝环章鱼立绘
  3. `portrait-p2-slug`（`512×512`）— P2 珊瑚海蛞蝓副船长立绘
  4. `portrait-tlb-chairman`（`512×512`）— TLB 陆蛞蝓董事长立绘
  5. `card-stage4`（`1024×576`）— Stage 4 太空得来速旅行明信片
  6. `cutin-tag-ipo`（`1024×576`）— 合体大招「联合上市！」切入横幅
  7. `ending-true-return`（`1024×576`）— `2-ALL★` 返航真结局插画
- **画廊图鉴 Field Guide（像素精灵图鉴）**：集成 `src/game/render/fieldGuideSprites.ts`，展示 **`8` 位伙伴 + `11` 种敌机 + `5` 位首领 + `6` 种道具**（并保持与 22 条像素图鉴主条目及漫画立绘同步）；
- PWA Service Worker（`public/sw.js`）缓存版本升级至 **`umiusi-gt-cache-v2.0.0`**。

#### 4.5.3 无损 `UGT3-` 录像编解码器（`src/game/systems/replay.ts`）
- 严格保留对历史 **`UGT1-`** 与 **`UGT2-`** 回放码的向下解码兼容；
- 新增 **`UGT3-`** 格式：
  - 扩展文件头记录：`playerCount`（1 / 2）、`p2Chassis`、`crewLoadout`、`loop2Policy`；
  - 采用**双通道自适应算术编码输入流**（Dual-channel adaptive arithmetic stream），单条分享码体积上限控制为 **`18 KB`**，兼顾 2P 长时间二周目录像无损回放。

#### 4.5.4 邮戳成就、机台主题与快餐小票
- **邮戳成就墙**：`16 → 24` 枚（新增 `+8` 枚涵盖夜鹭截弹、蓝环标记、冲刺过闸、`2-ALL`、TLB 击破、2P 救援与合体大招）；
- **可解锁机台配色主题**：`4 → 6` 套：
  - `drive_thru_neon`（16 枚邮戳解锁）：重绘为高对比**翡翠薄荷霓虹（emerald-mint）**太空得来速主题；
  - `solar_return_gold`（20 枚邮戳解锁）：重绘为**珍珠象牙 + 绯红鎏金（pearl-ivory / crimson-gold）**日冕返航主题。
- **复古战绩小票（`src/game/render/receiptCard.ts`）**：
  - 封蜡印章支持区分 **`1-ALL` / `2-ALL` / `2-ALL★`**；
  - 2P 战绩显示双人分项数据栏，并印制本局出战伙伴小徽章（squad chips）。

### 4.6 M6 — 集成联调、实机试玩与发布（Integration, Playtest & Release）
- 跑通全部单元/确定性/回放/音频测试矩阵；
- 完成桌面三栏与移动端窄屏布局、浏览器实机冒烟校验；
- 将 `package.json` 版本号升至 `2.0.0`，同步更新中英文 `README.md`、`docs/DESIGN.md`、`docs/ROADMAP.md`、`NOTICE.md`；
- 在 `v2.0` → `main` 发起 PR 并完成评审后合并发布。

---

## 5. 里程碑总表（Milestones Table: M1–M6）

| 里程碑 | 核心交付物 | 主要负责文件 / 模块 | 验收 / 验证命令 |
| --- | --- | --- | --- |
| **M1** | 引擎拆分（`weapons`/`enemies`/`bosses`）、`DualGamepadPoller`、`inputManager.ts`、存档无损迁移 | `src/game/engine.ts`、`src/game/systems/{weapons,enemies,bosses}.ts`、`src/game/input/{gamepad,inputManager}.ts`、`src/game/storage.ts` | `npm run build` && 既有全量测试（`v1_1`、`v1_2`、`v1_5`、`replay`、`ranking`、`audio`、`attract`）回归通过 |
| **M2** | Crew #5 夜鹭 / Crew #6 蓝环章鱼、6 选 4 编队与 3 预设、像素精灵、蓝环光环、机库/练习选择器 | `src/game/systems/crew.ts`、`src/game/render/{pixelSprites,sprites}.ts`、`src/ui/arcadeApp.ts`、`src/i18n/*`、`tests/v2_crew.test.ts` | `npm run build` && `node --experimental-strip-types --test tests/v2_crew.test.ts`（并核验既有测试无回归） |
| **M3** | 2-ALL 返航二周目、Stage 4 太空得来速（车道信号/3 新敌机/Boss）、TLB `tlb-fortress`（4 阶段/慢动作终局）、Boss Rush EX 8 场 | `src/game/systems/{stages,modes,dip,enemies,bosses}.ts`、`src/game/engine.ts`、`tests/v2_loop2.test.ts` | `npm run build` && 二周目触发/复仇弹封印/TLB 减伤与阶段切换单测 + 浏览器冒烟 |
| **M4** | 2P 本地双打（P2 珊瑚海蛞蝓、2+2 编队接管、碳酸羁绊线、分冰救援、合体大招、零冲突双键盘、`2P START`、第 6 榜单） | `src/game/engine.ts`、`src/game/input/inputManager.ts`、`src/game/storage.ts`、`src/ui/arcadeApp.ts`、`src/styles/main.css`、`tests/v2_coop.test.ts` | `npm run build` && 双人逻辑/救援/动态血量缩放单测 + 浏览器双人实机冒烟 |
| **M5** | 4 新 BGM + 5 新 SFX、7 新插画 + SVG 兜底 + 8 张生物卡、`sw.js` `v2.0.0`、`UGT3-` 回放码、24 邮戳/6 主题、新版小票 | `src/game/audio/synth.ts`、`public/assets/art/*`、`src/game/render/{comicFallbackArt,receiptCard}.ts`、`public/sw.js`、`src/game/systems/{replay,trophies}.ts` | `npm run build` && `UGT1-`/`UGT2-`/`UGT3-` 往返编解码测试 + 音频测试 + 小票导出目视核验 |
| **M6** | 全量测试矩阵、窄屏与浏览器冒烟、`package.json` `2.0.0`、双语文档收口、PR 评审合并 | `package.json`、`README.md`、`docs/*.md`、`NOTICE.md` | `npm run typecheck && npm run build` && 全量测试套件通过 + PR 评审签署 |

---

## 6. 当前执行范围与完成状态（Current Status: M1–M6 Completed）

**M1–M6 已在隔离分支 `v2.0` 上全部完成并达到 PR 就绪状态（`main` 分支保持零改动，直至用户确认批准合并）：**

1. **M1 — 引擎模块化拆分与双输入底座**：已完成（`weapons` / `enemies` / `bosses`、`DualGamepadPoller`、`inputManager.ts` + `isControlModeLockedToKeyboard`、无损存档迁移）。
2. **M2 — 新伙伴与自由 6 选 4 编队**：已完成（夜鹭 `heron`、蓝环章鱼 `octopus`、自由 6 选 4 选人 + 3 预设）。
3. **M3 — 2-ALL 返航二周目、Stage 4/5 与 TLB**：已完成（`54 s` Stage 4 12 波 + 三阶段穿窗跳跃 `drive-thru-boss`、`46 s` Stage 5 10 波 + 中场强敌 + 四阶段 `tlb-fortress`、5 首领递进血量曲线 `3600 / 7000 / 12800 / 16500 / 21500`、Campaign/Endless/Practice 无限续关且 `continuesUsed` 准确追踪 `1CC`/Loop 2/TLB）。
4. **M4 — 2P 本地同屏双打**：已完成（珊瑚副船长、2+2 实时接管、碳酸羁绊线、**Cryo-Bubble Dash/Tow Rescue** 冰泡救援、合体大招、默认 `Arrows + L/U/J/K/Esc` + `IJKL` 紧凑预设、第 6 个 `coop` 榜单）。
5. **M5 — 资产、音频、图鉴、`UGT3-` 录像与主题**：已完成（`11` BGM / `25` SFX、`19` 张复古漫画插画、`fieldGuideSprites.ts` 像素图鉴 `8` 伙伴 / `11` 敌机 / `5` 首领 / `6` 道具、`UGT1-`/`UGT2-`/`UGT3-` 兼容、`24` 邮戳 / `6` 主题含翡翠薄荷 `drive_thru_neon` 与珍珠象牙绯金 `solar_return_gold`、新版小票）。
6. **M6 — 集成联调、文档收口与发布准备**：已完成双语文档同步与 `npm test` 测试矩阵，待用户评审 `v2.0` → `main` PR 后再执行合并上线。
