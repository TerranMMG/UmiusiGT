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

**UMIUSI GT: The Proxima Grand Tour** is a 1982–1999 retro-futuristic flat-comic vertical arcade shoot-'em-up built with Vite, TypeScript, HTML5 Canvas 2D, and pure Web Audio synthesis.

Evil Land Slugs have hauled every **single golden arch** sign on Earth 4.24 light-years away to Proxima Centauri! Hop onto a chilled block of Cola Ice alongside **The Finest Pigeon**, **Moon Jellyfish**, **Pufferfish**, and **Mantis Shrimp**, graze bullets to build Fizz, and smash the brass bell for your full-screen super move — **“Ring ’Em Up!!”**

- **Play Online:** <https://terranmmg.github.io/UmiusiGT/>
- **Genre:** Vertical Arcade Shmup (Campaign, Endless GT, Boss Rush, 2-Min Caravan, Practice)
- **Stack:** Vite + TypeScript + HTML5 Canvas 2D + Web Audio API (zero runtime dependencies, zero backend)
- **Languages:** English / 简体中文 (switchable in-game)
- **License:** MIT — see [LICENSE](LICENSE)

---

### Features

- **Retro-comic candy cabinet + 16-bit pixel playfield:** Three-column desktop arcade cabinet UI framed with 12 comic illustrations (`public/assets/art/manifest.json`), paired with a crisp 16-bit pixel-art Canvas 2D combat zone and an optional CRT scanline toggle.
- **Cola-Ice physics & Fizz Dash:** Manage ice integrity (`3` start / `4` max) and Proxima heatwave temperature, graze bullets within `40 px` to charge CO₂ Fizz, and fire invulnerable Fizz Dashes (`30%` Fizz) that leave bullet-clearing foam wakes.
- **Screen-wide super move (“Ring ’Em Up!!”):** At `100%` Fizz, trigger a comic cut-in and golden shockwave that converts enemy bullets into bonus fries and stamps foes **SERVED!** / **COOKED!**.
- **Five real-prototype marine crewmates:** Start with the **Great Sea Slug** and **The Finest Pigeon**, then recruit **Moon Jellyfish** (homing arcs), **Pufferfish** (frost-spine scatter), and **Mantis Shrimp** (shield-cracking cavitation punch) across the campaign — or launch **Endless GT** with the full crew ready.
- **Classic arcade soul:** Attract Mode demo, Insert Coin indicator, mid-bosses in all three stages, `WARNING!!` klaxon sequences, Fry Medal chains, `100% WIPE!` formation bonuses, point-blank (`CLOSE!`) crits, shootable secret props, stage-clear tallies, `1CC` badges, and a 3-letter arcade Name Entry wheel.
- **Pure Web Audio 80s synth:** Zero external audio files — 7 synthesized BGM loops (including Caravan) and 20 arcade SFX generated in real time, plus an interactive **Sound Test / Jukebox** and live **AUDIO / COMBO** oscilloscope toggle.
- **v1.1–v1.2 modern retro arcade upgrades:** Native **Gamepad API** + dual-rumble vibration, mobile **relative-drag touch** + Touch Action Dock, persistent **key rebinding & presets**, high-contrast enemy bullet rings, reduced flash/shake mode, **PWA offline install**, shareable **retro thermal receipt PNG export**, hidden **`TEST / SERVICE` DIP menu (`F2`)** with `NOVICE`/`ARCADE`/`MANIAC` difficulty, `AUTO-DASH`, `GAMEBOY`/`HALFTONE`/`CRT`/`CLEAN` filters, **Stage/Boss Practice**, **Boss Rush**, and **2-Minute Caravan** with dedicated leaderboard tabs.
- **Offline-ready static bundle:** Built with `base: './'`, zero runtime network calls, and `localStorage` persistence with a safe in-memory fallback.

---

### Controls

Switch between **Keyboard** (auto-fire enabled) and **Mouse** mode from the cabinet top bar.

| Key | Action |
| --- | --- |
| `WASD` / `↑↓←→` | Steer Cola Ice raft (or guide smoothly in `MOUSE` mode) |
| `Shift` (Hold) | Focus slow + reveal core hitbox & tighten fire |
| `Q` / `E` | Toggle `WIDE` / `FOCUS` formation |
| `Space` / `C` / Right-click | Fizz Dash (costs `30%` Fizz, brief invincibility + foam wake) |
| `X` / `K` | Super Move: **“Ring ’Em Up!!”** (`100%` Fizz) |
| `P` / `Esc` | Pause / Menu |

In **Mouse** mode, move the cursor to steer, hold left-click to fire, right-click to Fizz Dash, and double-click left to trigger the Super Move.

---

### Local Development

```bash
npm ci
npm run dev        # Start Vite dev server
npm run typecheck  # Run TypeScript strict check
npm run build      # Type-check and build static bundle to dist/ (base: './')
npm run preview    # Preview production dist/
```

---

### Deployment

Automated via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) using GitHub Actions and GitHub Pages (`base: './'`, compatible with `https://<user>.github.io/<repo>/` subpaths):

1. Push to `main`.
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

**《海蛞蝓大冒险 GT：比邻星远航》（UMIUSI GT）** 是一款 1982–1999 复古未来主义平面漫画风纵版街机弹幕射击游戏，基于 Vite、TypeScript、HTML5 Canvas 2D 与纯 Web Audio 实时合成打造。

邪恶的陆蛞蝓把地球上的**单金拱门招牌**全都拖去了 4.24 光年外的比邻星！伟大海蛞蝓带领 **最优质的鸽子**、**海月水母**、**小河豚** 与 **皮皮虾炮手**，坐着一大块冰镇可乐冰启程远航，擦弹积攒碳酸气压，满气瞬间敲响铜钟发动全屏大招——**「好，让他们上市！」**

- **在线试玩：** <https://terranmmg.github.io/UmiusiGT/>
- **游戏类型：** 纵版街机弹幕射击（三关战役 / 无限 GT / Boss Rush / 2 分钟 Caravan / 专项练习）
- **技术栈：** Vite + TypeScript + HTML5 Canvas 2D + Web Audio API（零运行时依赖、零后端）
- **界面语言：** English / 简体中文（游戏内实时切换）
- **开源协议：** MIT — 详见 [LICENSE](LICENSE)

---

### 核心特色

- **复古漫画街机框体 + 16-bit 像素战区：** 桌面端三栏漫画街机 UI 搭配 12 张复古漫画插画（由 `public/assets/art/manifest.json` 管控），核心战区采用锐利的 16-bit 像素风 Canvas 2D 绘制，并支持 CRT 扫描线开关。
- **可乐冰物理与碳酸冲刺：** 兼顾可乐冰耐久（初始 `3` 格 / 上限 `4` 格）与比邻星热浪温度，擦弹（`40 px`）积攒碳酸气压，释放无敌碳酸冲刺（耗 `30%` 气压）并留下消弹泡沫尾迹。
- **全屏终极大招「好，让他们上市！」：** 满气（`100%`）触发漫画切入定格与金色冲击波，将满屏敌弹转化为黄金薯条得分，并给敌人盖上 **已上市!** / **上市!** 印章。
- **五位真实生物原型海洋伙伴：** 开局由**伟大海蛞蝓**与**最优质的鸽子**搭档，战役推进中陆续集结**海月水母**（追踪电弧）、**小河豚**（冰刺散弹）与**皮皮虾炮手**（重锤破盾）；**无限大冒险模式**则全员直接到齐。
- **原汁原味老街机系统：** 待机演示（Attract Demo）、投币指示灯、三关中场强敌、首领 `WARNING!!` 警报、薯条连吃倍率链、`100% WIPE!` 编队全灭奖、贴脸暴击、可射击隐藏彩蛋、过关结算清单、`1CC` 一币通关徽章与 3 字母街机留名转盘。
- **纯 Web Audio 80 年代复古合成：** 零外部音频文件，实时合成全部 7 首 BGM 循环（含 Caravan 疾速曲）与 20 种街机音效，内置 **Sound Test 音乐盒** 与可切换 **音频/连击实时示波器**。
- **v1.1–v1.2 当代复古街机升级：** 原生 **手柄支持与双马达震动**、手机 **相对拖拽触控 + 底部触控操作栏**、持久化 **自定义改键与预设**、高对比度敌弹描边、弱化屏闪/震屏、**PWA 离线安装**、**复古快餐战绩小票 PNG 导出**、隐藏 **`TEST / SERVICE` DIP 测试菜单（`F2`）**（休闲/街机/狂热难度、自动冲刺护盾、绿屏/网点/CRT/纯净滤镜）、**选关/首领专项练习**、**Boss Rush 连战** 与 **2 分钟 Caravan 限时赛**（独立排行榜分页）。
- **离线静态包：** 配置 `base: './'`，零运行时网络请求；设置与排行榜存储在 `localStorage` 并提供内存兜底。

---

### 操作说明

可在机台顶部栏随时切换 **键盘流**（默认自动连射）与 **鼠标流**。

| 按键 | 作用 |
| --- | --- |
| `WASD` / `↑↓←→` | 移动可乐冰（`鼠标流` 下随光标平滑移动） |
| `Shift`（按住） | 精准聚焦减速、显示核心判定点并收拢火力 |
| `Q` / `E` | 切换广域（`WIDE`）/ 聚焦（`FOCUS`）阵型 |
| `Space` / `C` / 右键 | 碳酸冲刺闪避（耗 `30%` 气压，短暂无敌 + 消弹泡带） |
| `X` / `K` | 终极大招「好，让他们上市！」（`100%` 满气） |
| `P` / `Esc` | 暂停 / 菜单 |

在 **鼠标流** 下：移动鼠标控位，按住左键开火，右键碳酸冲刺，双击左键触发终极大招。

---

### 本地开发

```bash
npm ci
npm run dev        # 启动 Vite 开发服务器
npm run typecheck  # 运行 TypeScript 严格类型检查
npm run build      # 类型检查并构建静态产物至 dist/（base: './'）
npm run preview    # 预览 dist/ 生产构建
```

---

### 部署说明

已配置 [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)，通过 GitHub Actions 自动构建并部署至 GitHub Pages（`base: './'`，兼容 `https://<user>.github.io/<repo>/` 子路径）：

1. 推送代码到 `main` 分支；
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
