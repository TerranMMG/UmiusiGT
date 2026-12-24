# UMIUSI GT: Design & Technical Specification / 策划与技术方案

<p>
  <strong>English</strong> &nbsp;·&nbsp; <a href="#中文">简体中文</a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="../README.md#english">README</a> &nbsp;·&nbsp;
  <a href="README.md#english">Docs index</a> &nbsp;·&nbsp;
  <a href="../NOTICE.md#english">Notices</a>
</p>

## English

> - **Full Title:** *UMIUSI GT: The Proxima Grand Tour*
> - **Primary Logo:** `UMIUSI GT`
> - **Genre:** Browser-based 1982–1999 retro-futuristic comic cabinet × 16-bit pixel-art vertical arcade shoot-'em-up (shmup)
> - **Target Hosting:** GitHub Pages static site (`https://terranmmg.github.io/UmiusiGT/`, zero backend, `base: './'`)
> - **Status:** v1.2.0 Public Release Specification

---

### 1. Concept, Story & Bilingual Localization

#### Why “UMIUSI GT”?
- **Umiusi** (from Japanese *umiushi*, sea slug) refers to the protagonist, the **Great Sea Slug**.
- **GT = *Gran Turismo*** (*Grand Tour*): a nod to 1982–1999 pop-culture road-trip romance — riding a giant chilled block of Cola Ice across **4.24 light-years** to Proxima Centauri.
- **Grand Tour motif across the cabinet:** The cockpit displays a retro digital **light-year odometer** (`0.00 LY → 4.24 LY`), inter-stage **80s space-travel postcards**, and a celebratory victory stamp upon returning home.

#### Narrative & Localized Super-Move Humor

| Element | In-Game Expression (EN) | In-Game Expression (ZH) |
| --- | --- | --- |
| Premise | Evil Land Slugs hauled every **single golden arch** sign off Earth to Proxima Centauri to build an orbital fortress. | 邪恶的陆蛞蝓把地球上的**同配色单金拱门招牌**全都拖去比邻星拼成太空堡垒。 |
| Player Craft | The Great Sea Slug and four marine crewmates ride a translucent caramel block of Cola Ice with grazing, fizz, and ice-melt mechanics. | 伟大海蛞蝓带领四位真实原型海洋伙伴坐着巨型焦糖可乐冰出发，具备擦弹起泡与热浪降温机制。 |
| Super Move (`100%` Fizz) | Brass-bell shockwave: **“RING ’EM UP!!”** / pop-up stamps **SERVED!** & **COOKED!** | 金色敲钟冲击波：**「好，让他们上市！」** / 印章 **已上市!** 与 **上市!** |
| Signature Crewmate | **The Finest Pigeon** — initial wingmate, deadpan radio commentator, and top-tier grand-tour buddy. | **最优质的鸽子** — 初始一号伙伴、复古无线电吐槽担当与最优质的星际冒险家。 |

---

### 2. Compliance & Creature Roster

1. **Copyright-safe single golden arch:** All UI badges, collectible signs, scenery landmarks, enemy freighters, and boss fortresses strictly avoid any trademarked double-arch “M” logo. They use a single parabolic golden arch (`#FFC928`) on a crimson base (`#E8353E`) with a cream sign plate (`#F4ECD8`) and bold indigo ink outline (`#130D24`).
2. **Real-prototype, non-humanoid creatures:** Every character retains the recognizable silhouette of a real species (no human arms, hands, shoulders, or torsos), wearing only lightweight arcade accessories such as amber goggles, retro headsets, or space helmets.
3. **Roster & campaign recruitment pacing:**
   - **Campaign:** Starts with **Great Sea Slug** + **The Finest Pigeon**. **Moon Jellyfish** drops from the Stage 1 mid-boss crate (`23.0 s`), **Pufferfish** from the Stage 2 mid-boss crate (`21.0 s`), and **Mantis Shrimp** from a late Stage 2 hauler (`34.8 s`) with a backup guarantee crate at the start of Stage 3 (`0.9 s`).
   - **Endless GT:** Launches with the full 4-partner crew already deployed and `Shot Lv. 2`.

| Role | Creature | Real-Prototype Visual Traits | Weapon & Combat Role |
| --- | --- | --- | --- |
| Captain | **Great Sea Slug** | *Chromodoris*-style nudibranch: cobalt-blue streamlined body, coral-pink ruffled skirt, yellow spots, dual rhinophores, tail gills, amber goggles. | **Cryo-Brine Ion Stream** (`Lv. 1–5`, escalating multi-shot & ice piercing) |
| Crew #1 (Start) | **The Finest Pigeon** | Plump gray-white rock pigeon with iridescent teal neck feathers, 80s headset, and tiny striped scarf. | **Aero Feather Needles** (reliable forward DPS + radio comms) |
| Crew #2 (Stage 1 Mid-Boss) | **Moon Jellyfish** | Translucent *Aurelia aurita* bell in lavender-cyan with clover gonads and trailing tentacles. | **Homing Bio-Arcs** (gentle auto-tracking to clear flank enemies) |
| Crew #3 (Stage 2 Mid-Boss) | **Pufferfish** | Round cream-amber porcupinefish (*Diodon*) that subtly puffs up when firing. | **Frost-Spine Scatter** (wide chilled fan burst) |
| Crew #4 (Late Stage 2 / S3 Backup) | **Mantis Shrimp** | Peacock mantis shrimp (*Odontodactylus scyllarus*) with emerald/coral carapace, stalked eyes, and folded raptorial clubs. | **Cavitation Hammer** (heavy armor/cheese-shield breaker, **BONK!**) |
| Antagonists | **Evil Land Slugs** | Plump olive-green land slugs with eyestalks and no arms, piloting saucers or wearing red/gold capes and dome helmets. | Haul single golden arches across the three-sector defense line |

---

### 3. Visual Direction & Art Pipeline

The game blends a **1982–1999 retro-comic candy-cabinet shell** with a **crisp 16-bit pixel-art Canvas 2D playfield**:

- **Cabinet & Illustrations:** Three-column desktop arcade layout (collapsing cleanly on narrow screens) accented with **12 comic illustrations** managed by `public/assets/art/manifest.json` (`12 / 12` ready, `2,622,152` bytes / ~2.5 MB):
  - `title-keyart.jpg` (`810×1080`, 3:4 key art poster)
  - 6 square character/boss portraits (`512×512`, 1:1): `portrait-umiusi`, `portrait-pigeon`, `portrait-jellyfish`, `portrait-pufferfish`, `portrait-mantis`, `portrait-slug-boss`
  - `cutin-ipo.jpg` (`1024×576`, 16:9 super-move cut-in banner)
  - 3 stage travel postcards (`1024×576`, 16:9): `card-stage1`, `card-stage2`, `card-stage3`
  - `ending-victory.jpg` (`1024×576`, 16:9 sunset beach victory illustration)
  - `src/game/render/comicFallbackArt.ts` provides matching inline SVG comic fallbacks if any image fails to load offline.
- **16-Bit Pixel-Art Playfield:** `src/game/render/pixelSprites.ts` and `src/game/render/sprites.ts` render crisp pixel sprites, parallax backgrounds, bullet patterns, explosions, and pop-ups, with an optional **CRT scanline** overlay toggle.

#### Core Color Palette
- **Deep Space & Ink Outlines:** `#120E24`, `#1E173A`, `#130D24`
- **Cream Paper & Cabinet Shell:** `#F4ECD8`, `#232030`, `#32E6B7` (oscilloscope mint)
- **Cola Ice & Crew:** `#D96B27` / `#F5A642` (caramel cola), `#63F2FF` (ice cyan), `#3388FF` / `#FF66A6` (sea slug), `#C4A1FF` (jellyfish), `#FFE8A3` / `#F59E3B` (pufferfish), `#2ED8A3` / `#FF6E54` (mantis shrimp)
- **Land Slugs & Single Arch:** `#82A63C` (olive slug), `#FFC928` (arch yellow), `#E8353E` (diner crimson)
- **Proxima Flare:** `#FF4D3D` → `#C4246A`

---

### 4. Core Gameplay & Tuning Parameters

Values below match `src/game/constants.ts`:

| Parameter | Value | Notes |
| --- | --- | --- |
| Logical Playfield | `540 × 760 px` | DPR-aware Canvas 2D |
| Simulation Step | `60 Hz` fixed (`FIXED_DT = 1/60 s`) | `MAX_FRAME_DT = 0.05 s` clamp |
| Move / Focus Speed | `345 px/s` / `178 px/s` | `Shift` toggles slow focus + core hitbox marker |
| Core Hitbox / Graze Radius | `10 px` / `40 px` | Grazing grants `+3.2%` Fizz |
| Fizz Tank / Dash | Max `100%`, Dash cost `30%` | `0.28 s` dash (`700 px/s`), `0.6 s` foam wake (`28 px` radius) clears bullets |
| Soda Pickup | `+20%` Fizz | Accelerates super charge |
| Super Move (`X` / `K`) | `100%` Fizz | `1.15 s` comic cut-in + `1.85 s` active screen clear & fry conversion |
| Cola Ice Integrity | `3` start / `4` max | Hit grants `1.35 s` i-frames + `95 px` bullet-clearing ice shatter |
| Score Extends | `80,000` / `220,000` pts | Awards `+1` Cola Ice (up to max) |
| Auto-Collect / Magnet | Top `28%` screen / `96 px` base | Pulls fries, soda, ice, crates, and arches |
| Continues / `1CC` | `3` free credits (`9 s` countdown) | `0`-continue campaign clear earns the `1CC` badge |
| Weapon Levels | `Lv. 1–5` | Upgraded via power pickups |
| Classic Arcade Pack | Attract demo `8.0 s` idle | Boss `WARNING!!` (`2.2 s`), Fry Medal chain (`100 → 200 → 500 → 1000 → 2000 → 5000`), `100% WIPE!`, Point-Blank (`CLOSE!`, `170 px`), shootable secret scenery props (`SECRET!`), Stage Clear Tally (`4.4 s`), 3-letter arcade Name Entry wheel |

- **Dual Control Modes:**
  - **Keyboard (default auto-fire):** `WASD`/Arrows move, `Shift` focus, `Q`/`E` switch `WIDE`/`FOCUS`, `Space`/`C`/Right-click Fizz Dash, `X`/`K` Super Move, `P`/`Esc` pause.
  - **Mouse:** Smooth pointer follow, hold left-click to fire, right-click Fizz Dash, double-click left Super Move.

---

### 5. Campaign Stages & Endless GT

Values below match `src/game/systems/stages.ts`:

| Sector | Distance / Duration | Atmosphere & Hazards | Boss & Mechanics |
| --- | --- | --- | --- |
| **STAGE 01** — Earth Departure | `0.00 → 1.20 LY` (`47 s` + boss) | Blue Earth limb, orbital highway signs, floating single arches, Stage 1 mid-boss (`23.0 s`, Moon Jellyfish crate) | **Hauler Cap · Tugboat** (`4,200` HP, 2 phases) |
| **STAGE 02** — Fryer Nebula | `1.20 → 3.00 LY` (`46 s` + boss) | Halftone magenta nebula, tumbling fries, cheese-shield guards, mid-boss (`21.0 s`, Pufferfish crate), late hauler (`34.8 s`, Mantis Shrimp crate) | **Colossal Burger · Flagship** (`8,200` HP, 2 phases + 2 destructible sesame turrets, `1,800` HP each) |
| **STAGE 03** — Proxima Centauri | `3.00 → 4.24 LY` (`46 s` + boss) | Red-dwarf flare backdrop, **Heatwave** ice-melting mechanic, backup Mantis crate (`0.9 s`), mid-boss (`21.5 s`) | **Emperor Land Slug · PROXIMA** (`18,000` HP, 3 phases + 2 fortress towers, `3,200` HP each) |
| **ENDLESS GT** | Infinite 3-sector loop | Escalating enemy/boss HP scaling, full starting crew & `Shot Lv. 2` | Loops all 3 bosses with rising intensity |

---

### 6. Technical Architecture, Audio & Deployment

#### Source Layout
```text
src/
  main.ts                  # Application entrypoint
  styles/main.css          # Retro-comic cabinet & CRT styling
  ui/arcadeApp.ts          # 3-column cabinet shell, overlays, oscilloscope, name wheel
  i18n/                    # Complete EN / ZH dictionaries and switcher
  game/
    constants.ts           # Playfield, physics, palette, and arcade tuning constants
    types.ts               # Shared entity, wave, HUD, and snapshot types
    engine.ts              # Fixed-timestep 60 Hz simulation loop
    storage.ts             # localStorage persistence with in-memory fallback
    audio/synth.ts         # Real-time Web Audio synthesizer (6 BGM, 20 SFX)
    systems/stages.ts      # Wave definitions, crew crate pacing, boss builders
    render/
      artRegistry.ts       # Manifest loader + SVG fallback resolver
      comicFallbackArt.ts  # Offline retro-comic SVG fallbacks
      pixelSprites.ts      # 16-bit pixel-art sprite generators
      sprites.ts           # Canvas 2D playfield & VFX renderer
public/assets/art/         # manifest.json + 12 retro-comic JPG illustrations
.github/workflows/
  deploy.yml               # Automated GitHub Pages build & deploy workflow
```

#### Audio Engine (`src/game/audio/synth.ts`)
- Zero external audio assets; all music and SFX are synthesized via the browser Web Audio API with soft dynamics compression.
- **Audio Engine (`src/game/audio/synth.ts`):** 7 synthesized BGM tracks (`title`, `stage1`, `stage2`, `stage3`, `boss`, `caravan`, `victory`), 20 SFX, plus an `AnalyserNode` feeding the live Sound Test / right-bay oscilloscope.
- **v1.1–v1.2 Additions:** `src/game/input/gamepad.ts` (Gamepad API + rumble), `src/game/render/receiptCard.ts` (thermal receipt PNG export), `src/game/systems/dip.ts` (`NOVICE`/`ARCADE`/`MANIAC` difficulty, `AUTO-DASH`, `ALWAYS HITBOX`, `DYNAMIC RANK`, `CLEAN`/`CRT`/`GAMEBOY`/`HALFTONE` filters), `src/game/systems/modes.ts` (Boss Rush 6-encounter gauntlet, 120s Caravan script, Practice launcher), plus PWA manifest/icons/Service Worker (`public/manifest.webmanifest`, `public/icons/`, `public/sw.js`).
- **20 SFX effects:** `shoot`, `hit`, `explode`, `graze`, `pickup`, `arch`, `powerup`, `dash`, `ipo`, `bonk`, `hurt`, `clear`, `ui`, `coin`, `warning`, `medal`, `extend`, `tally`, `stamp`, `wipe`.

#### Persistence (`src/game/storage.ts`)
- Uses `localStorage` with an automatic in-memory fallback for restricted/private browsing contexts:
  - `umiusi_gt_settings_v1` — language (`zh` / `en`), control mode, CRT toggle, mute, volume.
  - `umiusi_gt_leaderboard_campaign_v1` / `umiusi_gt_leaderboard_endless_v1` — top-8 sorted records seeded with 5 retro default initials (`UMI`, `PG1`, `JLY`, `PUF`, `MTS`).

#### Static Deployment
- `vite.config.ts` sets `base: './'`, and all illustration paths resolve via `import.meta.env.BASE_URL`.
- `.github/workflows/deploy.yml` runs `npm ci && npm run build` and publishes `dist/` using `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3`, and `actions/deploy-pages@v4`.
- Live deployment: <https://terranmmg.github.io/UmiusiGT/>.

---

<p>
  <a href="#english">English</a> &nbsp;·&nbsp; <strong>简体中文</strong>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="../README.md#中文">首页说明</a> &nbsp;·&nbsp;
  <a href="README.md#中文">文档索引</a> &nbsp;·&nbsp;
  <a href="../NOTICE.md#中文">第三方声明</a>
</p>

## 中文

> - **英文全称**：*UMIUSI GT: The Proxima Grand Tour*
> - **主标 Logo**：`UMIUSI GT`
> - **游戏类型**：网页端 1982–1999 复古未来主义平面漫画机台 × 16-bit 像素战区 · 纵版街机弹幕射击（Shmup）
> - **目标部署**：GitHub Pages 静态托管（`https://terranmmg.github.io/UmiusiGT/`，零后端、`base: './'`）
> - **文档状态**：v1.2.0 公开发布定稿

---

### 1. 项目定位、故事与双语本地化

#### 为什么叫「UMIUSI GT」
- **Umiusi**（源自日语 *umiushi*，海蛞蝓）直指主角「伟大海蛞蝓」。
- **GT = *Gran Turismo***（星际大冒险 / *Grand Tour*）：致敬 1982–1999 年代流行文化中的壮游浪漫感——坐着一块冰镇可乐冰驶向 **4.24 光年外**的比邻星。
- **GT 主题贯穿全机台**：左栏驾驶舱配备复古数字**光年里程表**（`0.00 LY → 4.24 LY`），关间穿插 80s **星际旅行明信片过场**，通关盖上归航印章。

#### 叙事与双语大招梗映射

| 要素 | 中文表现 | English 表现 |
| --- | --- | --- |
| 核心主线 | 邪恶的陆蛞蝓把地球上的**同配色单金拱门招牌**全都拖去比邻星拼成太空堡垒。 | Evil Land Slugs hauled every **single golden arch** sign off Earth to Proxima Centauri to build an orbital fortress. |
| 自机设定 | 伟大海蛞蝓带领四位真实原型海洋伙伴坐着巨型焦糖可乐冰出发，具备擦弹起泡与热浪降温机制。 | The Great Sea Slug and four marine crewmates ride a translucent caramel block of Cola Ice with grazing, fizz, and ice-melt mechanics. |
| 终极大招（`100%` 气压） | 金色敲钟冲击波：**「好，让他们上市！」** / 印章 **已上市!** 与 **上市!** | Brass-bell shockwave: **“RING ’EM UP!!”** / pop-up stamps **SERVED!** & **COOKED!** |
| 彩蛋伙伴 | **最优质的鸽子** — 初始一号伙伴、复古无线电吐槽担当与最优质的星际冒险家。 | **The Finest Pigeon** — initial wingmate, deadpan radio commentator, and top-tier grand-tour buddy. |

---

### 2. 版权合规与角色原型阵容

1. **版权规避 · 单金拱门造型**：游戏中所有 UI 图标、掉落招牌、背景路标、敌人拖船及首领要塞均严禁出现近似现实商标的双拱门 “M” 标识，统一使用明黄单抛物线拱门（`#FFC928`）+ 猩红底座（`#E8353E`）+ 奶油白灯牌（`#F4ECD8`）+ 粗靛墨轮廓（`#130D24`）。
2. **贴近现实原型 · 非拟人化生物**：全部生物严格保留现实物种核心轮廓（无人类手臂、手掌、肩膀或躯干），仅佩戴琥珀护目镜、复古耳麦或太空头盔等轻量街机配件。
3. **阵容与战役集结节奏**：
   - **战役模式**：开局由**伟大海蛞蝓**与**最优质的鸽子**搭档。**海月水母**由第 1 关中场强敌（`23.0 s`）掉落补给箱招募；**小河豚**由第 2 关中场强敌（`21.0 s`）掉落招募；**皮皮虾炮手**在第 2 关后段搬家拖船（`34.8 s`）掉落招募，并在第 3 关开场（`0.9 s`）提供兜底补给箱确保满编。
   - **无限 GT 模式**：开局直接全员满编并持有 `Lv. 2` 主炮。

| 定位 | 生物名称 | 现实原型视觉特征 | 武器与战斗职能 |
| --- | --- | --- | --- |
| 船长 | **伟大海蛞蝓** | 彩纹海牛/海蛞蝓（*Chromodoris*）：钴蓝流线身躯、珊瑚粉波浪裙边、柠檬黄斑点、双触角与尾部羽状鳃、琥珀护目镜。 | **超冷盐雾离子流**（`Lv. 1–5`，逐级增加弹道与冰晶穿刺） |
| 伙伴 #1（初始） | **最优质的鸽子** | 圆润灰白岩鸽：虹彩青绿颈羽、80s 复古耳麦与条纹小围巾。 | **高速穿甲羽针**（稳定前向补刀 + 无线电播报） |
| 伙伴 #2（第 1 关中场） | **海月水母** | 半透明海月水母（*Aurelia aurita*）：淡紫青色荧光伞盖、四叶草腺体与轻盈触手。 | **追踪荧光电弧**（温和自动索敌，清理边角杂兵） |
| 伙伴 #3（第 2 关中场） | **小河豚** | 奶油琥珀色圆滚刺鲀（*Diodon*），开火瞬间微微鼓胀。 | **广域冰刺散弹**（宽幅冰霜扇形爆发） |
| 伙伴 #4（第 2 关后段 / 第 3 关兜底） | **皮皮虾炮手** | 雀尾螳螂虾（*Odontodactylus scyllarus*）：翡翠绿与珊瑚橙分节虾甲、高竖复眼与收拢掠足锤。 | **破甲空化气泡炮**（专破芝士护盾，**咚!**） |
| 反派 | **邪恶陆蛞蝓** | 胖嘟嘟橄榄绿陆生蛞蝓：长柄眼触角、无手臂，乘坐飞碟或披红金斗篷戴圆顶太空头盔。 | 拖走单金拱门招牌，构筑三关星际防线 |

---

### 3. 视觉方向与美术管线

项目采用 **1982–1999 复古漫画糖果街机壳体** 与 **锐利 16-bit 像素风 Canvas 2D 战区** 相结合的设计：

- **机台框架与漫画插画**：桌面端三栏街机布局（窄屏自适应折叠），搭配由 `public/assets/art/manifest.json` 管控的 **12 张复古漫画插画**（`12 / 12` 全部就绪，总计 `2,622,152` 字节 / 约 2.5 MB）：
  - `title-keyart.jpg`（`810×1080`，3:4 主视觉海报）
  - 6 张方形角色/首领立绘（`512×512`，1:1）：`portrait-umiusi`、`portrait-pigeon`、`portrait-jellyfish`、`portrait-pufferfish`、`portrait-mantis`、`portrait-slug-boss`
  - `cutin-ipo.jpg`（`1024×576`，16:9 终极大招切入横幅）
  - 3 张关间旅行明信片（`1024×576`，16:9）：`card-stage1`、`card-stage2`、`card-stage3`
  - `ending-victory.jpg`（`1024×576`，16:9 夕阳海滩凯旋插画）
  - `src/game/render/comicFallbackArt.ts` 内置同色板 SVG 漫画兜底，确保异常或离线加载失败时仍能正常显示。
- **16-bit 像素风战区**：`src/game/render/pixelSprites.ts` 与 `src/game/render/sprites.ts` 负责渲染像素精灵、视差星域、弹幕、爆炸特效与漂浮印章，并支持 **CRT 扫描线** 开关。

#### 核心色板
- **深空墨底 & 轮廓线**：`#120E24`、`#1E173A`、`#130D24`
- **奶油纸面 & 机台壳**：`#F4ECD8`、`#232030`、`#32E6B7`（示波器荧光青）
- **可乐冰与伙伴**：`#D96B27` / `#F5A642`（焦糖可乐）、`#63F2FF`（冰霜青）、`#3388FF` / `#FF66A6`（海蛞蝓）、`#C4A1FF`（水母）、`#FFE8A3` / `#F59E3B`（小河豚）、`#2ED8A3` / `#FF6E54`（皮皮虾）
- **陆蛞蝓与单金拱门**：`#82A63C`（橄榄绿）、`#FFC928`（单拱门黄）、`#E8353E`（猩红）
- **比邻星耀斑**：`#FF4D3D` → `#C4246A`

---

### 4. 核心玩法与数值参数

以下数值均与 `src/game/constants.ts` 严格一致：

| 参数 | 数值 | 说明 |
| --- | --- | --- |
| 逻辑战区 | `540 × 760 px` | 支持 DPR 自适应的 Canvas 2D |
| 仿真步长 | `60 Hz` 固定（`FIXED_DT = 1/60 s`） | `MAX_FRAME_DT = 0.05 s` 限幅 |
| 巡航 / 聚焦速度 | `345 px/s` / `178 px/s` | 按住 `Shift` 减速并显示核心判定点 |
| 核心判定 / 擦弹半径 | `10 px` / `40 px` | 每次擦弹 `+3.2%` 碳酸气压 |
| 碳酸气压 / 冲刺 | 上限 `100%`，单次消耗 `30%` | `0.28 s` 冲刺（`700 px/s`），留下 `0.6 s` 消弹泡带（半径 `28 px`） |
| 汽水补给 | `+20%` 气压 | 加快大招充能 |
| 终极大招（`X` / `K`） | `100%` 气压 | `1.15 s` 漫画切入 + `1.85 s` 全屏冲击波清弹转薯条 |
| 可乐冰耐久 | 初始 `3` 格 / 上限 `4` 格 | 受击触发 `1.35 s` 无敌帧 + 半径 `95 px` 碎冰消弹 |
| 奖命分数线（Extend） | `80,000` / `220,000` 分 | 达成后奖励 `+1` 可乐冰（不超过上限） |
| 自动回收 / 磁吸 | 顶部 `28%` 区域 / 基础半径 `96 px` | 吸附薯条、汽水、冰块、伙伴箱与金拱门 |
| 续币 / `1CC` | `3` 次免费续币（`9 s` 倒计时） | `0` 续币通关战役授予 `1CC` 一币通关徽章 |
| 主炮等级 | `Lv. 1–5` | 拾取火力道具升级 |
| 经典街机机制 | 待机演示 `8.0 s` 触发 | 首领 `WARNING!!` 警报（`2.2 s`）、薯条连吃倍率链（`100 → 200 → 500 → 1000 → 2000 → 5000`）、`100% WIPE!` 编队全灭奖、贴脸暴击（`170 px`）、可射击隐藏彩蛋、过关结算清单（`4.4 s`）、3 字母街机留名转盘 |

- **双模式操控**：
  - **键盘流（默认自动连射）**：`WASD`/方向键移动，`Shift` 聚焦减速，`Q`/`E` 切换 `WIDE`/`FOCUS` 阵型，`Space`/`C`/右键碳酸冲刺，`X`/`K` 终极大招，`P`/`Esc` 暂停。
  - **鼠标流**：指针平滑引导移动，按住左键开火，右键碳酸冲刺，双击左键发动终极大招。

---

### 5. 三关战役流程与无限 GT

以下参数均与 `src/game/systems/stages.ts` 一致：

| 航段 | 光年里程 / 时长 | 视差场景与机制 | 首领与阶段 |
| --- | --- | --- | --- |
| **STAGE 01** — 地球轨道启程 | `0.00 → 1.20 LY`（`47 s` + 首领战） | 蔚蓝地球弧线、太空高速路标、漂浮单金拱门；中场强敌（`23.0 s`）掉落海月水母补给箱 | **搬家队长 · 拖船号**（`4,200` HP，2 阶段） |
| **STAGE 02** — 炸锅星云高速 | `1.20 → 3.00 LY`（`46 s` + 首领战） | 网点紫红星云、翻滚薯条与芝士盾卫；中场强敌（`21.0 s`）掉落小河豚补给箱；后段拖船（`34.8 s`）掉落皮皮虾补给箱 | **特大堡垒号 · 陆蛞蝓旗舰**（`8,200` HP，2 阶段 + 左右芝麻炮塔各 `1,800` HP） |
| **STAGE 03** — 比邻星耀斑终战 | `3.00 → 4.24 LY`（`46 s` + 首领战） | 红矮星耀斑背景、**热浪升温**机制；开场（`0.9 s`）皮皮虾兜底补给箱；中场强敌（`21.5 s`） | **邪恶陆蛞蝓大帝 · PROXIMA**（`18,000` HP，3 阶段 + 左右堡垒塔各 `3,200` HP） |
| **ENDLESS GT** | 无限三域循环 | 敌机与首领血量随循环递增，开局全员满编且 `Shot Lv. 2` | 三位首领循环登场，挑战最高分 |

---

### 6. 技术架构、音频与部署

#### 源码目录结构
```text
src/
  main.ts                  # 应用入口
  styles/main.css          # 复古漫画机台与 CRT 扫描线样式
  ui/arcadeApp.ts          # 三栏街机壳体、弹窗、示波器、留名转盘
  i18n/                    # 完整中英双语词典与切换逻辑
  game/
    constants.ts           # 战区、物理、色板与街机数值常量
    types.ts               # 实体、波次、HUD 与快照类型定义
    engine.ts              # 60 Hz 固定步长主循环
    storage.ts             # localStorage 持久化（含内存兜底）
    audio/synth.ts         # Web Audio 实时合成器（6 首 BGM + 20 种音效）
    systems/stages.ts      # 关卡波次、伙伴箱投放与首领构建
    render/
      artRegistry.ts       # 清单加载器与 SVG 兜底解析
      comicFallbackArt.ts  # 离线复古漫画 SVG 兜底插画
      pixelSprites.ts      # 16-bit 像素风精灵绘制
      sprites.ts           # Canvas 2D 战区与特效渲染器
public/assets/art/         # manifest.json + 12 张复古漫画 JPG 插画
.github/workflows/
  deploy.yml               # GitHub Pages 自动构建部署工作流
```

#### 音频引擎（`src/game/audio/synth.ts`）
- 零外部音频文件，基于浏览器原生 Web Audio API 实时合成并经过软压缩限幅防爆音。
- **音频引擎（`src/game/audio/synth.ts`）：** 7 首实时合成 BGM（`title`、`stage1`、`stage2`、`stage3`、`boss`、`caravan`、`victory`）与 20 种音效，并通过 `AnalyserNode` 驱动 Sound Test 音乐盒与右栏实时音频示波器。
- **v1.1–v1.2 扩展模块：** `src/game/input/gamepad.ts`（手柄与震动）、`src/game/render/receiptCard.ts`（战绩小票 PNG 导出）、`src/game/systems/dip.ts`（难度/自动冲刺/常显判定/动态 Rank/四档画面滤镜）、`src/game/systems/modes.ts`（Boss Rush 六连战、2 分钟 Caravan 波次脚本与专项练习配置），以及适配 GitHub Pages 的 PWA 清单/图标/Service Worker。
- **20 种音效**：`shoot`、`hit`、`explode`、`graze`、`pickup`、`arch`、`powerup`、`dash`、`ipo`、`bonk`、`hurt`、`clear`、`ui`、`coin`、`warning`、`medal`、`extend`、`tally`、`stamp`、`wipe`。

#### 本地存储（`src/game/storage.ts`）
- 使用 `localStorage` 并提供内存兜底，确保无痕模式或受限环境下仍不报错：
  - `umiusi_gt_settings_v1` — 语言（`zh` / `en`）、操控模式、CRT 开关、静音与音量。
  - `umiusi_gt_leaderboard_campaign_v1` / `umiusi_gt_leaderboard_endless_v1` — 降序前 8 名排行榜，首次运行自动写入 5 条复古默认记录（`UMI`、`PG1`、`JLY`、`PUF`、`MTS`）。

#### 静态部署
- `vite.config.ts` 固定 `base: './'`，所有插画资源均通过 `import.meta.env.BASE_URL` 相对路径加载。
- `.github/workflows/deploy.yml` 自动执行 `npm ci && npm run build`，并使用 `actions/configure-pages@v5`、`actions/upload-pages-artifact@v3`、`actions/deploy-pages@v4` 发布 `dist/`。
- 在线试玩地址：<https://terranmmg.github.io/UmiusiGT/>。
