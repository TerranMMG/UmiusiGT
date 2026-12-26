# UMIUSI GT / 海蛞蝓大冒险 GT

<p align="center">
  <img src="docs/assets/hero-poster.jpg" alt="UMIUSI GT — 海蛞蝓大冒险：比邻星远航" width="420" />
</p>

<p align="center">
  <strong>English</strong> &nbsp;·&nbsp; <a href="#中文">简体中文</a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="https://terranmmg.github.io/UmiusiGT/">Play Online</a> &nbsp;·&nbsp;
  <a href="docs/DESIGN.md#english">Design &amp; Architecture</a> &nbsp;·&nbsp;
  <a href="docs/ROADMAP.md#english">Roadmap</a> &nbsp;·&nbsp;
  <a href="docs/README.md#english">Docs</a> &nbsp;·&nbsp;
  <a href="NOTICE.md#english">Notices</a>
</p>

## English

**UMIUSI GT: The Proxima Grand Tour** is a 1982–1999 retro-futuristic flat-comic vertical arcade shoot-'em-up built with Vite, TypeScript, HTML5 Canvas 2D, and pure Web Audio synthesis — now updated to **v2.0.0 — The Return Tour Edition**.

Evil Land Slugs have hauled every **single golden arch** sign on Earth 4.24 light-years away to Proxima Centauri! Hop onto a chilled block of Cola Ice alongside **Finest Pigeon**, **Moon Jellyfish**, **Pufferfish**, **Mantis Shrimp**, **Night Heron**, and **Blue-Ringed Octopus**, graze bullets to build Fizz, smash the brass bell for your full-screen super move — **“Ring ’Em Up!!”** — and ride the **2-ALL Return Loop (`4.24 → 0.00 LY`)** all the way home through the Space Drive-Thru and **Fortress Ω**!

- **Play Online:** <https://terranmmg.github.io/UmiusiGT/>
- **Version:** `v2.0.0` — The Return Tour Edition
- **Genre:** Vertical Arcade Shmup (Campaign 1-ALL / 2-ALL, Endless GT, Boss Rush & Boss Rush EX, 2-Min Caravan, Daily GT, Practice, 2P Local Co-op)
- **Stack:** Vite + TypeScript + HTML5 Canvas 2D + Web Audio API (zero runtime dependencies, zero backend)
- **Languages:** English / 简体中文 (switchable in-game)
- **License:** MIT — see [LICENSE](LICENSE)

---

### Features

- **Retro-comic candy cabinet + 16-bit pixel playfield:** Three-column desktop arcade cabinet UI framed with **19 retro-comic illustrations** (`public/assets/art/manifest.json`), paired with a crisp 16-bit pixel-art Canvas 2D combat zone and an optional CRT scanline toggle.
- **2-ALL Return Loop & New Stages:** Clear the 3-stage outbound tour and enter the **2-ALL Return Loop (`4.24 → 0.00 LY`)** featuring Stage 4 **Space Drive-Thru** (`54s`, 3-lane highway + 3-phase window-hopping boss) and Stage 5 **Earth Orbital Final Siege** (`46s` + secret 4-phase **True Last Boss `Fortress Ω`**).
- **Full Mode Lineup:** Campaign (`1-ALL` / `2-ALL`), **Endless GT**, **Boss Rush (6)** & **Boss Rush EX (8)**, **2-Min Caravan**, UTC-seeded **Daily GT**, **Practice** (Stages 1–4 + **TLB Ω**), and **2P Local Co-op**.
- **6 Marine Buddies & Free 6-to-4 Loadout:** Pilot the Cola Ice raft with **6 real-prototype marine buddies** — **Finest Pigeon** (locked lead), **Moon Jellyfish**, **Pufferfish**, **Mantis Shrimp**, **Night Heron** (bullet-parrying sentry), and **Blue-Ringed Octopus** (ring-mark breaker) — using free 6-to-4 squad customization and 3 quick presets (`Classic`, `Night Watch`, `Score Rush`).
- **2P Local Co-op:** Drop in Coral Co-Captain P2 with an independent flavor chassis, 2+2 crew split (with live takeover when a captain goes down), **Fizz Tether**, **Cryo-Bubble Dash/Tow Rescue**, Tag-Team Super **“Double IPO Bell!!”**, Keyboard/Gamepad-locked 2P controls (the top-bar lock protects your saved 1P mouse preference), and a dedicated `coop` leaderboard.
- **Cola-Ice physics, Overfizz & Super Move:** Multi-flavor Cola Ice chassis (`Classic`, `Zero-Soda`, `Sea-Salt Lemon`), ice integrity (`3` start / `4` max), Proxima heatwave temperature, `40 px` graze charging, **Overfizz** (`100%` hold multiplier up to `x16.0`), invulnerable Fizz Dashes (`30%` Fizz) with foam wakes, and the screen-wide **“Ring ’Em Up!!”** golden shockwave.
- **Accessible Progression:** **Unlimited free continues** in Campaign (1P/2P), Endless GT, and Practice with full Cola Ice refreeze (`1CC`, `Loop 2`, `TLB`, and Rank still track `continuesUsed`). Timed/seeded `boss_rush`, `caravan`, and `daily` remain single-credit challenge modes.
- **Classic arcade soul:** Attract Mode demo, Insert Coin indicator, mid-bosses, `WARNING!!` klaxons, Fry Medal chains, `100% WIPE!` formation bonuses, point-blank (`CLOSE!`) crits, shootable secret props, stage-clear tallies, `1CC` badges, Service DIP menu (`[F2]`), and a 3-letter arcade Name Entry wheel.
- **Pure Web Audio 80s synth:** Zero external audio files — **11 real-time Web Audio BGM loops + 25 SFX**, plus an interactive **Sound Test / Jukebox** and live **AUDIO / COMBO** oscilloscope toggle.
- **Collection, Gallery & Replays:** **24 Stamp Trophies & 6 Distinct Cabinet Themes** (including redesigned **`Drive-Thru Neon`** emerald-mint and **`Solar Return Gold`** pearl-ivory/crimson-gold), an **Expanded Gallery Field Guide** (`8` Crew + `11` Enemies + `5` Bosses + `6` Pickups with composite pixel-art previews), lossless **`UGT3-` dual-channel replay codes** (backward-compatible with `UGT1-`/`UGT2-`, with personal-best Attract Demo override), and updated **Receipt PNG export** (`1-ALL` / `2-ALL` / `2-ALL★`, 2P split scores, squad chips).
- **Offline-ready static bundle:** Built with `base: './'`, zero runtime network calls, and `localStorage` persistence with a safe in-memory fallback.

---

### Controls

1P supports **Keyboard** (auto-fire enabled) or **Mouse** mode from the cabinet top bar. **2P Local Co-op locks controls to Keyboard / Gamepad** (the top-bar lock protects your saved 1P mouse preference).

| Player / Scope | Default Keys | Action / Preset Notes |
| --- | --- | --- |
| **1P Movement** | `WASD` | Steer Cola Ice raft (also configurable to **Arcade Classic** preset in Options) |
| **1P Actions** | `Shift` / `Q` / `Space` / `X` / `P` | Focus (hold) / Toggle `WIDE`↔`FOCUS` / Fizz Dash (`30%`) / Super **“Ring ’Em Up!!”** (`100%`) / Pause |
| **2P Movement** | `↑↓←→` | Steer Coral Co-Captain P2 (**`IJKL` Compact** preset available in Options) |
| **2P Actions** | `L` / `U` / `J` / `K` / `Esc` | Focus (hold) / Toggle `WIDE`↔`FOCUS` / Fizz Dash (`30%`) / Super (`100%`) / Pause |
| **Arcade System** | `[5]` / `[2]` / `[F2]` | Insert Coin (`+1`) / 2P Drop-in / Service DIP Menu |

In **1P Mouse** mode, move the cursor to steer, hold left-click to fire, right-click to Fizz Dash, and double-click left to trigger the Super Move. In **2P Co-op**, both captains at `100%` Fizz trigger **“Double IPO Bell!!”**, and dashing through or holding near a downed partner performs a **Cryo-Bubble Dash/Tow Rescue**.

---

### Local Development

```bash
npm ci
npm run dev        # Start Vite dev server
npm run typecheck  # Run TypeScript strict check
npm test           # Run Node unit & regression test suite (tests/*.test.ts)
npm run build      # Type-check and build static bundle to dist/ (base: './')
npm run preview    # Preview production dist/
```

---

### Deployment

Automated via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) using GitHub Actions and GitHub Pages (`base: './'`, compatible with `https://<user>.github.io/<repo>/` subpaths). The `v2.0` branch is ready to merge to `main` when publishing:

1. Merge `v2.0` into `main` and push.
2. In repository **Settings → Pages → Source**, select **GitHub Actions**.
3. The workflow runs `npm ci && npm run build` and deploys `dist/` to GitHub Pages.

---

### Documentation

- **Design & Architecture:** [docs/DESIGN.md](docs/DESIGN.md#english) — Full lore, compliance rules, crew roster, tuning tables, stages, audio, storage, and deployment details.
- **Roadmap:** [docs/ROADMAP.md](docs/ROADMAP.md#english) — Planned post-v1.0 expansions (v1.1–v2.0).
- **Documentation Index:** [docs/README.md](docs/README.md#english) — Quick facts and document map.
- **Third-Party Notices:** [NOTICE.md](NOTICE.md#english) — Independence disclaimer, dependencies, and asset declarations.

---

### License & Credits

Released under the **MIT License** — see [LICENSE](LICENSE).

Asset declarations, independence disclaimers, and tooling credits are listed in [NOTICE.md](NOTICE.md#english).

---

<p>
  <a href="#english">English</a> &nbsp;·&nbsp; <strong>简体中文</strong>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="https://terranmmg.github.io/UmiusiGT/">在线试玩</a> &nbsp;·&nbsp;
  <a href="docs/DESIGN.md#中文">策划与技术方案</a> &nbsp;·&nbsp;
  <a href="docs/ROADMAP.md#中文">更新路线图</a> &nbsp;·&nbsp;
  <a href="docs/README.md#中文">文档索引</a> &nbsp;·&nbsp;
  <a href="NOTICE.md#中文">第三方声明</a>
</p>

## 中文

<p align="center">
  <img src="docs/assets/origin-meme.jpg" alt="起源梗图：邪恶的陆蛞蝓把所有金拱门都搬去了比邻星" width="460" />
</p>

**《海蛞蝓大冒险 GT：比邻星远航》（UMIUSI GT）** 是一款 1982–1999 复古未来主义平面漫画风纵版街机弹幕射击游戏，基于 Vite、TypeScript、HTML5 Canvas 2D 与纯 Web Audio 实时合成打造——现已升级至 **v2.0.0 返航大更新（The Return Tour Edition）**。

邪恶的陆蛞蝓把地球上的**单金拱门招牌**全都拖去了 4.24 光年外的比邻星！坐着一大块冰镇可乐冰，与**最优质的鸽子**、**海月水母**、**小河豚**、**皮皮虾炮手**、**夜鹭哨兵**与**蓝环章鱼**自由组队启程远航，擦弹积攒碳酸气压，满气瞬间敲响铜钟发动全屏大招——**「好，让他们上市！」**——并在通关后踏上 **2-ALL 返航二周目（`4.24 → 0.00 光年`）**，杀穿太空得来速与隐藏真最终首领 **特大堡垒号 Ω**！

- **在线试玩：** <https://terranmmg.github.io/UmiusiGT/>
- **当前版本：** `v2.0.0` 返航大更新
- **游戏类型：** 纵版街机弹幕射击（1-ALL/2-ALL 战役 / 无限 GT / Boss Rush & EX / 2 分钟 Caravan / 每日特快 / 专项练习 / 2P 本地双打）
- **技术栈：** Vite + TypeScript + HTML5 Canvas 2D + Web Audio API（零运行时依赖、零后端）
- **界面语言：** English / 简体中文（游戏内实时切换）
- **开源协议：** MIT — 详见 [LICENSE](LICENSE)

---

### 核心特色

- **复古漫画街机框体 + 16-bit 像素战区：** 桌面端三栏漫画街机 UI 搭配 **19 张复古漫画插画**（由 `public/assets/art/manifest.json` 管控），核心战区采用锐利的 16-bit 像素风 Canvas 2D 绘制，并支持 CRT 扫描线开关。
- **2-ALL 返航二周目与全新关卡：** 通关三关远航后开启 **2-ALL 返航二周目（`4.24 → 0.00 光年`）**，新增第 4 关**太空得来速（Space Drive-Thru）**（`54s`，三车道高速 + 三阶段窗口跳跃首领）与第 5 关**地球轨道终极围攻**（`46s` + 四阶段隐藏真最终首领 **`Fortress Ω` / 特大堡垒号 Ω**）。
- **全模式矩阵：** 战役（`1-ALL` / `2-ALL`）、**无限 GT**、**Boss Rush（6 战）**与 **Boss Rush EX（8 战）**、**2 分钟 Caravan**、UTC 日期种子 **每日特快 Daily GT**、**专项练习**（第 1–4 关 + **TLB Ω**），以及 **2P 本地双打**。
- **6 位海洋伙伴与自由 6 选 4 编队：** 收录 **6 位真实生物原型海洋伙伴**——**最优质的鸽子**（固定领航）、**海月水母**、**小河豚**、**皮皮虾炮手**、**夜鹭**（弹幕截消哨兵）与 **蓝环章鱼**（蓝环标记破防），支持自由 6 选 4 编队与 3 套快速预设（`经典远航`、`返航护卫`、`极速刷分`）。
- **2P 本地双打合作：** 珊瑚副船长 2P 随时参战，拥有独立可乐冰口味底盘、2+2 伙伴分队（搭档倒地时自动接管火力）、**碳酸连线（Fizz Tether）**、**冰冻气泡舱冲刺/贴近救援**、双满气合体大招 **「联合上市！双钟齐鸣！」（“Double IPO Bell!!”）**，2P 模式下自动锁定键盘/手柄操控（顶部锁定保护已保存的 1P 鼠标偏好），并配有专属 `coop` 合作排行榜。
- **可乐冰物理、Overfizz 与终极大招：** 三口味可乐冰底盘（经典焦糖 / 零度苏打 / 海盐柠檬），兼顾可乐冰耐久（初始 `3` / 上限 `4`）、热浪温度与 `40 px` 擦弹充能，支持 **Overfizz** 满气过载倍率（最高 `x16.0`）、无敌碳酸冲刺（耗 `30%` 气压）及全屏大招「好，让他们上市！」。
- **无压力畅玩与硬核记录并存：** 战役（1P/2P）、无限 GT 与专项练习支持**无限免费续币**并满格复冻可乐冰（`1CC`、`Loop 2`、`TLB` 与动态难度仍准确记录 `continuesUsed`）；计时/种子类 `boss_rush`、`caravan` 与 `daily` 保持单币挑战制。
- **原汁原味老街机系统：** 待机演示（Attract Demo）、投币指示灯、中场强敌、`WARNING!!` 警报、薯条连吃倍率链、`100% WIPE!` 编队全灭奖、贴脸暴击、可射击隐藏彩蛋、过关结算清单、`1CC` 徽章、机台服务菜单（`[F2]`）与 3 字母街机留名转盘。
- **纯 Web Audio 80 年代复古合成：** 零外部音频文件，实时合成 **11 首 BGM 循环与 25 种街机音效**，内置 **Sound Test 音乐盒** 与可切换 **音频/连击实时示波器**。
- **收藏图鉴、录像与战绩小票：** **24 枚邮戳成就与 6 套机台配色主题**（含重制的翡翠薄荷 **`得来速霓虹`（`Drive-Thru Neon`）** 与珍珠象牙红金 **`凯旋日冕金`（`Solar Return Gold`）**）、**扩充图鉴生物志**（`8` 伙伴 + `11` 敌机 + `5` 首领 + `6` 道具，含复合像素精灵预览）、无损 **`UGT3-` 双通道录像分享码**（向后兼容 `UGT1-`/`UGT2-`，支持设为标题最佳待机演示），以及升级版 **战绩小票 PNG 导出**（含 `1-ALL` / `2-ALL` / `2-ALL★`、2P 分项得分与出战伙伴徽章）。
- **离线静态包：** 配置 `base: './'`，零运行时网络请求；设置与排行榜存储在 `localStorage` 并提供内存兜底。

---

### 操作说明

1P 支持在机台顶部栏自由切换 **键盘流**（默认自动连射）与 **鼠标流**。**2P 本地双打模式锁定为键盘 / 手柄操控**（顶部锁定保护已保存的 1P 鼠标偏好）。

| 玩家 / 范围 | 默认按键 | 功能 / 预设说明 |
| --- | --- | --- |
| **1P 移动** | `WASD` | 操控 1P 可乐冰（可在设置中切换为 **街机经典** 预设） |
| **1P 操作** | `Shift` / `Q` / `Space` / `X` / `P` | 聚焦（按住）/ 切换 `WIDE`↔`FOCUS` 阵型 / 碳酸冲刺（`30%`）/ 终极大招（`100%`）/ 暂停 |
| **2P 移动** | `↑↓←→` | 操控 2P 珊瑚副船长（可在设置中切换为 **`IJKL` 紧凑** 预设） |
| **2P 操作** | `L` / `U` / `J` / `K` / `Esc` | 聚焦（按住）/ 切换 `WIDE`↔`FOCUS` 阵型 / 碳酸冲刺（`30%`）/ 终极大招（`100%`）/ 暂停 |
| **街机系统键** | `[5]` / `[2]` / `[F2]` | 投币（`+1`）/ 2P 随时参战 / 服务 DIP 菜单 |

在 **1P 鼠标流** 下：移动鼠标控位，按住左键开火，右键碳酸冲刺，双击左键触发终极大招。在 **2P 双打** 中：双方均满气触发 **「联合上市！双钟齐鸣！」**，冲刺穿过或贴近气泡舱中的倒地搭档即可完成 **冰冻气泡舱救援**。

---

### 本地开发

```bash
npm ci
npm run dev        # 启动 Vite 开发服务器
npm run typecheck  # 运行 TypeScript 严格类型检查
npm test           # 运行 Node 单元与回归测试套件（tests/*.test.ts）
npm run build      # 类型检查并构建静态产物至 dist/（base: './'）
npm run preview    # 预览 dist/ 生产构建
```

---

### 部署说明

已配置 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)，通过 GitHub Actions 自动构建并部署至 GitHub Pages（`base: './'`，兼容 `https://<user>.github.io/<repo>/` 子路径）。当前 `v2.0` 分支已就绪，发布时合并至 `main` 即可：

1. 将 `v2.0` 分支合并并推送至 `main`；
2. 进入仓库 **Settings → Pages → Source**，选择 **GitHub Actions**；
3. 工作流自动执行 `npm ci && npm run build` 并将 `dist/` 发布到 GitHub Pages。

---

### 相关文档

- **策划与技术方案：** [docs/DESIGN.md](docs/DESIGN.md#中文) — 完整世界观、合规规范、伙伴编队、数值参数、关卡流程、音频、存档与部署说明。
- **更新路线图：** [docs/ROADMAP.md](docs/ROADMAP.md#中文) — 发布后 v1.1–v2.0 演进规划。
- **文档索引：** [docs/README.md](docs/README.md#中文) — 快速概览与文档导航。
- **第三方声明：** [NOTICE.md](NOTICE.md#中文) — 独立声明、依赖协议及美术/音频素材说明。

---

### 许可与致谢

本项目基于 **MIT 协议** 开源，详见 [LICENSE](LICENSE)。

素材声明、独立免责声明与构建工具致谢详见 [NOTICE.md](NOTICE.md#中文)。
