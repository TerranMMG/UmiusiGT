# UMIUSI GT: Post-v1.0 Roadmap / 后续更新路线图

<p>
  <strong>English</strong> &nbsp;·&nbsp; <a href="#中文">简体中文</a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="../README.md#english">README</a> &nbsp;·&nbsp;
  <a href="DESIGN.md#english">Design &amp; Architecture</a> &nbsp;·&nbsp;
  <a href="README.md#english">Docs index</a> &nbsp;·&nbsp;
  <a href="../NOTICE.md#english">Notices</a>
</p>

## English

Post-v1.0 development roadmap for **UMIUSI GT: The Proxima Grand Tour** — evolving a tight retro-comic vertical arcade shoot-'em-up into a full-featured **modern retro arcade** experience without losing its zero-backend simplicity.

### Core Design Pillars

- **5–10 minute coin-op cadence:** Instant launch, punchy arcade pacing, and high replayability.
- **Zero-backend static bundle:** Pure Vite + TypeScript + Canvas 2D + Web Audio (`base: './'`), hosted cleanly on GitHub Pages with offline PWA support.
- **Copyright-safe single golden arch:** All UI badges, pickups, props, icons, receipts, and boss structures keep the single parabolic arch emblem.
- **Real-prototype, non-humanoid marine roster:** Every creature keeps its recognizable real-world species silhouette.
- **Fixed `60 Hz` simulation purity:** Deterministic timestep (`FIXED_DT = 1/60 s`) ready for future replays and daily seeds.

### Release Overview

| Version | Edition | Focus | Status |
| --- | --- | --- | --- |
| **v1.0.0** | Public Launch | 3-Stage Campaign, Endless GT, 12 comic arts, 16-bit pixel playfield, 4 classic arcade soul packs, Web Audio 80s synth | Shipped |
| **v1.1.0** | Quality & Feel | Gamepad + rumble, mobile relative-drag touch & action dock, key rebinding + accessibility, PWA offline install, receipt PNG export | Shipped |
| **v1.2.0** | Arcade Soul Expansion | Hidden `TEST / SERVICE` DIP menu, visual filters, Sound Test + live audio oscilloscope, Stage/Boss Practice, Boss Rush, 2-Min Caravan | Shipped |
| **v1.5.0** | Depth & Community | Multi-flavor Cola Ice chassis, Overfizz (`100%` hold multiplier), Daily Seed Grand Tour, Stamp Trophy Wall & Gallery, PRNG replay codes | Shipped |
| **v2.0.0** | The Return Tour | 2-ALL Return Loop (`4.24 → 0.00 LY`), True Last Boss, Stage 4 Space Drive-Thru, Night Heron & Blue-Ringed Octopus (6-to-4 crew loadout), 2P local co-op, `UGT3-` replays, new BGM & comic art ([`V2_PLAN.md`](V2_PLAN.md)) | In Progress (branch `v2.0`) |

---

### v1.0.0 — Public Launch (Shipped)

- [x] 3-Stage Campaign (`0.00 → 4.24 LY`) + Endless GT loop.
- [x] Retro-comic candy cabinet shell + 16-bit pixel-art Canvas 2D playfield.
- [x] 12 comic illustrations (`public/assets/art/manifest.json`) with offline SVG fallbacks.
- [x] 5 marine characters with non-humanoid real-prototype silhouettes.
- [x] Classic arcade pack: Attract Demo, Insert Coin, mid-bosses, `WARNING!!`, Fry Medal chains, `100% WIPE!`, point-blank crits, secret props, stage tally, `1CC`, A–Z Name Entry wheel.
- [x] Real-time Web Audio synth (6 BGM loops, 20 SFX).

### v1.1.0 — Quality & Feel Edition (Shipped)

- [x] **Native Gamepad API + Haptics:** Plug-and-play standard controller support (analog stick with deadzone + D-pad, edge-triggered buttons for dash/super/formation/pause/coin, menu navigation, dual-rumble vibration).
- [x] **Mobile & Touch Adaptation:** Relative-drag steering (finger never covers the ship), `touch-action: none`, dedicated Touch Action Dock (`FOCUS`, `WIDE/FOCUS`, `FIZZ DASH`, `SUPER!`), polished narrow-screen cabinet layout.
- [x] **Key Rebinding & Accessibility:** Persistent custom keybinds with conflict swap, **WASD Default** & **Arcade Classic** presets, high-contrast enemy bullet rings, reduced flash/shake mode, gamepad rumble toggle.
- [x] **PWA Offline Installation:** Relative-path `manifest.webmanifest`, crisp single-arch `192×192` & `512×512` PNG icons, safe GitHub-Pages-compatible Service Worker (network-first navigation/code, stale-while-revalidate media).
- [x] **Shareable Retro Receipt PNG Export:** Pure Canvas generator rendering a serrated thermal fast-food receipt ("Proxima Order / Listing Receipt") with score, arches, rank stamp, `1CC` seal, combo waveform, and barcode.

### v1.2.0 — Arcade Soul Expansion (Shipped)

- [x] **Hidden `TEST / SERVICE` DIP Menu (`F2` / DIP button):**
  - Difficulty presets: `NOVICE` / `ARCADE` / `MANIAC` (with revenge bullets on `MANIAC`).
  - Starting Cola Ice (`2` / `3` / `4`), `AUTO-DASH` (auto-spends `30%` Fizz on hit to save ice), `ALWAYS HITBOX`, `DYNAMIC RANK` toggle & live readout.
  - Visual Filters: `CLEAN` / `CRT` / `GAMEBOY` / `HALFTONE`.
- [x] **Sound Test / Jukebox & Real-Time Audio Oscilloscope:** New `'caravan'` BGM track (`152 BPM`), interactive player for all 7 BGM loops and 20 SFX, Web Audio `AnalyserNode` live waveform mode (`COMBO` / `AUDIO` toggle on `#osc-canvas`).
- [x] **Stage & Boss Practice Mode:** Pick Stage 1–3, Full Stage or Direct Boss entry, custom Shot Level (`1–5`), and custom crew loadout (excluded from ranked leaderboards).
- [x] **Boss Rush Mode:** 6 back-to-back encounters (3 mid-bosses + 3 major bosses), full crew, millisecond speedrun timer, dedicated leaderboard tab.
- [x] **2-Minute Caravan Mode:** Tightly choreographed 120-second high-density score-attack stage with blitz boss bonus, dedicated leaderboard tab.

### v1.5.0 — Depth & Community Edition (Shipped)

- [x] **Multi-Flavor Cola Ice Chassis:** Classic Caramel (balanced), Zero-Soda (score-attack, 20% dash cost, wider graze, -1 start ice), Sea-Salt Lemon (1CC defense, heat resistant, +15% shot dmg, huge hurt clear) with distinct 16-bit pixel raft palettes.
- [x] **Overfizz (`100%` Hold Risk-Reward):** Holding full Fizz without triggering the Super Move pushes combo multiplier past `x8.0` up to `x16.0` (with crackling gold aura & bonus Super points), venting to `0%` if hit.
- [x] **Daily Seed Grand Tour:** UTC date-seeded deterministic stage remix + 2 daily modifiers (`solar_flare`, `double_fries`, `turbo_fizz`, `armor_convoy`, `glass_cannon`, `point_blank`) and a dedicated 5th leaderboard tab.
- [x] **Stamp Trophy Wall & Postcard/Marine Gallery:** 16 persistent ink-stamped trophies unlocking 4 cabinet themes (`Candy`, `84 Miami Neon`, `Proxima Gold`, `Deep Abyss`), fullscreen 12-illustration comic gallery, and 6 real-prototype marine biology encyclopedia cards.
- [x] **Deterministic PRNG Input Replays:** Separated simulation `Mulberry32` PRNG from cosmetic FX RNG, added compact `UGT1-...` RLE replay codes, replay playback tab, and personal-best Attract Demo override.

### v2.0.0 — The Return Tour Expansion (In Progress — branch `v2.0`)

Full implementation specification: [`V2_PLAN.md`](V2_PLAN.md).

- [ ] **2-ALL Return Loop (`4.24 → 0.00 LY`) & True Last Boss:** Reverse odometer return voyage with tougher patterns and a secret orbital drive-thru final fortress (`tlb-fortress`).
- [ ] **New Stage & Marine Crewmates (6-to-4 Loadout):** Stage 4 Space Drive-Thru highway sector and two new real-prototype marine buddies — **Night Heron** (`heron`, active parry & nocturnal chill) and **Blue-Ringed Octopus** (`octopus`, piercing bio-beam & blue-ring mark debuff) — with 6-buddy roster and 4 active combat slots.
- [ ] **2P Local Co-op:** Dual-pilot cabinet play using the `2P START` / `INSERT COIN` deck with 2+2 crew split, shared combo gauge, Fizz Tether, Ice Share Rescue, and tag-team Super Move.
- [ ] **New Synth Soundtrack, Comic Illustrations & `UGT3-` Replays:** 4 new BGM tracks, 5 new SFX, 7 new comic illustrations (19 total), 24 trophies / 6 cabinet themes, and lossless dual-channel `UGT3-` replay codes.

---

<p>
  <a href="#english">English</a> &nbsp;·&nbsp; <strong>简体中文</strong>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="../README.md#中文">首页说明</a> &nbsp;·&nbsp;
  <a href="DESIGN.md#中文">策划与技术方案</a> &nbsp;·&nbsp;
  <a href="README.md#中文">文档索引</a> &nbsp;·&nbsp;
  <a href="../NOTICE.md#中文">第三方声明</a>
</p>

## 中文

**《海蛞蝓大冒险 GT：比邻星远航》（UMIUSI GT）** 发布后的扩展与更新路线图——在保持零后端极简架构的前提下，把这款复古漫画风纵版街机打磨成体验完备的**当代复古街机**。

### 核心设计原则

- **5–10 分钟紧凑街机节奏：** 即开即玩、节奏利落、高重玩价值。
- **零后端静态包：** 纯 Vite + TypeScript + Canvas 2D + Web Audio（`base: './'`），兼容 GitHub Pages 托管与 PWA 离线安装。
- **版权合规单金拱门：** 所有徽章、掉落物、背景设施、图标、战绩小票与首领结构统一使用单抛物线金拱门。
- **真实原型非拟人化生物：** 全部海洋伙伴与反派陆蛞蝓均保留现实物种轮廓。
- **固定 `60 Hz` 仿真纯净度：** 坚持固定步长（`FIXED_DT = 1/60 s`），为后续确定性录像与每日种子打基础。

### 版本总览

| 版本 | 定位 | 核心更新方向 | 状态 |
| --- | --- | --- | --- |
| **v1.0.0** | 公开初版 | 三关战役、无限 GT、12 张漫画插画、16-bit 像素战区、四大老街机灵魂包、纯 Web Audio 80s 合成 | 已发布 |
| **v1.1.0** | 品质与触感版 | 原生手柄与震动、手机相对拖拽与触控按钮栏、自定义改键与无障碍选项、PWA 离线安装、快餐小票战绩图导出 | 已发布 |
| **v1.2.0** | 街机魂进阶版 | 隐藏 `TEST / SERVICE` DIP 菜单、复古视觉滤镜、Sound Test 音乐盒 + 实时音频示波器、选关/Boss 练习、Boss Rush、2 分钟 Caravan | 已发布 |
| **v1.5.0** | 玩法深度版 | 多口味可乐冰底盘、满气 OVERFIZZ 过载倍率、每日种子挑战、邮戳成就墙与图鉴画廊、确定性 PRNG 录像回放码 | 已发布 |
| **v2.0.0** | 返航大更新 | 2-ALL 返航模式（`4.24 → 0.00 LY`）与隐藏真 Boss、Stage 4「太空得来速」、夜鹭与蓝环章鱼（6 选 4 编队）、2P 本地同屏双打、`UGT3-` 录像码、新 BGM 与插画（[`V2_PLAN.md`](V2_PLAN.md)） | 开发中（`v2.0` 分支） |

---

### v1.0.0 — 公开初版（已发布）

- [x] 三关远航战役（`0.00 → 4.24 LY`）+ 无限 GT 循环模式。
- [x] 复古漫画糖果街机框体 + 16-bit 像素风 Canvas 2D 战区。
- [x] 12 张复古漫画插画（`public/assets/art/manifest.json`）及离线 SVG 兜底。
- [x] 五位真实原型、非拟人化海洋角色阵容。
- [x] 经典街机灵魂包：待机演示、投币指示灯、中场强敌、`WARNING!!` 警报、薯条连吃倍率链、`100% WIPE!` 全灭奖、贴脸暴击、隐藏彩蛋、过关结算清单、`1CC` 徽章与 3 字母转盘留名。
- [x] 纯 Web Audio 实时合成器（6 首 BGM + 20 种音效）。

### v1.1.0 — 品质与触感版（已发布）

- [x] **原生手柄支持与震动（Gamepad API）：** 标准手柄即插即玩（左摇杆死区 + 十字键、边沿触发冲刺/大招/切阵型/暂停/投币、菜单导航与双马达震动）。
- [x] **移动端触屏深度适配：** 相对位移拖拽（手指不遮挡自机）、`touch-action: none` 防误滚、专属底部触控操作栏（`聚焦`、`广域/聚焦`、`碳酸冲刺`、`大招!`）、窄屏机台布局优化。
- [x] **自定义改键与无障碍辅助：** 持久化改键与冲突自动互换、**默认 WASD** 与 **街机经典** 预设、高对比度敌弹描边、弱化屏闪/震动开关、手柄震动开关。
- [x] **PWA 离线安装：** 全相对路径 `manifest.webmanifest`、单金拱门 `192×192` / `512×512` PNG 图标、适配 GitHub Pages 子路径的 Service Worker（页面与脚本网络优先，图片资源 SWR）。
- [x] **复古快餐小票战绩图导出：** 纯 Canvas 生成带锯齿撕边的「比邻星上市小票」PNG，包含得分、金拱门、评级印章、`1CC` 封蜡、连击波形与复古条形码。

### v1.2.0 — 街机魂进阶版（已发布）

- [x] **隐藏 `TEST / SERVICE` DIP 测试菜单（`F2` / DIP 按钮）：**
  - 难度档位：`冰爽休闲（NOVICE）` / `标准街机（ARCADE）` / `碳酸过载（MANIAC，含复仇弹）`。
  - 初始可乐冰格数（`2` / `3` / `4`）、`自动冲刺护盾（AUTO-DASH）`、`判定点常显`、`动态难度（Rank）` 开关与实时读数。
  - 视觉滤镜：`纯净（CLEAN）` / `CRT 扫描线` / `掌机绿屏（GAMEBOY）` / `漫画网点（HALFTONE）`。
- [x] **Sound Test 音乐盒与实时音频示波器：** 新增第 7 首 BGM `'caravan'`（`152 BPM`），支持全部 7 首曲目与 20 种音效试听；通过 Web Audio `AnalyserNode` 为右栏 `#osc-canvas` 增加 `连击 / 音频` 实时波形切换。
- [x] **选关与 Boss 专项练习模式：** 自由选择 1–3 关、全关或直跳 Boss、自定义主炮等级（`1–5`）与出战伙伴（不计入排行榜）。
- [x] **Boss Rush 连战模式：** 全员满编连续迎战 3 位中场强敌 + 3 位关底首领，配备毫秒级速通计时器与独立榜单。
- [x] **2 分钟 Caravan 限时刷分赛：** 专属 120 秒高密度波次编排与冲刺 Boss 奖励，配备独立榜单。

### v1.5.0 — 玩法深度版（已发布）

- [x] **多口味可乐冰底盘选机：** 经典焦糖可乐（均衡）、零度苏打冰（刷分流：20% 低耗冲刺、大擦弹、初始少 1 冰）、海盐柠檬冰沙（1CC 稳健流：抗热浪、伤害 +15%、护体清弹更大），并配备专属 16-bit 像素冰块配色。
- [x] **满气过载（OVERFIZZ）风险回报：** 满气不放招继续擦弹击杀可将连击倍率从 `x8.0` 突破至 `x16.0`（附金色过载光环与放大招加分），受击则强制泄压归零。
- [x] **每日特快种子挑战（Daily GT）：** 基于 UTC 日期的确定性随机种子与每日双词条（热浪/双倍薯条/极速充气/重甲编队/脆冰/贴脸暴击），配备第 5 个独立排行榜分页。
- [x] **邮戳成就墙与明信片/生物图鉴：** 16 枚持久化邮戳解锁 4 套机台配色主题（糖果机台 / 84 迈阿密霓虹 / 比邻星鎏金 / 深海幽青）、12 张复古插画全屏预览及 6 张真实原型海洋生物志卡片。
- [x] **确定性 PRNG 录像回放码：** 仿真层全面切换至可设种子 `Mulberry32` PRNG，支持导出紧凑 `UGT1-...` RLE 回放码、图鉴粘贴播放与「设为标题最佳待机演示」。

### v2.0.0 — 返航大更新（开发中 — `v2.0` 分支）

完整技术规格书见：[`V2_PLAN.md`](V2_PLAN.md)。

- [ ] **2-ALL 返航模式（`4.24 → 0.00 LY`）与隐藏真 Boss：** 里程表反向倒数携金拱门杀回地球，挑战太空得来速最终要塞（`tlb-fortress`）。
- [ ] **新关段与新海洋伙伴（6 选 4 编队）：** 太空得来速高速路以及两位真实原型新伙伴——**夜鹭**（`heron`，截弹波刃与夜露镇温）与**蓝环章鱼**（`octopus`，穿透生物光束与蓝环标记增伤），升级为 6 选 4 出战编队。
- [ ] **2P 本地同屏双打：** 启用珊瑚粉 `2P START` 投币区双打设计，支持 2+2 编队接管、共享连击槽、碳酸羁绊线、分冰救援与合体上市大招。
- [ ] **全新合成器原声、漫画插画与 `UGT3-` 录像码：** 新增 4 首 BGM、5 种 SFX、7 张漫画插画（总计 19 张）、24 枚邮戳成就 / 6 套机台主题与双通道无损 `UGT3-` 回放码。
