# UMIUSI GT Documentation Index / 文档索引

<p>
  <strong>English</strong> &nbsp;·&nbsp; <a href="#中文">简体中文</a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="../README.md#english">README</a> &nbsp;·&nbsp;
  <a href="DESIGN.md#english">Design &amp; Architecture</a> &nbsp;·&nbsp;
  <a href="../NOTICE.md#english">Notices</a>
</p>

## English

Index of all public documentation for **UMIUSI GT: The Proxima Grand Tour**.

### Documents

| Document | Description |
| --- | --- |
| [`../README.md`](../README.md#english) | Project overview, live demo, controls, local development, and GitHub Pages deployment |
| [`DESIGN.md`](DESIGN.md#english) | Full bilingual design & technical specification: lore, crew roster, visual pipeline, tuning parameters, stages, audio, storage, and deployment |
| [`ROADMAP.md`](ROADMAP.md#english) | Post-v1.0 roadmap covering v1.1, v1.2, v1.5, and v2.0 expansion milestones |
| [`V2_PLAN.md`](V2_PLAN.md) | Detailed v2.0.0 (*The Return Tour*) specification (Chinese-primary with bilingual identifiers): M1–M6 milestones, 6-to-4 crew loadout, Night Heron & Blue-Ringed Octopus, Stage 4, TLB, 2P co-op, and `UGT3-` replays |
| [`../NOTICE.md`](../NOTICE.md#english) | Independence disclaimer, dependency licenses, artwork & audio asset declarations |
| [`../LICENSE`](../LICENSE) | MIT License text |

### Quick Facts

| Item | Value |
| --- | --- |
| Live Demo | <https://terranmmg.github.io/UmiusiGT/> |
| Genre | 1982–1999 retro-comic vertical arcade shoot-'em-up (shmup) |
| Tech Stack | Vite 6 + TypeScript 5 + HTML5 Canvas 2D + Web Audio API |
| Runtime Dependencies | Zero (no backend, no external fonts, no CDN requests) |
| Logical Playfield | `540 × 760 px` at fixed `60 Hz` timestep (`dt = 1/60 s`) |
| Modes | Campaign (`0.00 → 4.24 → 0.00 LY` 2-ALL Return Loop + TLB Ω), Stage 4 Space Drive-Thru, Endless GT, Boss Rush & Boss Rush EX (8 fights), 2-Min Caravan, Daily GT, Practice (ST 1–4 + TLB), 2P Local Co-op |
| Audio | Real-time Web Audio synth (`11` BGM tracks, `25` SFX) + Sound Test & live oscilloscope |
| Content & Collection | `19` retro-comic illustrations (`public/assets/art/manifest.json`), 6-to-4 marine crew loadout, `24` Stamp Trophies, `6` cabinet themes, Gallery Field Guide (`8` crew / `11` foes / `5` bosses / `6` pickups), lossless `UGT3-` replays, unlimited continues in Campaign/Endless/Practice |
| Languages | English / 简体中文 (runtime toggle) |
| Persistence | Browser `localStorage` with in-memory fallback (settings + top-8 leaderboards) |
| License | MIT |

---

<p>
  <a href="#english">English</a> &nbsp;·&nbsp; <strong>简体中文</strong>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="../README.md#中文">首页说明</a> &nbsp;·&nbsp;
  <a href="DESIGN.md#中文">策划与技术方案</a> &nbsp;·&nbsp;
  <a href="../NOTICE.md#中文">第三方声明</a>
</p>

## 中文

**《海蛞蝓大冒险 GT：比邻星远航》（UMIUSI GT）** 公开文档索引。

### 文档清单

| 文档 | 内容说明 |
| --- | --- |
| [`../README.md`](../README.md#中文) | 项目简介、在线试玩、按键操作、本地开发与 GitHub Pages 部署 |
| [`DESIGN.md`](DESIGN.md#中文) | 完整中英文策划与技术方案：世界观、伙伴编队、美术管线、数值参数、关卡流程、音频、存档与部署 |
| [`ROADMAP.md`](ROADMAP.md#中文) | 发布后更新路线图（v1.1 / v1.2 / v1.5 / v2.0 演进规划） |
| [`V2_PLAN.md`](V2_PLAN.md) | v2.0.0「返航大更新」详细实施规格书（M1–M6 里程碑、6 选 4 编队、夜鹭与蓝环章鱼、Stage 4、TLB、2P 双打与 `UGT3-` 回放码） |
| [`../NOTICE.md`](../NOTICE.md#中文) | 独立声明、依赖协议、美术与音频资产来源说明 |
| [`../LICENSE`](../LICENSE) | MIT 开源协议全文 |

### 快速概览

| 项目 | 参数 / 说明 |
| --- | --- |
| 在线试玩 | <https://terranmmg.github.io/UmiusiGT/> |
| 游戏类型 | 1982–1999 复古漫画风纵版街机弹幕射击（Shmup） |
| 技术栈 | Vite 6 + TypeScript 5 + HTML5 Canvas 2D + Web Audio API |
| 运行时依赖 | 零依赖（无后端、无外部字体、无 CDN 请求） |
| 逻辑战区 | `540 × 760 px`，固定 `60 Hz` 物理步长（`dt = 1/60 s`） |
| 游戏模式 | 远航战役（`0.00 → 4.24 → 0.00 LY` 2-ALL 返航二周目 + 隐藏真 Boss Ω）、Stage 4 太空得来速、无限 GT、Boss Rush 与 Boss Rush EX（8 场连战）、2 分钟 Caravan、每日特快 Daily GT、专项练习（ST 1–4 + TLB）、2P 本地同屏双打 |
| 音频系统 | 纯 Web Audio 实时合成（`11` 首 BGM + `25` 种音效）+ 音乐盒与实时示波器 |
| 内容与收集 | `19` 张复古漫画插画（`public/assets/art/manifest.json`）、6 选 4 海洋伙伴自由编队、`24` 枚邮戳成就、`6` 套机台主题、画廊图鉴 Field Guide（`8` 伙伴 / `11` 敌机 / `5` 首领 / `6` 道具）、无损 `UGT3-` 回放码、战役/无限/练习无限续关 |
| 界面语言 | English / 简体中文（游戏内实时切换） |
| 本地存档 | 浏览器 `localStorage` + 内存兜底（偏好设置 + 前 8 名高分榜） |
| 开源协议 | MIT |
