# Third-Party Notices & Asset Declarations / 第三方声明与素材说明

<p>
  <strong>English</strong> &nbsp;·&nbsp; <a href="#中文">简体中文</a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="README.md#english">README</a> &nbsp;·&nbsp;
  <a href="docs/README.md#english">Docs</a> &nbsp;·&nbsp;
  <a href="LICENSE">License</a>
</p>

## English

### Independence Disclaimer

**UMIUSI GT** is an independent, original retro-arcade game project. It is not affiliated with, endorsed by, or sponsored by any restaurant brand, trademark holder, or third-party game franchise.

- In-game arch signage uses an original, copyright-safe **single golden arch** motif (`#FFC928` arch on an `#E8353E` crimson base) rather than any trademarked double-arch logo.
- All characters are bright, non-humanoid creatures closely based on real-world marine and coastal species (nudibranch sea slug, rock pigeon, moon jellyfish, pufferfish, peacock mantis shrimp, black-crowned night heron `Nycticorax nycticorax`, blue-ringed octopus `Hapalochlaena`, and land slugs).

### Project License

Original source code (`src/`, `index.html`, configuration files, and documentation) is licensed under the **MIT License** — see [LICENSE](LICENSE).

### Dependencies

| Component | Version | License | Scope | Notes |
| --- | --- | --- | --- | --- |
| Runtime dependencies | — | — | Runtime | **None.** Pure TypeScript compiled to vanilla JS using native HTML5 Canvas 2D and Web Audio API; zero runtime network requests, external fonts, or CDN dependencies. |
| `vite` | `^6.0.7` | MIT | Build / Dev | Local development server and static bundler (not shipped as a runtime library). |
| `typescript` | `^5.7.2` | Apache-2.0 | Build / Dev | Static type-checking and compilation tooling. |

### Artwork & Audio Assets

- **Comic illustrations (`public/assets/art/*.jpg`):** 19 curated, AI-assisted retro-comic illustrations tracked in `public/assets/art/manifest.json` (total `3,278,083` bytes / ~3.1 MB). All assets were reviewed to follow the project's single golden arch and non-humanoid real-prototype creature guidelines.
- **Procedural pixel art & SVG fallbacks (`src/game/render/pixelSprites.ts`, `src/game/render/fieldGuideSprites.ts`, `src/game/render/sprites.ts`, `src/game/render/comicFallbackArt.ts`):** Original procedural 16-bit pixel-art sprites, field-guide composite sprite previews, Canvas 2D rendering code, and inline retro-comic SVG fallback artwork licensed under the project MIT License.
- **Audio (`src/game/audio/synth.ts`):** Original real-time Web Audio API synthesizer generating all 11 background music tracks and 25 sound effects at runtime. Zero external audio files are bundled.

---

<p>
  <a href="#english">English</a> &nbsp;·&nbsp; <strong>简体中文</strong>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="README.md#中文">首页说明</a> &nbsp;·&nbsp;
  <a href="docs/README.md#中文">文档索引</a> &nbsp;·&nbsp;
  <a href="LICENSE">许可协议</a>
</p>

## 中文

### 独立声明

**UMIUSI GT** 是一个独立原创的复古街机游戏项目，与任何餐饮品牌、商标持有人或第三方游戏 IP 均无隶属、授权或赞助关系。

- 游戏内所有拱门招牌统一采用规避商标风险的**单金拱门**造型（`#FFC928` 明黄单拱 + `#E8353E` 猩红底座），不使用任何受商标保护的双拱门标识。
- 全部角色均严格保留现实海洋及常见生物原型轮廓，采用非拟人化、明快可爱的风格（海蛞蝓、岩鸽、海月水母、小河豚、雀尾螳螂虾、夜鹭 `Nycticorax nycticorax`、蓝环章鱼 `Hapalochlaena` 与陆蛞蝓）。

### 项目许可

本项目原创源代码（`src/`、`index.html`、配置文件及文档）基于 **MIT License** 开源，详见 [LICENSE](LICENSE)。

### 依赖项

| 组件 | 版本 | 许可协议 | 用途 | 说明 |
| --- | --- | --- | --- | --- |
| 运行时依赖 | — | — | 运行时 | **无。** 纯 TypeScript 编译为原生 JS，基于浏览器原生 HTML5 Canvas 2D 与 Web Audio API；零运行时网络请求、零外部字体或 CDN 依赖。 |
| `vite` | `^6.0.7` | MIT | 构建 / 开发 | 本地开发服务器与静态资源打包工具（仅用于构建期）。 |
| `typescript` | `^5.7.2` | Apache-2.0 | 构建 / 开发 | 静态类型检查与编译工具。 |

### 美术与音频资产

- **复古漫画插画（`public/assets/art/*.jpg`）：** 共 19 张经筛选与复核的 AI 辅助生成复古漫画插画，由 `public/assets/art/manifest.json` 统一管控（总计 `3,278,083` 字节 / 约 3.1 MB），全部遵循单金拱门与非拟人真实生物原型规范。
- **程序化像素精灵与 SVG 兜底（`src/game/render/pixelSprites.ts`、`src/game/render/fieldGuideSprites.ts`、`src/game/render/sprites.ts`、`src/game/render/comicFallbackArt.ts`）：** 原创程序化 16-bit 像素精灵、生物志复合像素预览、Canvas 2D 渲染器与内联复古漫画 SVG 兜底插画，按项目 MIT 协议授权。
- **音频（`src/game/audio/synth.ts`）：** 原创实时 Web Audio API 合成器，运行时生成全部 11 首背景音乐与 25 种音效，不含任何外部音频文件。
