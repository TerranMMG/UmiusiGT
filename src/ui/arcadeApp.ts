import { MEDAL_VALUES, PLAYER_MAX_ICE } from '../game/constants.ts';
import { UmiusiEngine } from '../game/engine.ts';
import { ArtRegistry, type ArtId } from '../game/render/artRegistry.ts';
import {
  FIELD_GUIDE_BOSS_ORDER,
  FIELD_GUIDE_ENEMY_ORDER,
  FIELD_GUIDE_PICKUP_ORDER,
  getFieldGuideSpriteUrl,
  isBossPortraitId,
  type FieldGuideCategory,
} from '../game/render/fieldGuideSprites.ts';
import {
  createReceiptPreviewUrl,
  downloadReceiptPng,
  type ReceiptData,
} from '../game/render/receiptCard.ts';
import { findBindingConflicts } from '../game/input/inputManager.ts';
import {
  ARCADE_KEY_BINDINGS,
  DEFAULT_KEY_BINDINGS,
  DEFAULT_P2_KEY_BINDINGS,
  IJKL_P2_KEY_BINDINGS,
  KEY_ACTION_ORDER,
  type KeyAction,
  type KeyBindings,
  formatKeyCode,
  loadLeaderboard,
  qualifiesForBoard,
  rebindKeyAction,
  saveScore,
  type StorageGameMode,
} from '../game/storage.ts';
import type { BgmTrack } from '../game/audio/synth.ts';
import { CHASSIS_LIST, type ChassisId } from '../game/systems/chassis.ts';
import { getDailyConfig } from '../game/systems/daily.ts';
import {
  DIFFICULTY_LIST,
  START_ICE_OPTIONS,
  VISUAL_FILTER_LIST,
} from '../game/systems/dip.ts';
import {
  ALL_CREW_V2,
  CREW_PRESETS,
  DEFAULT_CREW_LOADOUT,
  buildActiveCrewOrder,
  detectCrewPreset,
  type CrewPresetId,
} from '../game/systems/crew.ts';
import {
  ALL_CREW,
  DEFAULT_PRACTICE_CONFIG,
  type PracticeConfig,
} from '../game/systems/modes.ts';
import { loadBestReplayCode } from '../game/systems/replay.ts';
import { LOOP2_POLICY_LIST, type Loop2Policy } from '../game/systems/returnLoop.ts';
import {
  CABINET_THEMES,
  TROPHY_ORDER,
  isThemeUnlocked,
  loadUnlockedTrophies,
} from '../game/systems/trophies.ts';
import type { CrewId, HudSnapshot, SpeakerId } from '../game/types.ts';
import { getDict } from '../i18n/index.ts';

const ALL_ART_IDS: readonly ArtId[] = [
  'title-keyart',
  'portrait-umiusi',
  'portrait-pigeon',
  'portrait-jellyfish',
  'portrait-pufferfish',
  'portrait-mantis',
  'portrait-heron',
  'portrait-octopus',
  'portrait-slug-boss',
  'portrait-p2-slug',
  'portrait-tlb-chairman',
  'cutin-ipo',
  'cutin-tag-ipo',
  'card-stage1',
  'card-stage2',
  'card-stage3',
  'card-stage4',
  'ending-victory',
  'ending-true-return',
];
const BIO_IDS: readonly (CrewId | 'umiusi' | 'p2-slug')[] = [
  'umiusi',
  'p2-slug',
  'pigeon',
  'jellyfish',
  'pufferfish',
  'mantis',
  'heron',
  'octopus',
];
const CREW_PRESET_ORDER: readonly CrewPresetId[] = ['classic', 'night_watch', 'score_attack'];
const WHEEL_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function resolveBoardMode(h: HudSnapshot): StorageGameMode {
  if (h.coopActive && h.mode !== 'practice') return 'coop';
  if (h.mode === 'boss_rush' && h.bossRushEx) return 'boss_rush_ex';
  if (h.mode === 'practice') return 'campaign';
  return h.mode;
}

function speakerToArtId(speaker: SpeakerId): ArtId {
  switch (speaker) {
    case 'umiusi':
      return 'portrait-umiusi';
    case 'pigeon':
      return 'portrait-pigeon';
    case 'jellyfish':
      return 'portrait-jellyfish';
    case 'pufferfish':
      return 'portrait-pufferfish';
    case 'mantis':
      return 'portrait-mantis';
    case 'heron':
      return 'portrait-heron';
    case 'octopus':
      return 'portrait-octopus';
    case 'slug-boss':
      return 'portrait-slug-boss';
    case 'tlb-chairman':
      return 'portrait-tlb-chairman';
    case 'p2-slug':
      return 'portrait-p2-slug';
  }
}

function speakerIconSvg(muted: boolean): string {
  if (muted) {
    return `<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#E8353E"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;
  }
  return `<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#32E6B7"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>`;
}

function lockIconSvg(): string {
  return `<svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2" fill="currentColor" fill-opacity="0.22"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
}

function singleArchIconSvg(size = 34): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <path d="M10 38 C10 10, 38 10, 38 38" fill="none" stroke="#130D24" stroke-width="11.5" stroke-linecap="round"/>
    <path d="M10 38 C10 10, 38 10, 38 38" fill="none" stroke="#D99414" stroke-width="7.5" stroke-linecap="round"/>
    <path d="M10 37 C10 11, 37 11, 37 35" fill="none" stroke="#FFC928" stroke-width="4.8" stroke-linecap="round"/>
    <path d="M15 20 C19 13, 27 12, 31 16" fill="none" stroke="#FFF8E8" stroke-width="2" stroke-linecap="round"/>
    <rect x="6" y="33" width="36" height="9" rx="3" fill="#E8353E" stroke="#130D24" stroke-width="2.5"/>
    <rect x="12" y="35.5" width="24" height="4" rx="1" fill="#F4ECD8"/>
  </svg>`;
}

export class ArcadeApp {
  private root: HTMLElement;
  private art = new ArtRegistry();
  private engine!: UmiusiEngine;
  private latestHud: HudSnapshot | null = null;
  private leaderboardOpen = false;
  private optionsOpen = false;
  private serviceOpen = false;
  private jukeboxOpen = false;
  private practiceOpen = false;
  private galleryOpen = false;
  private modesOpen = false;
  private receiptOpen = false;
  private pendingReceiptData: ReceiptData | null = null;
  private galleryTab: 'stamps' | 'postcards' | 'bio' | 'replays' = 'stamps';
  private bioCategory: FieldGuideCategory = 'crew';
  private previewArtId: ArtId | null = null;
  private galleryArtScrollTop = 0;
  private lastGallerySig = '';
  private lastModesSig = '';
  private squadDraft: CrewId[] = [];
  private squadHintMsg: string | null = null;
  private squadHintTimer = 0;
  private practiceOpenedFromModes = false;
  private oscMode: 'combo' | 'audio' = 'combo';
  private jukeboxSavedTrack: BgmTrack = 'title';
  private jukeboxMedalStep = 0;
  private practiceDraft: PracticeConfig = {
    ...DEFAULT_PRACTICE_CONFIG,
    crew: [...DEFAULT_PRACTICE_CONFIG.crew],
  };
  private bindingAction: KeyAction | null = null;
  private optionsKeyTab: 'p1' | 'p2' = 'p1';
  private keyConflictMsg: string | null = null;
  private keyConflictTimer = 0;
  private receiptToastTimer = 0;
  private lastBindLang = '';
  private lastJukeboxLang = '';
  private leaderboardTab: StorageGameMode = 'campaign';
  private scoreSavedForRun = false;
  private lastCutinKey = '';
  private lastPostcardStage = -1;
  private lastControlsLang = '';
  private lastCrewDeckSig = '';

  // Classic 3-slot A–Z arcade wheel state
  private wheelIndices: [number, number, number] = [20, 12, 8]; // U M I
  private activeWheel = 0;

  private oscCanvas!: HTMLCanvasElement;
  private oscCtx!: CanvasRenderingContext2D;
  private oscGradMint: CanvasGradient | null = null;
  private oscGradGold: CanvasGradient | null = null;
  private jukeboxCanvas!: HTMLCanvasElement;
  private jukeboxCtx!: CanvasRenderingContext2D;
  private waveformBuf: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128));
  private audioOscRafId = 0;
  private elCache = new Map<string, HTMLElement>();
  private iceCubes: HTMLElement[] = [];
  private p2IceCubes: HTMLElement[] = [];
  private crewCardEls = new Map<
    CrewId,
    {
      card: HTMLElement;
      imgEl: HTMLImageElement | null;
      nameEl: HTMLElement | null;
      weaponEl: HTMLElement | null;
      ownerEl: HTMLElement | null;
    }
  >();
  private lastMutedIcon: boolean | null = null;
  private lastCtrlBtnSig = '';
  private lastStageBarPct = '';
  private lastHeatBarPct = '';
  private lastFizzBarPct = '';
  private lastP2FizzBarPct = '';
  private lastOscSig = '';

  constructor(root: HTMLElement) {
    this.root = root;
    this.buildShell();
    this.bindControls();
    this.initRuntime();
  }

  private async initRuntime(): Promise<void> {
    await this.art.load();
    this.refreshStaticArt();
    const canvas = this.q<HTMLCanvasElement>('#game-canvas');
    this.engine = new UmiusiEngine(canvas, (snap) => {
      this.latestHud = snap;
      this.renderHud(snap);
    });
    this.engine.setMenuNavHandler((dir) => this.handleGamepadMenuNav(dir));
  }

  private ensureAudioOscLoop(): void {
    if (this.audioOscRafId !== 0) return;
    const tick = (): void => {
      if (this.oscMode !== 'audio' && !this.jukeboxOpen) {
        this.audioOscRafId = 0;
        return;
      }
      if (this.oscMode === 'audio') {
        this.drawLiveAudioWave(this.oscCtx, this.oscCanvas.width, this.oscCanvas.height);
      }
      if (this.jukeboxOpen) {
        this.drawLiveAudioWave(this.jukeboxCtx, this.jukeboxCanvas.width, this.jukeboxCanvas.height);
      }
      this.audioOscRafId = requestAnimationFrame(tick);
    };
    this.audioOscRafId = requestAnimationFrame(tick);
  }

  private drawLiveAudioWave(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#071411';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(50, 230, 183, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const active = this.engine ? this.engine.audio.getWaveformData(this.waveformBuf) : false;
    ctx.beginPath();
    if (active) {
      const len = this.waveformBuf.length;
      for (let i = 0; i < len; i++) {
        const x = (i / (len - 1)) * w;
        const norm = (this.waveformBuf[i] - 128) / 128;
        const y = h / 2 + norm * (h * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#32E6B7';
      ctx.lineWidth = 2.6;
    } else {
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.strokeStyle = 'rgba(50, 230, 183, 0.45)';
      ctx.lineWidth = 2;
    }
    ctx.stroke();
  }

  private isAnyModalOpen(): boolean {
    return (
      this.leaderboardOpen ||
      this.optionsOpen ||
      this.serviceOpen ||
      this.jukeboxOpen ||
      this.practiceOpen ||
      this.galleryOpen ||
      this.modesOpen ||
      this.receiptOpen
    );
  }

  private syncModalState(): void {
    this.engine.setLeaderboardOpen(this.leaderboardOpen);
    this.engine.setModalOpen(this.isAnyModalOpen());
  }

  private closeAllModals(): void {
    this.leaderboardOpen = false;
    this.optionsOpen = false;
    this.serviceOpen = false;
    if (this.jukeboxOpen) {
      this.jukeboxOpen = false;
      this.engine.audio.playBgm(this.jukeboxSavedTrack);
    }
    this.practiceOpen = false;
    this.practiceOpenedFromModes = false;
    this.galleryOpen = false;
    this.previewArtId = null;
    this.galleryArtScrollTop = 0;
    this.modesOpen = false;
    this.clearSquadHint();
    this.receiptOpen = false;
    this.bindingAction = null;
    this.keyConflictMsg = null;
    window.clearTimeout(this.keyConflictTimer);
    this.keyConflictTimer = 0;
    this.engine.setCapturingKey(false);
    this.syncModalState();
  }

  private showSquadHint(msg: string, ms = 2400): void {
    this.squadHintMsg = msg;
    window.clearTimeout(this.squadHintTimer);
    this.squadHintTimer = window.setTimeout(() => {
      this.squadHintMsg = null;
      this.squadHintTimer = 0;
      this.lastModesSig = '';
      if (this.modesOpen && this.latestHud) this.renderModesModal(this.latestHud);
    }, ms);
  }

  private clearSquadHint(): void {
    this.squadHintMsg = null;
    window.clearTimeout(this.squadHintTimer);
    this.squadHintTimer = 0;
  }

  private ensureCompleteSquadBeforeLaunch(): boolean {
    if (!this.modesOpen || this.squadDraft.length === 4) return true;
    const h = this.latestHud;
    if (!h) return true;
    this.engine.audio.playSfx('ui');
    this.showSquadHint(getDict(h.lang).v20.squadIncompleteHint, 2600);
    this.lastModesSig = '';
    this.renderModesModal(h);
    this.q('#ui-squad-hint').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return false;
  }

  private launchMode(
    mode: 'campaign' | 'endless' | 'boss_rush' | 'caravan' | 'daily',
    opts?: { bossRushEx?: boolean },
  ): void {
    if (!this.ensureCompleteSquadBeforeLaunch()) return;
    this.scoreSavedForRun = false;
    this.closeAllModals();
    if (
      this.latestHud?.preferredPlayers === 2 &&
      (mode === 'campaign' || mode === 'endless' || mode === 'boss_rush')
    ) {
      this.engine.startCoopGame(mode, undefined, opts);
    } else {
      this.engine.startGame(mode, undefined, opts);
    }
  }

  private handleGamepadMenuNav(dir: 'up' | 'down' | 'left' | 'right' | 'confirm'): void {
    const h = this.latestHud;
    if (!h || this.scoreSavedForRun || h.mode === 'practice') return;
    if (h.state !== 'victory' && h.state !== 'gameover') return;
    const clearTimeMs = h.mode === 'boss_rush' && h.state === 'victory' ? h.runElapsedMs : undefined;
    if (!qualifiesForBoard(resolveBoardMode(h), h.score, clearTimeMs)) return;
    if (dir === 'up') this.spinWheel(this.activeWheel, 1);
    else if (dir === 'down') this.spinWheel(this.activeWheel, -1);
    else if (dir === 'left') {
      this.activeWheel = (this.activeWheel + 2) % 3;
      this.engine.audio.playSfx('ui');
      this.refreshWheelDisplay();
    } else if (dir === 'right') {
      this.activeWheel = (this.activeWheel + 1) % 3;
      this.engine.audio.playSfx('ui');
      this.refreshWheelDisplay();
    } else if (dir === 'confirm') {
      this.commitWheelScore();
    }
  }

  private q<T extends HTMLElement>(selector: string): T {
    if (/^#[A-Za-z0-9_-]+$/.test(selector)) {
      const hit = this.elCache.get(selector);
      if (hit) return hit as T;
      const el = this.root.querySelector<T>(selector);
      if (!el) throw new Error(`Missing UI element: ${selector}`);
      this.elCache.set(selector, el);
      return el;
    }
    const el = this.root.querySelector<T>(selector);
    if (!el) throw new Error(`Missing UI element: ${selector}`);
    return el;
  }

  private setText(selector: string, value: string): void {
    const el = this.q(selector);
    if (el.textContent !== value) el.textContent = value;
  }

  private buildShell(): void {
    this.root.innerHTML = `
      <div class="app-shell">
        <header class="marquee-box">
          <button class="marquee-sign" id="btn-marquee-home" type="button">
            <div class="brand-emblem">${singleArchIconSvg(34)}</div>
            <div class="brand-text">
              <span class="brand-main" id="ui-brand-title">UMIUSI GT</span>
              <span class="brand-sub" id="ui-brand-sub"></span>
            </div>
          </button>
          <div class="nav-controls">
            <button class="rocker-btn" id="btn-lang" type="button">EN</button>
            <button class="rocker-btn" id="btn-ctrl" type="button">KB</button>
            <button class="rocker-btn" id="btn-crt" type="button">CRT</button>
            <button class="rocker-btn" id="btn-opt" type="button">OPT</button>
            <span class="pad-pill" id="ui-pad-pill">PAD</span>
            <button class="rocker-btn icon-btn" id="btn-mute" type="button" aria-label="Mute">${speakerIconSvg(false)}</button>
            <label class="vol-wrap">
              <span id="ui-vol-label">VOL</span>
              <input class="vol-slider" id="input-vol" type="range" min="0" max="100" value="65" />
            </label>
            <button class="rocker-btn" id="btn-pause" type="button">PAUSE</button>
          </div>
        </header>

        <main class="cabinet-grid">
          <!-- Left Candy-Cabinet Instruction Bay -->
          <aside class="side-col left">
            <section class="sticker-card" id="ui-ly-card">
              <div class="panel-heading">
                <span id="ui-ly-heading">LY</span>
                <span class="ly-heading-right">
                  <span class="return-badge hidden" id="ui-return-badge">◀ RETURN</span>
                  <span id="ui-stage-code">STAGE 01</span>
                </span>
              </div>
              <div class="odometer" id="ui-odometer">
                <span class="odometer-value" id="ui-ly-val">0.00</span>
                <span class="odometer-unit">/ 4.24 LY</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill stage" id="ui-stage-bar" style="width: 0%"></div>
              </div>
            </section>

            <section class="sticker-card">
              <div class="panel-heading">
                <span id="ui-ice-heading">ICE</span>
                <span id="ui-ice-num">4 / 6</span>
              </div>
              <div class="coop-hud-row">
                <span class="coop-tag p1 hidden" id="ui-p1-ice-tag">1P</span>
                <div class="ice-row" id="ui-ice-row"></div>
                <span class="coop-mini-val hidden" id="ui-p1-ice-num"></span>
              </div>
              <div class="coop-hud-row hidden" id="ui-p2-ice-wrap">
                <span class="coop-tag p2">2P</span>
                <div class="ice-row p2" id="ui-p2-ice-row"></div>
                <span class="coop-mini-val" id="ui-p2-ice-num">4/4</span>
              </div>
              <div class="thermal-row" id="ui-thermal-row">
                <span id="ui-heat-label">HEAT</span>
                <span id="ui-heat-state">OK</span>
              </div>
              <div class="bar-track">
                <div class="bar-fill heat" id="ui-heat-bar" style="width: 0%"></div>
              </div>
            </section>

            <section class="sticker-card">
              <div class="panel-heading">
                <span id="ui-fizz-heading">CO2</span>
                <span id="ui-fizz-pct">45%</span>
              </div>
              <div class="coop-hud-row">
                <span class="coop-tag p1 hidden" id="ui-p1-fizz-tag">1P</span>
                <div class="bar-track">
                  <div class="bar-fill fizz" id="ui-fizz-bar" style="width: 45%"></div>
                </div>
                <span class="coop-mini-val hidden" id="ui-p1-fizz-pct"></span>
              </div>
              <div class="coop-hud-row hidden" id="ui-p2-fizz-wrap">
                <span class="coop-tag p2">2P</span>
                <div class="bar-track">
                  <div class="bar-fill fizz p2" id="ui-p2-fizz-bar" style="width: 0%"></div>
                </div>
                <span class="coop-mini-val" id="ui-p2-fizz-pct">0%</span>
              </div>
              <div class="fizz-meta">
                <span id="ui-dash-hint">Space</span>
                <span id="ui-ipo-hint">X</span>
              </div>
              <button class="fizz-ready-btn" id="btn-ipo" type="button" disabled>SUPER</button>
            </section>

            <section class="sticker-card">
              <div class="panel-heading">
                <span id="ui-crew-heading">CREW</span>
                <span class="formation-pill" id="ui-formation-pill">WIDE</span>
              </div>
              <div class="crew-grid" id="ui-crew-grid"></div>
            </section>

            <section class="sticker-card">
              <div class="panel-heading">
                <span id="ui-controls-heading">CONTROLS</span>
              </div>
              <div class="controls-list" id="ui-controls-list"></div>
            </section>
          </aside>

          <!-- Center Recessed Dark CRT Monitor + Coin-Slot Deck -->
          <section class="crt-housing">
            <div class="stage-frame filter-crt" id="ui-stage-frame">
              <canvas id="game-canvas" width="540" height="760"></canvas>
              <div class="crt-overlay"></div>
              <div class="filter-overlay"></div>

              <!-- Title Overlay (hides during live AI Attract-Mode Demo!) -->
              <div class="overlay-layer title-overlay" id="ov-title">
                <img class="title-art-bg" id="img-title-art" alt="UMIUSI GT Poster" />
                <div class="title-top-band">
                  <h1 class="title-logo">UMIUSI GT</h1>
                  <p class="title-sub" id="ui-title-sub"></p>
                  <span class="title-tagline" id="ui-title-tagline"></span>
                </div>
                <div class="title-actions">
                  <div class="blink-push" id="ui-push-start">PUSH 1P START</div>
                  <div class="player-toggle-bar title-player-bar" id="grp-title-players">
                    <button class="arcade-seg-btn active" id="btn-title-1p" type="button">1P</button>
                    <button class="arcade-seg-btn" id="btn-title-2p" type="button">2P</button>
                  </div>
                  <button class="arcade-btn primary title-hero-btn" id="btn-start-campaign" type="button">
                    <span class="title-btn-label" id="ui-btn-campaign-label"></span>
                    <span class="title-chassis-chips">
                      <span class="chassis-chip classic" id="ui-active-chassis-badge"></span>
                      <span class="chassis-chip classic hidden" id="ui-active-p2-chassis-badge"></span>
                    </span>
                  </button>
                  <button class="arcade-btn secondary title-modes-btn" id="btn-open-modes" type="button">
                    <span class="title-btn-label" id="ui-btn-modes-label"></span>
                    <span class="daily-mini-chip" id="ui-modes-daily-chip"></span>
                  </button>
                  <div class="title-util-row">
                    <button class="util-btn" id="btn-leaderboard" type="button"></button>
                    <button class="util-btn" id="btn-open-gallery" type="button"></button>
                    <button class="util-btn" id="btn-open-jukebox" type="button"></button>
                  </div>
                </div>
              </div>

              <!-- Stage Travel Postcard -->
              <div class="overlay-layer hidden" id="ov-intro">
                <div class="modal-card">
                  <div class="intro-badges">
                    <span class="stamp-badge loop2-stamp hidden" id="ui-intro-loop2">RETURN LOOP 2</span>
                    <span class="stamp-badge" id="ui-intro-code">STAGE 01</span>
                  </div>
                  <h2 class="modal-title" id="ui-intro-name"></h2>
                  <img class="postcard-img" id="img-intro-card" alt="GT Postcard" />
                  <p class="modal-blurb" id="ui-intro-blurb"></p>
                  <button class="arcade-btn primary" id="btn-launch" type="button"></button>
                  <div class="modal-hint" id="ui-skip-hint"></div>
                </div>
              </div>

              <!-- IPO Cut-in -->
              <div class="overlay-layer cutin-overlay hidden" id="ov-cutin">
                <div class="cutin-strip">
                  <img class="cutin-img" id="img-cutin" alt="Super Move Cut-In" />
                  <div class="cutin-caption" id="ui-cutin-caption"></div>
                </div>
              </div>

              <!-- Pause Overlay -->
              <div class="overlay-layer hidden" id="ov-pause">
                <div class="modal-card">
                  <span class="stamp-badge coop-stamp hidden" id="ui-pause-coop">2P CO-OP</span>
                  <h2 class="modal-title" id="ui-pause-title"></h2>
                  <div class="btn-row">
                    <button class="arcade-btn primary" id="btn-resume" type="button"></button>
                    <button class="arcade-btn secondary" id="btn-restart" type="button"></button>
                    <button class="arcade-btn ghost" id="btn-pause-title" type="button"></button>
                  </div>
                </div>
              </div>

              <!-- Continue Countdown Overlay -->
              <div class="overlay-layer hidden" id="ov-continue">
                <div class="modal-card">
                  <h2 class="modal-title" id="ui-cont-title"></h2>
                  <div class="countdown-num" id="ui-cont-timer">9</div>
                  <p class="modal-blurb" id="ui-cont-prompt"></p>
                  <div class="btn-row">
                    <button class="arcade-btn primary" id="btn-continue-yes" type="button"></button>
                    <button class="arcade-btn danger" id="btn-continue-no" type="button"></button>
                  </div>
                </div>
              </div>

              <!-- Pack B: Ticking STAGE CLEAR Bonus Tally Board -->
              <div class="overlay-layer hidden" id="ov-clear">
                <div class="modal-card">
                  <span class="stamp-badge" id="ui-clear-stamp">CLEARED!</span>
                  <h2 class="modal-title" id="ui-clear-stage"></h2>
                  <div class="tally-table">
                    <div class="tally-row"><span id="lbl-tally-stage"></span><span id="val-tally-stage">0</span></div>
                    <div class="tally-row"><span id="lbl-tally-arch"></span><span id="val-tally-arch">0</span></div>
                    <div class="tally-row"><span id="lbl-tally-ice"></span><span id="val-tally-ice">0</span></div>
                    <div class="tally-row gold"><span id="lbl-tally-nomiss"></span><span id="val-tally-nomiss">0</span></div>
                    <div class="tally-row total"><span id="lbl-tally-total"></span><span id="val-tally-total">0</span></div>
                  </div>
                  <div class="rank-stamp hidden" id="ui-clear-grade" aria-label="Stage Rank">S</div>
                </div>
              </div>

              <!-- Victory / Game Over Ending Overlay with A–Z Wheel Name Entry -->
              <div class="overlay-layer hidden" id="ov-end">
                <div class="modal-card end-card">
                  <div class="end-scroll-body">
                    <div class="end-header">
                      <span class="stamp-badge hidden" id="ui-onecc-badge">1CC</span>
                      <span class="stamp-badge allclear hidden" id="ui-allclear-badge">1-ALL</span>
                      <h2 class="modal-title" id="ui-end-title"></h2>
                    </div>
                    <img class="postcard-img end-ending-img hidden" id="img-ending" alt="Victory Celebration" />
                    <p class="modal-blurb end-sub" id="ui-end-sub"></p>
                    <div class="end-summary-strip">
                      <div class="rank-stamp xs grade-a" id="val-end-rank-letter" aria-label="Final Rank">A</div>
                      <div class="end-rank-meta">
                        <span class="end-rank-kicker" id="lbl-end-rank">RANK</span>
                        <span class="end-rank-epithet" id="val-end-rank-title"></span>
                      </div>
                      <div class="end-mini-stats">
                        <div class="end-stat-box">
                          <span class="end-stat-lbl" id="lbl-end-score">SCORE</span>
                          <span class="end-stat-val" id="val-end-score">0</span>
                        </div>
                        <div class="end-stat-box">
                          <span class="end-stat-lbl" id="lbl-end-arches">ARCHES</span>
                          <span class="end-stat-val" id="val-end-arches">0</span>
                        </div>
                      </div>
                    </div>
                    <div class="end-coop-split hidden" id="ui-end-coop-split">
                      <div class="end-coop-box p1">
                        <span class="end-coop-tag" id="lbl-end-p1">1P</span>
                        <span class="end-coop-val" id="val-end-p1-score">0</span>
                      </div>
                      <div class="end-coop-box p2">
                        <span class="end-coop-tag" id="lbl-end-p2">2P</span>
                        <span class="end-coop-val" id="val-end-p2-score">0</span>
                      </div>
                    </div>
                    <div class="wheel-entry hidden" id="ui-wheel-box">
                      <div class="wheel-top-row">
                        <div class="wheel-title" id="ui-wheel-title">NAME ENTRY</div>
                        <div class="wheel-hint" id="ui-wheel-hint"></div>
                      </div>
                      <div class="wheel-main-row">
                        <div class="wheel-slots" id="ui-wheel-slots"></div>
                        <button class="arcade-btn mint sm wheel-ok-btn" id="btn-save-score" type="button">OK</button>
                      </div>
                    </div>
                    <div class="end-notice saved hidden" id="ui-saved-msg"></div>
                    <div class="end-notice muted hidden" id="ui-practice-end-hint"></div>
                    <div class="end-notice info hidden" id="ui-receipt-msg"></div>
                  </div>
                  <div class="end-actions-dock">
                    <div class="end-tools-row">
                      <button class="arcade-btn secondary sm" id="btn-receipt" type="button">VIEW RECEIPT</button>
                      <button class="arcade-btn dark sm" id="btn-copy-replay" type="button">COPY REPLAY</button>
                      <button class="arcade-btn dark sm" id="btn-set-demo" type="button">SET AS DEMO</button>
                    </div>
                    <div class="modal-footer-row end-footer">
                      <button class="arcade-btn primary compact" id="btn-end-retry" type="button"></button>
                      <button class="arcade-btn ghost compact" id="btn-end-title" type="button"></button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Thermal Receipt Preview & Download Modal -->
              <div class="overlay-layer hidden" id="ov-receipt">
                <div class="modal-card receipt-card">
                  <h2 class="modal-title" id="ui-rcpt-title">ORDER RECEIPT</h2>
                  <div class="receipt-stage">
                    <img class="receipt-preview-img" id="img-receipt-preview" alt="UMIUSI GT Order Receipt" />
                  </div>
                  <div class="receipt-toast hidden" id="ui-rcpt-toast"></div>
                  <div class="modal-footer-row receipt-actions">
                    <button class="arcade-btn primary compact" id="btn-rcpt-download" type="button"></button>
                    <button class="arcade-btn ghost compact" id="btn-rcpt-close" type="button"></button>
                  </div>
                </div>
              </div>

              <!-- v1.1 Options & Keybinds Modal -->
              <div class="overlay-layer hidden" id="ov-options">
                <div class="modal-card options-card">
                  <h2 class="modal-title" id="ui-opt-title">OPTIONS</h2>
                  <div class="opt-section-label" id="ui-opt-acc-heading">ACCESSIBILITY</div>
                  <div class="opt-toggle-list">
                    <button class="opt-toggle-row" id="btn-opt-hc" type="button">
                      <span id="lbl-opt-hc"></span>
                      <span class="opt-pill" id="val-opt-hc">OFF</span>
                    </button>
                    <button class="opt-toggle-row" id="btn-opt-rf" type="button">
                      <span id="lbl-opt-rf"></span>
                      <span class="opt-pill" id="val-opt-rf">OFF</span>
                    </button>
                    <button class="opt-toggle-row" id="btn-opt-vib" type="button">
                      <span id="lbl-opt-vib"></span>
                      <span class="opt-pill" id="val-opt-vib">ON</span>
                    </button>
                  </div>
                  <div class="opt-section-label" id="ui-opt-key-heading">KEYBINDS</div>
                  <div class="board-tabs opt-key-tabs">
                    <button class="arcade-tab-btn active" id="opt-tab-p1" type="button">1P KEYS</button>
                    <button class="arcade-tab-btn" id="opt-tab-p2" type="button">2P KEYS</button>
                  </div>
                  <div class="keybind-hint hidden" id="ui-keybind-prompt"></div>
                  <div class="keybind-grid" id="ui-keybind-grid"></div>
                  <div class="modal-footer-row equal">
                    <button class="arcade-btn dark sm" id="btn-preset-wasd" type="button">WASD</button>
                    <button class="arcade-btn dark sm" id="btn-preset-arcade" type="button">ARCADE</button>
                  </div>
                  <button class="arcade-btn primary" id="btn-opt-close" type="button"></button>
                </div>
              </div>

              <!-- v1.2 Hidden TEST / SERVICE DIP Menu -->
              <div class="overlay-layer hidden" id="ov-service">
                <div class="service-modal">
                  <h2 class="service-title" id="ui-srv-title">SERVICE / DIP</h2>
                  <div class="service-group">
                    <span class="service-label" id="lbl-srv-diff">DIFFICULTY</span>
                    <div class="service-pills" id="grp-srv-diff"></div>
                  </div>
                  <div class="service-group">
                    <span class="service-label" id="lbl-srv-ice">START ICE</span>
                    <div class="service-pills" id="grp-srv-ice"></div>
                  </div>
                  <div class="service-toggle-grid">
                    <button class="service-toggle" id="btn-srv-autodash" type="button">
                      <span id="lbl-srv-autodash"></span><span id="val-srv-autodash">OFF</span>
                    </button>
                    <button class="service-toggle" id="btn-srv-hitbox" type="button">
                      <span id="lbl-srv-hitbox"></span><span id="val-srv-hitbox">OFF</span>
                    </button>
                    <button class="service-toggle" id="btn-srv-rank" type="button">
                      <span id="lbl-srv-rank"></span><span id="val-srv-rank">ON</span>
                    </button>
                  </div>
                  <div class="service-rank-meter">
                    <span id="lbl-srv-rank-meter">RANK</span>
                    <div class="service-rank-track"><div class="service-rank-fill" id="ui-srv-rank-bar" style="width: 0%"></div></div>
                    <span id="ui-srv-rank-pct">0%</span>
                  </div>
                  <div class="service-group">
                    <span class="service-label" id="lbl-srv-filter">FILTER</span>
                    <div class="service-pills" id="grp-srv-filter"></div>
                  </div>
                  <div class="service-group">
                    <span class="service-label" id="lbl-srv-loop2">2-ALL RETURN LOOP</span>
                    <div class="service-pills" id="grp-srv-loop2"></div>
                  </div>
                  <div class="btn-row">
                    <button class="service-btn" id="btn-srv-jukebox" type="button">SOUND TEST</button>
                    <button class="service-btn warn" id="btn-srv-reset" type="button">RESET DIP</button>
                  </div>
                  <button class="service-btn primary" id="btn-srv-close" type="button">EXIT</button>
                </div>
              </div>

              <!-- v1.2 Sound Test / Jukebox Modal -->
              <div class="overlay-layer hidden" id="ov-jukebox">
                <div class="service-modal jukebox-modal">
                  <h2 class="service-title" id="ui-jbx-title">SOUND TEST</h2>
                  <canvas class="jukebox-osc" id="jukebox-osc" width="360" height="58"></canvas>
                  <div class="service-label" id="lbl-jbx-bgm">BGM</div>
                  <div class="jbx-bgm-list" id="ui-jbx-bgm-list"></div>
                  <div class="service-label" id="lbl-jbx-sfx">SFX</div>
                  <div class="jbx-sfx-grid" id="ui-jbx-sfx-grid"></div>
                  <div class="btn-row">
                    <button class="service-btn warn" id="btn-jbx-stop" type="button">STOP</button>
                    <button class="service-btn primary" id="btn-jbx-close" type="button">CLOSE</button>
                  </div>
                </div>
              </div>

              <!-- Sortie Hangar: Chassis Selector, Squad Loadout, Daily GT & Special Modes -->
              <div class="overlay-layer hidden" id="ov-modes">
                <div class="modal-card modes-card">
                  <h2 class="modal-title" id="ui-modes-title">MODES</h2>
                  <div class="player-toggle-bar" id="grp-modes-players">
                    <button class="arcade-seg-btn active" id="btn-modes-1p" type="button">1P</button>
                    <button class="arcade-seg-btn" id="btn-modes-2p" type="button">2P</button>
                  </div>
                  <div class="opt-section-label" id="lbl-modes-chassis">CHASSIS</div>
                  <div class="chassis-bar hangar" id="grp-chassis"></div>
                  <div class="chassis-perk hangar" id="ui-chassis-perk"></div>
                  <div class="modes-p2-wrap hidden" id="ui-modes-p2-wrap">
                    <div class="opt-section-label p2-chassis-label" id="lbl-modes-p2chassis">2P CHASSIS</div>
                    <div class="chassis-bar hangar compact" id="grp-p2-chassis"></div>
                    <div class="chassis-perk hangar p2-chassis-perk" id="ui-p2-chassis-perk"></div>
                  </div>
                  <div class="opt-section-label squad-label-row">
                    <span id="lbl-modes-squad">SQUAD LOADOUT</span>
                    <span class="squad-meta-badges">
                      <span class="squad-starter-badge" id="ui-squad-starter-badge">★1 LEAD</span>
                      <span class="squad-count-badge" id="ui-squad-count">4/4 READY</span>
                    </span>
                  </div>
                  <div class="squad-preset-row">
                    <span class="squad-preset-label" id="lbl-squad-presets">PRESETS</span>
                    <div class="squad-preset-pills" id="grp-squad-presets"></div>
                  </div>
                  <div class="squad-pool-grid" id="grp-squad-pool"></div>
                  <div class="squad-hint hidden" id="ui-squad-hint"></div>
                  <div class="opt-section-label" id="lbl-modes-daily">DAILY</div>
                  <button class="daily-banner-btn" id="btn-start-daily" type="button">
                    <div class="daily-banner-top">
                      <span class="daily-banner-title" id="ui-daily-btn-title">DAILY GT</span>
                      <span class="daily-play-pill" id="ui-daily-btn-go">PLAY ▶</span>
                      <span class="solo-badge hidden" id="ui-daily-solo-badge"></span>
                    </div>
                    <div class="daily-mods-row" id="ui-daily-mods"></div>
                  </button>
                  <div class="opt-section-label" id="lbl-modes-special">ARCADE MODES</div>
                  <div class="modes-grid">
                    <button class="arcade-btn secondary compact" id="btn-start-endless" type="button"></button>
                    <button class="arcade-btn mint compact" id="btn-start-caravan" type="button"><span id="ui-caravan-label"></span><span class="solo-badge hidden" id="ui-caravan-solo-badge"></span></button>
                    <button class="arcade-btn warn compact" id="btn-start-bossrush" type="button"></button>
                    <button class="arcade-btn danger compact" id="btn-start-bossrush-ex" type="button"></button>
                    <button class="arcade-btn ghost compact span-2" id="btn-open-practice" type="button"></button>
                  </div>
                  <div class="modal-footer-row modes-footer">
                    <button class="arcade-btn primary compact" id="btn-modes-campaign" type="button"></button>
                    <button class="arcade-btn ghost compact" id="btn-modes-close" type="button"></button>
                  </div>
                </div>
              </div>

              <!-- v1.2 Stage & Boss Practice Launcher -->
              <div class="overlay-layer hidden" id="ov-practice">
                <div class="modal-card practice-card">
                  <h2 class="modal-title" id="ui-prc-title">PRACTICE</h2>
                  <div class="player-toggle-bar" id="grp-prc-players">
                    <button class="arcade-seg-btn active" id="btn-prc-1p" type="button">1P</button>
                    <button class="arcade-seg-btn" id="btn-prc-2p" type="button">2P</button>
                  </div>
                  <div class="modes-p2-wrap hidden" id="ui-prc-p2-wrap">
                    <div class="opt-section-label p2-chassis-label" id="lbl-prc-p2chassis">2P CHASSIS</div>
                    <div class="chassis-bar hangar compact" id="grp-prc-p2-chassis"></div>
                  </div>
                  <div class="opt-section-label" id="lbl-prc-stage">SECTOR</div>
                  <div class="practice-grid cols-5" id="grp-prc-stage"></div>
                  <div class="opt-section-label" id="lbl-prc-entry">ENTRY</div>
                  <div class="practice-grid cols-2">
                    <button class="arcade-seg-btn active" id="btn-prc-full" type="button"></button>
                    <button class="arcade-seg-btn" id="btn-prc-boss" type="button"></button>
                  </div>
                  <div class="opt-section-label" id="lbl-prc-shot">SHOT LV</div>
                  <div class="practice-grid cols-5" id="grp-prc-shot"></div>
                  <div class="opt-section-label squad-label-row" id="lbl-prc-crew">
                    <span id="lbl-prc-crew-title">CREW</span>
                    <span class="practice-crew-hint" id="ui-prc-crew-hint"></span>
                  </div>
                  <div class="practice-grid cols-3" id="grp-prc-crew"></div>
                  <div class="modal-hint" id="ui-prc-note"></div>
                  <div class="modal-footer-row">
                    <button class="arcade-btn primary compact" id="btn-prc-launch" type="button"></button>
                    <button class="arcade-btn ghost compact" id="btn-prc-close" type="button"></button>
                  </div>
                </div>
              </div>

              <!-- v1.5 Gallery / Stamps / Bio / Replays Modal -->
              <div class="overlay-layer hidden" id="ov-gallery">
                <div class="modal-card gallery-card">
                  <h2 class="modal-title" id="ui-gal-title">GALLERY</h2>
                  <div class="board-tabs">
                    <button class="arcade-tab-btn active" id="gtab-stamps" type="button"></button>
                    <button class="arcade-tab-btn" id="gtab-postcards" type="button"></button>
                    <button class="arcade-tab-btn" id="gtab-bio" type="button"></button>
                    <button class="arcade-tab-btn" id="gtab-replays" type="button"></button>
                  </div>
                  <div class="gal-body" id="ui-gal-body"></div>
                  <button class="arcade-btn ghost" id="btn-gal-close" type="button"></button>
                </div>
              </div>

              <!-- Leaderboard Modal -->
              <div class="overlay-layer hidden" id="ov-board">
                <div class="modal-card board-card">
                  <h2 class="modal-title" id="ui-board-title"></h2>
                  <div class="board-tabs six">
                    <button class="arcade-tab-btn active" id="tab-campaign" type="button"></button>
                    <button class="arcade-tab-btn" id="tab-endless" type="button"></button>
                    <button class="arcade-tab-btn" id="tab-boss_rush" type="button"></button>
                    <button class="arcade-tab-btn" id="tab-caravan" type="button"></button>
                    <button class="arcade-tab-btn" id="tab-daily" type="button"></button>
                    <button class="arcade-tab-btn" id="tab-coop" type="button"></button>
                  </div>
                  <div class="board-subtabs hidden" id="ui-board-br-sub">
                    <button class="arcade-seg-btn active" id="tab-br-std" type="button">STD 6</button>
                    <button class="arcade-seg-btn" id="tab-br-ex" type="button">EX 8</button>
                  </div>
                  <table class="board-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th id="th-board-id">ID</th>
                        <th id="th-board-score">SCORE</th>
                        <th id="th-board-col4">ARCH</th>
                        <th id="th-board-rank">RANK</th>
                      </tr>
                    </thead>
                    <tbody id="ui-board-body"></tbody>
                  </table>
                  <button class="arcade-btn ghost" id="btn-board-close" type="button"></button>
                </div>
              </div>
            </div>

            <!-- Touch Action Dock (shown on coarse pointers / narrow viewports) -->
            <div class="touch-dock" id="ui-touch-dock">
              <button class="touch-btn" id="btn-touch-focus" type="button">FOCUS</button>
              <button class="touch-btn" id="btn-touch-form" type="button">FORM</button>
              <button class="touch-btn dash" id="btn-touch-dash" type="button">DASH</button>
              <button class="touch-btn super" id="btn-touch-super" type="button">SUPER!</button>
            </div>

            <!-- Physical Coin-Slot Control Deck -->
            <div class="coin-deck">
              <button class="coin-btn" id="btn-coin" type="button">
                <span>●</span>
                <span id="ui-coin-label">INSERT COIN</span>
              </button>
              <div class="credit-led">
                <span class="credit-led-label" id="ui-credit-label">CREDIT</span>
                <span class="credit-led-val" id="ui-credit-val">03</span>
              </div>
              <button class="dip-screw-btn" id="btn-dip-screw" type="button" title="SERVICE / DIP [F2]">DIP</button>
              <button class="start-1p-btn" id="btn-deck-start" type="button">1P START</button>
              <button class="start-2p-btn" id="btn-deck-start-2p" type="button">2P START</button>
            </div>
          </section>

          <!-- Right Candy-Cabinet Comms & Sub-Monitor Bay -->
          <aside class="side-col right">
            <section class="sticker-card">
              <div class="panel-heading">
                <span id="ui-comms-heading">COMMS</span>
              </div>
              <div class="comms-box">
                <div class="comms-top">
                  <img class="comms-portrait" id="img-comms-portrait" alt="Speaker Portrait" />
                  <div>
                    <div class="comms-speaker" id="ui-comms-speaker"></div>
                    <div class="comms-role" id="ui-comms-role"></div>
                  </div>
                </div>
                <div class="speech-bubble" id="ui-comms-text"></div>
              </div>
            </section>

            <section class="sticker-card">
              <div class="panel-heading">
                <span id="ui-arches-heading">ARCHES</span>
                <span id="ui-weapon-lv">LV.1</span>
              </div>
              <div class="arch-counter">
                <div>${singleArchIconSvg(40)}</div>
                <div class="arch-big" id="ui-arches-val">0</div>
              </div>
              <div class="medal-strip">
                <span id="ui-medal-label">FRY MEDAL</span>
                <span id="ui-medal-val">100</span>
              </div>
            </section>

            <section class="sticker-card dark">
              <div class="panel-heading">
                <span id="ui-ipo-heading">COMBO WAVE</span>
                <div style="display:flex;align-items:center;gap:5px;">
                  <button class="osc-toggle-btn" id="btn-osc-mode" type="button">COMBO</button>
                  <span id="ui-ipo-mult" style="color: #32E6B7;">x1.0</span>
                </div>
              </div>
              <canvas class="osc-canvas" id="osc-canvas" width="240" height="124"></canvas>
            </section>
          </aside>
        </main>
      </div>
    `;

    this.oscCanvas = this.q<HTMLCanvasElement>('#osc-canvas');
    const osc = this.oscCanvas.getContext('2d');
    if (!osc) throw new Error('Oscilloscope canvas context unavailable');
    this.oscCtx = osc;
    this.oscGradMint = osc.createLinearGradient(0, 0, 0, this.oscCanvas.height);
    this.oscGradMint.addColorStop(0, 'rgba(50, 230, 183, 0.42)');
    this.oscGradMint.addColorStop(1, 'rgba(50, 230, 183, 0.02)');
    this.oscGradGold = osc.createLinearGradient(0, 0, 0, this.oscCanvas.height);
    this.oscGradGold.addColorStop(0, 'rgba(255, 201, 40, 0.45)');
    this.oscGradGold.addColorStop(1, 'rgba(50, 230, 183, 0.02)');

    this.jukeboxCanvas = this.q<HTMLCanvasElement>('#jukebox-osc');
    const jctx = this.jukeboxCanvas.getContext('2d');
    if (!jctx) throw new Error('Jukebox canvas context unavailable');
    this.jukeboxCtx = jctx;

    const iceRow = this.q('#ui-ice-row');
    iceRow.innerHTML = '';
    this.iceCubes = [];
    for (let i = 0; i < PLAYER_MAX_ICE; i++) {
      const div = document.createElement('div');
      div.className = 'ice-cube';
      iceRow.appendChild(div);
      this.iceCubes.push(div);
    }

    const p2IceRow = this.q('#ui-p2-ice-row');
    p2IceRow.innerHTML = '';
    this.p2IceCubes = [];
    for (let i = 0; i < PLAYER_MAX_ICE; i++) {
      const div = document.createElement('div');
      div.className = 'ice-cube p2';
      p2IceRow.appendChild(div);
      this.p2IceCubes.push(div);
    }

    this.buildCrewDeck(buildActiveCrewOrder(DEFAULT_CREW_LOADOUT));

    this.buildWheelSlots();
  }

  private buildCrewDeck(order: readonly CrewId[]): void {
    const sig = order.join(',');
    if (this.lastCrewDeckSig === sig) return;
    this.lastCrewDeckSig = sig;

    const crewGrid = this.q('#ui-crew-grid');
    crewGrid.innerHTML = '';
    this.crewCardEls.clear();
    for (const cid of order) {
      const card = document.createElement('div');
      card.className = 'crew-card locked';
      card.dataset.crew = cid;
      card.innerHTML = `
        <span class="crew-owner-pill hidden" data-owner="${cid}"></span>
        <img class="crew-avatar" data-avatar="${cid}" src="${this.art.getUrl(speakerToArtId(cid))}" alt="${cid}" />
        <div class="crew-name" data-name="${cid}"></div>
        <div class="crew-weapon" data-weapon="${cid}"></div>
      `;
      crewGrid.appendChild(card);
      this.crewCardEls.set(cid, {
        card,
        imgEl: card.querySelector<HTMLImageElement>(`[data-avatar="${cid}"]`),
        nameEl: card.querySelector<HTMLElement>(`[data-name="${cid}"]`),
        weaponEl: card.querySelector<HTMLElement>(`[data-weapon="${cid}"]`),
        ownerEl: card.querySelector<HTMLElement>(`[data-owner="${cid}"]`),
      });
    }
  }

  private resolveCrewDeckOrder(h: HudSnapshot): CrewId[] {
    const loadoutOrder = buildActiveCrewOrder(h.crewLoadout);
    if (h.mode !== 'practice') return loadoutOrder;
    const merged: CrewId[] = [];
    for (const cid of [...h.crew, ...(h.p2?.crew ?? [])]) {
      if (!merged.includes(cid)) merged.push(cid);
      if (merged.length === 4) return merged;
    }
    for (const cid of loadoutOrder) {
      if (!merged.includes(cid)) merged.push(cid);
      if (merged.length === 4) break;
    }
    return merged;
  }

  private buildWheelSlots(): void {
    const container = this.q('#ui-wheel-slots');
    container.innerHTML = '';
    for (let slot = 0; slot < 3; slot++) {
      const wrap = document.createElement('div');
      wrap.className = `wheel-slot${slot === this.activeWheel ? ' active' : ''}`;
      wrap.dataset.slot = String(slot);
      wrap.innerHTML = `
        <button class="wheel-arrow" data-dir="1" data-slot="${slot}" type="button">▲</button>
        <div class="wheel-letter" data-letter="${slot}">${WHEEL_CHARS[this.wheelIndices[slot]]}</div>
        <button class="wheel-arrow" data-dir="-1" data-slot="${slot}" type="button">▼</button>
      `;
      container.appendChild(wrap);
    }
    container.querySelectorAll<HTMLButtonElement>('.wheel-arrow').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.slot);
        const dir = Number(btn.dataset.dir);
        this.activeWheel = slot;
        this.spinWheel(slot, dir);
      });
    });
    container.querySelectorAll<HTMLElement>('.wheel-letter').forEach((el) => {
      el.addEventListener('click', () => {
        this.activeWheel = Number(el.dataset.letter);
        this.engine.audio.playSfx('ui');
        this.refreshWheelDisplay();
      });
    });
  }

  private spinWheel(slot: number, dir: number): void {
    const len = WHEEL_CHARS.length;
    this.wheelIndices[slot] = (this.wheelIndices[slot] + dir + len) % len;
    this.engine.audio.playSfx('ui');
    this.refreshWheelDisplay();
  }

  private refreshWheelDisplay(): void {
    this.root.querySelectorAll<HTMLElement>('.wheel-slot').forEach((el) => {
      el.classList.toggle('active', Number(el.dataset.slot) === this.activeWheel);
    });
    for (let s = 0; s < 3; s++) {
      const ltr = this.root.querySelector<HTMLElement>(`[data-letter="${s}"]`);
      if (ltr) ltr.textContent = WHEEL_CHARS[this.wheelIndices[s]];
    }
  }

  private refreshStaticArt(): void {
    this.q<HTMLImageElement>('#img-title-art').src = this.art.getUrl('title-keyart');
    this.q<HTMLImageElement>('#img-cutin').src = this.art.getUrl('cutin-ipo');
    this.q<HTMLImageElement>('#img-ending').src = this.art.getUrl('ending-victory');
    for (const [cid, refs] of this.crewCardEls) {
      if (refs.imgEl) refs.imgEl.src = this.art.getUrl(speakerToArtId(cid));
    }
  }

  private commitWheelScore(): void {
    if (!this.latestHud || this.scoreSavedForRun || this.latestHud.mode === 'practice') return;
    const initials = this.wheelIndices.map((i) => WHEEL_CHARS[i]).join('');
    const clearTimeMs =
      this.latestHud.mode === 'boss_rush' && this.latestHud.state === 'victory'
        ? this.latestHud.runElapsedMs
        : undefined;
    saveScore(resolveBoardMode(this.latestHud), {
      initials,
      score: this.latestHud.score,
      arches: this.latestHud.arches,
      rank: this.latestHud.rank,
      oneCC: this.latestHud.state === 'victory' && this.latestHud.oneCC,
      stageReached: this.latestHud.stageReached,
      date: new Date().toISOString().slice(0, 10),
      difficulty: this.latestHud.dip.difficulty,
      chassis: this.latestHud.chassis,
      ...(clearTimeMs ? { clearTimeMs } : {}),
    });
    this.engine.audio.playSfx('stamp');
    this.scoreSavedForRun = true;
    this.renderHud(this.latestHud);
  }

  private bindControls(): void {
    this.q('#btn-lang').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.setLang(this.latestHud.lang === 'zh' ? 'en' : 'zh');
    });
    this.q('#btn-ctrl').addEventListener('click', () => {
      if (!this.latestHud || this.latestHud.controlModeLocked) return;
      this.engine.setControlMode(this.latestHud.controlMode === 'keyboard' ? 'mouse' : 'keyboard');
    });
    this.q('#btn-crt').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.setCrt(!this.latestHud.crt);
    });
    this.q('#btn-opt').addEventListener('click', () => this.openOptionsModal());
    this.q('#btn-opt-close').addEventListener('click', () => this.closeOptionsModal());
    this.q('#btn-opt-hc').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.audio.playSfx('ui');
      this.engine.setHighContrastBullets(!this.latestHud.highContrastBullets);
    });
    this.q('#btn-opt-rf').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.audio.playSfx('ui');
      this.engine.setReducedFlash(!this.latestHud.reducedFlash);
    });
    this.q('#btn-opt-vib').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.audio.playSfx('ui');
      this.engine.setGamepadVibration(!this.latestHud.gamepadVibration);
    });
    this.q('#opt-tab-p1').addEventListener('click', () => {
      if (this.optionsKeyTab === 'p1') return;
      this.optionsKeyTab = 'p1';
      this.bindingAction = null;
      this.keyConflictMsg = null;
      window.clearTimeout(this.keyConflictTimer);
      this.keyConflictTimer = 0;
      this.engine.setCapturingKey(false);
      this.lastBindLang = '';
      this.engine.audio.playSfx('ui');
      if (this.latestHud) this.renderOptionsModal(this.latestHud);
    });
    this.q('#opt-tab-p2').addEventListener('click', () => {
      if (this.optionsKeyTab === 'p2') return;
      this.optionsKeyTab = 'p2';
      this.bindingAction = null;
      this.keyConflictMsg = null;
      window.clearTimeout(this.keyConflictTimer);
      this.keyConflictTimer = 0;
      this.engine.setCapturingKey(false);
      this.lastBindLang = '';
      this.engine.audio.playSfx('ui');
      if (this.latestHud) this.renderOptionsModal(this.latestHud);
    });
    this.q('#btn-preset-wasd').addEventListener('click', () => {
      this.applyKeyPreset(
        this.optionsKeyTab === 'p2' ? DEFAULT_P2_KEY_BINDINGS : DEFAULT_KEY_BINDINGS,
      );
    });
    this.q('#btn-preset-arcade').addEventListener('click', () => {
      this.applyKeyPreset(
        this.optionsKeyTab === 'p2' ? IJKL_P2_KEY_BINDINGS : ARCADE_KEY_BINDINGS,
      );
    });

    // Touch Action Dock buttons (pointer events avoid 300ms click delay)
    const touchFocus = this.q('#btn-touch-focus');
    touchFocus.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.setTouchFocus(true);
      touchFocus.classList.add('active');
    });
    const endTouchFocus = (): void => {
      this.engine.setTouchFocus(false);
      touchFocus.classList.remove('active');
    };
    touchFocus.addEventListener('pointerup', endTouchFocus);
    touchFocus.addEventListener('pointercancel', endTouchFocus);
    touchFocus.addEventListener('pointerleave', endTouchFocus);
    this.q('#btn-touch-form').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.toggleFormation();
    });
    this.q('#btn-touch-dash').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerDash();
    });
    this.q('#btn-touch-super').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.engine.triggerIpo();
    });

    this.q('#btn-receipt').addEventListener('click', () => this.openReceiptModal());
    this.q('#btn-rcpt-download').addEventListener('click', () => {
      if (!this.pendingReceiptData || !this.latestHud) return;
      downloadReceiptPng(this.pendingReceiptData);
      this.engine.audio.playSfx('stamp');
      const toast = this.q('#ui-rcpt-toast');
      toast.textContent = getDict(this.latestHud.lang).options.receiptSaved;
      toast.classList.remove('hidden');
      window.clearTimeout(this.receiptToastTimer);
      this.receiptToastTimer = window.setTimeout(() => toast.classList.add('hidden'), 2800);
    });
    this.q('#btn-rcpt-close').addEventListener('click', () => this.closeReceiptModal());
    this.q('#btn-copy-replay').addEventListener('click', () => {
      if (!this.latestHud?.lastReplayCode) return;
      const code = this.latestHud.lastReplayCode;
      const msg = this.q('#ui-receipt-msg');
      const show = (text: string): void => {
        msg.textContent = text;
        msg.classList.remove('hidden');
        window.clearTimeout(this.receiptToastTimer);
        this.receiptToastTimer = window.setTimeout(() => msg.classList.add('hidden'), 2800);
      };
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(code).catch(() => {});
      }
      this.engine.audio.playSfx('ui');
      show(getDict(this.latestHud.lang).v15.copiedReplayMsg);
    });
    this.q('#btn-set-demo').addEventListener('click', () => {
      if (!this.latestHud) return;
      if (this.engine.saveLastRunAsDemo()) {
        this.engine.audio.playSfx('stamp');
        const msg = this.q('#ui-receipt-msg');
        msg.textContent = getDict(this.latestHud.lang).v15.demoSavedMsg;
        msg.classList.remove('hidden');
        window.clearTimeout(this.receiptToastTimer);
        this.receiptToastTimer = window.setTimeout(() => msg.classList.add('hidden'), 2800);
      }
    });
    this.q('#btn-mute').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.setMuted(!this.latestHud.muted);
    });
    this.q<HTMLInputElement>('#input-vol').addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value) / 100;
      this.engine.setVolume(val);
    });
    this.q('#btn-pause').addEventListener('click', () => {
      if (this.latestHud && (this.latestHud.attractDemo || this.latestHud.replayPlaying)) {
        this.engine.exitDemoToTitle(false);
        return;
      }
      this.engine.togglePause();
    });
    this.q('#btn-ipo').addEventListener('click', () => this.engine.triggerIpo());
    this.q('#ui-formation-pill').addEventListener('click', () => this.engine.toggleFormation());

    // Illuminated marquee home button & coin-slot hardware deck buttons
    this.q('#btn-marquee-home').addEventListener('click', () => {
      const h = this.latestHud;
      if (!h) return;
      if (
        h.attractDemo ||
        h.replayPlaying ||
        h.state === 'victory' ||
        h.state === 'gameover' ||
        h.state === 'paused'
      ) {
        this.closeAllModals();
        this.engine.returnToTitle();
      } else if (h.state === 'title' && this.isAnyModalOpen()) {
        this.closeAllModals();
        this.engine.audio.playSfx('ui');
        this.renderHud(h);
      }
    });
    this.q('#btn-coin').addEventListener('click', () => this.engine.insertCoin());
    this.q('#btn-dip-screw').addEventListener('click', () => this.openServiceModal());
    this.q('#btn-deck-start').addEventListener('click', () => this.handleDeckStart());
    this.q('#btn-deck-start-2p').addEventListener('click', () => this.handleDeckStart2P());

    this.q('#btn-title-1p').addEventListener('click', () => {
      this.engine.audio.playSfx('ui');
      this.engine.setPreferredPlayers(1);
    });
    this.q('#btn-title-2p').addEventListener('click', () => {
      this.engine.audio.playSfx('ui');
      this.engine.setPreferredPlayers(2);
    });
    this.q('#btn-start-campaign').addEventListener('click', () => this.launchMode('campaign'));
    this.q('#btn-open-modes').addEventListener('click', () => this.openModesModal());
    this.q('#btn-modes-1p').addEventListener('click', () => {
      this.engine.audio.playSfx('ui');
      this.lastModesSig = '';
      this.engine.setPreferredPlayers(1);
    });
    this.q('#btn-modes-2p').addEventListener('click', () => {
      this.engine.audio.playSfx('ui');
      this.lastModesSig = '';
      this.engine.setPreferredPlayers(2);
    });
    this.q('#btn-modes-campaign').addEventListener('click', () => this.launchMode('campaign'));
    this.q('#btn-modes-close').addEventListener('click', () => this.closeModesModal());
    this.q('#btn-start-daily').addEventListener('click', () => this.launchMode('daily'));
    this.q('#btn-start-endless').addEventListener('click', () => this.launchMode('endless'));
    this.q('#btn-start-bossrush').addEventListener('click', () => this.launchMode('boss_rush'));
    this.q('#btn-start-bossrush-ex').addEventListener('click', () =>
      this.launchMode('boss_rush', { bossRushEx: true }),
    );
    this.q('#btn-start-caravan').addEventListener('click', () => this.launchMode('caravan'));
    this.q('#btn-open-practice').addEventListener('click', () => {
      this.practiceOpenedFromModes = this.modesOpen;
      this.openPracticeModal();
    });
    this.q('#btn-open-gallery').addEventListener('click', () => this.openGalleryModal());
    this.q('#btn-open-jukebox').addEventListener('click', () => this.openJukeboxModal());
    this.q('#btn-gal-close').addEventListener('click', () => {
      if (this.galleryTab === 'postcards' && this.previewArtId !== null) {
        this.previewArtId = null;
        this.lastGallerySig = '';
        this.engine.audio.playSfx('ui');
        if (this.latestHud) this.renderGalleryModal(this.latestHud);
        return;
      }
      this.galleryOpen = false;
      this.previewArtId = null;
      this.galleryArtScrollTop = 0;
      this.syncModalState();
      this.engine.audio.playSfx('ui');
      if (this.latestHud) this.renderHud(this.latestHud);
    });
    for (const gt of ['stamps', 'postcards', 'bio', 'replays'] as const) {
      this.q(`#gtab-${gt}`).addEventListener('click', () => {
        this.galleryTab = gt;
        this.previewArtId = null;
        this.galleryArtScrollTop = 0;
        this.q('#ui-gal-body').scrollTop = 0;
        this.lastGallerySig = '';
        this.engine.audio.playSfx('ui');
        if (this.latestHud) this.renderGalleryModal(this.latestHud);
      });
    }

    // Oscilloscope mode toggle (COMBO vs live Web Audio waveform)
    this.q('#btn-osc-mode').addEventListener('click', () => {
      this.oscMode = this.oscMode === 'combo' ? 'audio' : 'combo';
      this.lastOscSig = '';
      this.engine.audio.unlock();
      this.engine.audio.playSfx('ui');
      if (this.oscMode === 'audio') this.ensureAudioOscLoop();
      if (this.latestHud) this.renderHud(this.latestHud);
    });

    // TEST / SERVICE DIP controls
    this.q('#btn-srv-autodash').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.audio.playSfx('ui');
      this.engine.setDipSettings({ autoDash: !this.latestHud.dip.autoDash });
    });
    this.q('#btn-srv-hitbox').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.audio.playSfx('ui');
      this.engine.setDipSettings({ alwaysHitbox: !this.latestHud.dip.alwaysHitbox });
    });
    this.q('#btn-srv-rank').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.audio.playSfx('ui');
      this.engine.setDipSettings({ dynamicRank: !this.latestHud.dip.dynamicRank });
    });
    this.q('#btn-srv-jukebox').addEventListener('click', () => this.openJukeboxModal());
    this.q('#btn-srv-reset').addEventListener('click', () => {
      this.engine.audio.playSfx('ui');
      this.engine.resetDipSettings();
    });
    this.q('#btn-srv-close').addEventListener('click', () => this.closeServiceModal());

    // Sound Test / Jukebox controls
    this.q('#btn-jbx-stop').addEventListener('click', () => {
      this.engine.audio.playBgm('none');
      if (this.latestHud) this.renderJukeboxModal(this.latestHud);
    });
    this.q('#btn-jbx-close').addEventListener('click', () => this.closeJukeboxModal());

    // Practice Launcher controls
    this.q('#btn-prc-1p').addEventListener('click', () => {
      this.engine.audio.playSfx('ui');
      this.engine.setPreferredPlayers(1);
    });
    this.q('#btn-prc-2p').addEventListener('click', () => {
      this.engine.audio.playSfx('ui');
      this.engine.setPreferredPlayers(2);
    });
    this.q('#btn-prc-full').addEventListener('click', () => {
      this.practiceDraft.startAtBoss = false;
      this.engine.audio.playSfx('ui');
      if (this.latestHud) this.renderPracticeModal(this.latestHud);
    });
    this.q('#btn-prc-boss').addEventListener('click', () => {
      this.practiceDraft.startAtBoss = true;
      this.engine.audio.playSfx('ui');
      if (this.latestHud) this.renderPracticeModal(this.latestHud);
    });
    this.q('#btn-prc-launch').addEventListener('click', () => {
      this.scoreSavedForRun = false;
      const cfg = { ...this.practiceDraft, crew: [...this.practiceDraft.crew] };
      const is2p = this.latestHud?.preferredPlayers === 2;
      this.closeAllModals();
      if (is2p) {
        this.engine.startCoopGame('practice', cfg);
      } else {
        this.engine.startGame('practice', cfg);
      }
    });
    this.q('#btn-prc-close').addEventListener('click', () => {
      if (this.practiceOpenedFromModes) {
        this.practiceOpenedFromModes = false;
        this.openModesModal();
        return;
      }
      this.practiceOpen = false;
      this.syncModalState();
      this.engine.audio.playSfx('ui');
      if (this.latestHud) this.renderHud(this.latestHud);
    });

    this.q('#btn-leaderboard').addEventListener('click', () => {
      this.exitDemoIfActive();
      this.closeAllModals();
      this.leaderboardOpen = true;
      this.syncModalState();
      if (this.latestHud) this.renderLeaderboard(this.latestHud);
    });
    this.q('#btn-board-close').addEventListener('click', () => {
      this.leaderboardOpen = false;
      this.syncModalState();
      if (this.latestHud) this.renderHud(this.latestHud);
    });
    for (const tab of ['campaign', 'endless', 'boss_rush', 'caravan', 'daily', 'coop'] as const) {
      this.q(`#tab-${tab}`).addEventListener('click', () => {
        if (tab === 'boss_rush') {
          if (this.leaderboardTab !== 'boss_rush' && this.leaderboardTab !== 'boss_rush_ex') {
            this.leaderboardTab = 'boss_rush';
          }
        } else {
          this.leaderboardTab = tab;
        }
        if (this.latestHud) this.renderLeaderboard(this.latestHud);
      });
    }
    this.q('#tab-br-std').addEventListener('click', () => {
      this.leaderboardTab = 'boss_rush';
      this.engine.audio.playSfx('ui');
      if (this.latestHud) this.renderLeaderboard(this.latestHud);
    });
    this.q('#tab-br-ex').addEventListener('click', () => {
      this.leaderboardTab = 'boss_rush_ex';
      this.engine.audio.playSfx('ui');
      if (this.latestHud) this.renderLeaderboard(this.latestHud);
    });

    this.q('#btn-launch').addEventListener('click', () => this.engine.skipPostcard());
    this.q('#btn-resume').addEventListener('click', () => this.engine.resume());
    this.q('#btn-restart').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.scoreSavedForRun = false;
      const h = this.latestHud;
      if (
        h.coopActive &&
        (h.mode === 'campaign' || h.mode === 'endless' || h.mode === 'boss_rush' || h.mode === 'practice')
      ) {
        this.engine.startCoopGame(h.mode, h.practiceConfig, { bossRushEx: h.bossRushEx });
      } else {
        this.engine.startGame(h.mode, h.practiceConfig, { bossRushEx: h.bossRushEx });
      }
    });
    this.q('#btn-pause-title').addEventListener('click', () => {
      this.closeAllModals();
      this.engine.returnToTitle();
    });
    this.q('#btn-continue-yes').addEventListener('click', () => this.engine.useContinue());
    this.q('#btn-continue-no').addEventListener('click', () => this.engine.giveUpContinue());

    this.q('#btn-end-retry').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.scoreSavedForRun = false;
      this.q('#ui-receipt-msg').classList.add('hidden');
      this.closeAllModals();
      const h = this.latestHud;
      if (
        h.coopActive &&
        (h.mode === 'campaign' || h.mode === 'endless' || h.mode === 'boss_rush' || h.mode === 'practice')
      ) {
        this.engine.startCoopGame(h.mode, h.practiceConfig, { bossRushEx: h.bossRushEx });
      } else {
        this.engine.startGame(h.mode, h.practiceConfig, { bossRushEx: h.bossRushEx });
      }
    });
    this.q('#btn-end-title').addEventListener('click', () => {
      this.q('#ui-receipt-msg').classList.add('hidden');
      this.closeAllModals();
      this.engine.returnToTitle();
    });
    this.q('#btn-save-score').addEventListener('click', () => this.commitWheelScore());

    // Keyboard navigation for F2 SERVICE/DIP menu, Options key capture & classic A–Z Wheel
    window.addEventListener('keydown', (e) => {
      if (e.code === 'F2' && !this.bindingAction) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (this.serviceOpen) this.closeServiceModal();
        else this.openServiceModal();
        return;
      }
      if (this.bindingAction && this.latestHud) {
        e.preventDefault();
        e.stopPropagation();
        if (e.code === 'Escape') {
          this.bindingAction = null;
          this.engine.setCapturingKey(false);
          this.renderKeybindGrid(this.latestHud);
          return;
        }
        const currentBindings =
          this.optionsKeyTab === 'p2' ? this.latestHud.p2KeyBindings : this.latestHud.keyBindings;
        const nextBindings = rebindKeyAction(currentBindings, this.bindingAction, e.code);
        const otherBindings =
          this.optionsKeyTab === 'p2' ? this.latestHud.keyBindings : this.latestHud.p2KeyBindings;
        const conflicts =
          this.optionsKeyTab === 'p2'
            ? findBindingConflicts(otherBindings, nextBindings)
            : findBindingConflicts(nextBindings, otherBindings);
        if (conflicts.length > 0) {
          this.keyConflictMsg = getDict(this.latestHud.lang).v20.keyConflictHint;
          window.clearTimeout(this.keyConflictTimer);
          this.keyConflictTimer = window.setTimeout(() => {
            this.keyConflictMsg = null;
            this.keyConflictTimer = 0;
            if (this.latestHud) this.renderKeybindGrid(this.latestHud);
          }, 2800);
        } else {
          this.keyConflictMsg = null;
          window.clearTimeout(this.keyConflictTimer);
          this.keyConflictTimer = 0;
        }
        this.bindingAction = null;
        this.engine.setCapturingKey(false);
        this.engine.audio.playSfx('ui');
        if (this.optionsKeyTab === 'p2') {
          this.engine.setP2KeyBindings(nextBindings);
        } else {
          this.engine.setKeyBindings(nextBindings);
        }
        return;
      }
      if (e.code === 'Escape' && this.isAnyModalOpen()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (this.receiptOpen) this.closeReceiptModal();
        else if (this.jukeboxOpen) this.closeJukeboxModal();
        else if (this.serviceOpen) this.closeServiceModal();
        else if (this.optionsOpen) this.closeOptionsModal();
        else if (this.galleryOpen && this.galleryTab === 'postcards' && this.previewArtId !== null) {
          this.previewArtId = null;
          this.lastGallerySig = '';
          this.engine.audio.playSfx('ui');
          if (this.latestHud) this.renderGalleryModal(this.latestHud);
        } else {
          this.closeAllModals();
          this.engine.audio.playSfx('ui');
          if (this.latestHud) this.renderHud(this.latestHud);
        }
        return;
      }
      if (this.galleryOpen && this.galleryTab === 'postcards' && this.previewArtId !== null) {
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault();
          this.stepGalleryArt(e.code === 'ArrowLeft' ? -1 : 1);
          return;
        }
      }
      const h = this.latestHud;
      if (!h || this.scoreSavedForRun || this.isAnyModalOpen() || h.mode === 'practice') return;
      if (h.state !== 'victory' && h.state !== 'gameover') return;
      const clearTimeMs = h.mode === 'boss_rush' && h.state === 'victory' ? h.runElapsedMs : undefined;
      if (!qualifiesForBoard(resolveBoardMode(h), h.score, clearTimeMs)) return;
      if (e.code === 'ArrowUp') {
        e.preventDefault();
        this.spinWheel(this.activeWheel, 1);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        this.spinWheel(this.activeWheel, -1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        this.activeWheel = (this.activeWheel + 2) % 3;
        this.engine.audio.playSfx('ui');
        this.refreshWheelDisplay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        this.activeWheel = (this.activeWheel + 1) % 3;
        this.engine.audio.playSfx('ui');
        this.refreshWheelDisplay();
      } else if (e.code === 'Enter') {
        e.preventDefault();
        this.commitWheelScore();
      }
    });
  }

  private renderHud(h: HudSnapshot): void {
    const dict = getDict(h.lang);
    const stageCopy =
      h.loop === 2 || h.tlbActive
        ? dict.v20.returnStages[h.returnStageIndex]
        : dict.stages[Math.min(3, h.stageIndex)];

    // Marquee Header
    this.setText('#ui-brand-title', dict.brand.title);
    this.setText('#ui-brand-sub', h.lang === 'zh' ? dict.brand.zhSub : dict.brand.enSub);
    this.setText('#btn-lang', dict.nav.langToggle);
    const ctrlSig = `${h.lang}:${h.controlMode}:${h.controlModeLocked ? 1 : 0}`;
    if (this.lastCtrlBtnSig !== ctrlSig) {
      this.lastCtrlBtnSig = ctrlSig;
      const ctrlBtn = this.q<HTMLButtonElement>('#btn-ctrl');
      ctrlBtn.disabled = h.controlModeLocked;
      ctrlBtn.classList.toggle('locked-2p', h.controlModeLocked);
      ctrlBtn.title = h.controlModeLocked ? dict.v20.ctrlLocked2pHint : '';
      if (h.controlModeLocked) {
        ctrlBtn.innerHTML = `${lockIconSvg()}<span>${dict.nav.kbMode}</span>`;
      } else {
        ctrlBtn.textContent = h.controlMode === 'keyboard' ? dict.nav.kbMode : dict.nav.mouseMode;
      }
    }
    this.setText('#btn-crt', dict.nav.crt);
    this.q('#btn-crt').classList.toggle('active', h.crt);
    this.setText('#btn-opt', dict.nav.options);
    this.q('#btn-opt').classList.toggle('active', this.optionsOpen);
    const padPill = this.q('#ui-pad-pill');
    if (padPill.textContent !== dict.nav.padReady) padPill.textContent = dict.nav.padReady;
    padPill.classList.toggle('connected', h.gamepadConnected);
    this.setText('#btn-touch-focus', dict.options.touchFocus);
    this.setText(
      '#btn-touch-form',
      `${dict.options.touchForm}: ${h.formation === 'wide' ? dict.hud.wide : dict.hud.focus}`,
    );
    const tdBtn = this.q<HTMLButtonElement>('#btn-touch-dash');
    if (tdBtn.textContent !== dict.options.touchDash) tdBtn.textContent = dict.options.touchDash;
    tdBtn.classList.toggle('ready', h.fizz >= 30);
    const tsBtn = this.q<HTMLButtonElement>('#btn-touch-super');
    if (tsBtn.textContent !== dict.options.touchSuper) tsBtn.textContent = dict.options.touchSuper;
    tsBtn.classList.toggle('ready', h.fizz >= 100);
    if (this.lastMutedIcon !== h.muted) {
      this.lastMutedIcon = h.muted;
      this.q('#btn-mute').innerHTML = speakerIconSvg(h.muted);
    }
    this.setText('#ui-vol-label', dict.nav.volume);
    const volStr = String(Math.round(h.volume * 100));
    const volInput = this.q<HTMLInputElement>('#input-vol');
    if (volInput.value !== volStr) volInput.value = volStr;
    const pauseBtn = this.q<HTMLButtonElement>('#btn-pause');
    const pauseTxt = h.state === 'paused' ? dict.nav.resume : dict.nav.pause;
    if (pauseBtn.textContent !== pauseTxt) pauseBtn.textContent = pauseTxt;
    pauseBtn.disabled =
      h.attractDemo ||
      h.replayPlaying ||
      (h.state !== 'playing' && h.state !== 'warning' && h.state !== 'paused');
    const frameEl = this.q('#ui-stage-frame');
    const nextFrameClass = `stage-frame filter-${h.dip.visualFilter}`;
    if (frameEl.className !== nextFrameClass) frameEl.className = nextFrameClass;
    const shellEl = this.root.querySelector<HTMLElement>('.app-shell');
    if (shellEl) {
      const nextShellClass = `app-shell theme-${h.cabinetTheme}${h.touchDetected ? ' touch-active' : ''}`;
      if (shellEl.className !== nextShellClass) shellEl.className = nextShellClass;
    }

    // Coin-slot hardware deck buttons
    this.setText('#ui-coin-label', dict.v20.coinDeckBtn);
    this.setText('#ui-credit-label', dict.arcade.credit);
    this.setText('#ui-credit-val', String(h.credits).padStart(2, '0'));
    const dipBtn = this.q('#btn-dip-screw');
    const dipTitle = `${dict.v12.serviceBtn} [F2]`;
    if (dipBtn.title !== dipTitle) dipBtn.title = dipTitle;
    const btn1p = this.q<HTMLButtonElement>('#btn-deck-start');
    const p1DownInRun = h.coopActive && !h.p1Alive && (h.state === 'playing' || h.state === 'warning');
    const btn1pTxt = p1DownInRun ? dict.v20.revive1pBtn : dict.v20.start1pBtn;
    if (btn1p.textContent !== btn1pTxt) btn1p.textContent = btn1pTxt;
    btn1p.classList.toggle('revive-pulse', p1DownInRun);
    const btn2p = this.q<HTMLButtonElement>('#btn-deck-start-2p');
    const soloLockedRun =
      ((h.mode === 'daily' || h.mode === 'caravan') && h.state !== 'title') || h.replayPlaying;
    const p2DownInRun = Boolean(
      h.coopActive && h.p2 && !h.p2.alive && (h.state === 'playing' || h.state === 'warning'),
    );
    const p2AliveInRun = Boolean(h.coopActive && h.p2?.alive);
    btn2p.disabled = soloLockedRun;
    btn2p.classList.toggle('solo-disabled', soloLockedRun);
    btn2p.classList.toggle('revive-pulse', p2DownInRun && !soloLockedRun);
    btn2p.classList.toggle('active', p2AliveInRun && !soloLockedRun);
    const btn2pTxt = soloLockedRun
      ? dict.v20.soloOnlyBadge
      : p2DownInRun
        ? dict.v20.revive2pBtn
        : p2AliveInRun
          ? dict.v20.coopActiveBtn
          : dict.v20.start2pBtn || '2P START';
    if (btn2p.textContent !== btn2pTxt) btn2p.textContent = btn2pTxt;

    // Left Cockpit Stickers
    const isReturn = h.loop === 2;
    this.setText('#ui-ly-heading', dict.hud.ly);
    const retBadge = this.q('#ui-return-badge');
    retBadge.classList.toggle('hidden', !isReturn);
    if (isReturn) retBadge.textContent = dict.v20.returnBadge;
    this.q('#ui-ly-card').classList.toggle('is-return', isReturn);
    this.setText(
      '#ui-stage-code',
      h.mode === 'endless'
        ? h.lang === 'zh'
          ? `无限 · L${h.endlessLoop + 1}`
          : `LOOP · L${h.endlessLoop + 1}`
        : h.mode === 'boss_rush'
          ? `${h.bossRushEx ? (h.lang === 'zh' ? '首领EX' : 'BR EX') : h.lang === 'zh' ? '首领战' : 'BR'} ${h.bossRushStep + 1}/${h.bossRushTotal}`
          : h.mode === 'caravan'
            ? h.lang === 'zh'
              ? '2分钟赛'
              : '2-MIN'
            : h.mode === 'daily'
              ? `${h.lang === 'zh' ? '每日' : 'DAILY'} ${h.dailyDate.slice(5)}`
              : h.mode === 'practice'
                ? `${h.lang === 'zh' ? '练习' : 'PRC'} · ${h.tlbActive ? 'TLB Ω' : `ST-${h.stageIndex + 1}`}`
                : stageCopy.code,
    );
    this.setText('#ui-ly-val', h.ly.toFixed(2));
    const stageBarPct = `${Math.round(h.stageProgress * 100)}%`;
    if (this.lastStageBarPct !== stageBarPct) {
      this.lastStageBarPct = stageBarPct;
      this.q('#ui-stage-bar').style.width = stageBarPct;
    }

    const isCoopDual = Boolean(h.coopActive && h.p2);
    const formatDownOrPct = (progress: number): string =>
      progress > 0.02 ? `${Math.round(Math.min(1, progress) * 100)}%` : dict.v20.statusDown;
    this.setText('#ui-ice-heading', dict.hud.ice);
    this.setText('#ui-ice-num', isCoopDual ? '1P / 2P' : `${h.ice} / ${h.maxIce}`);
    this.q('#ui-ice-row').classList.toggle('is-coop', isCoopDual);
    this.q('#ui-p2-ice-row').classList.toggle('is-coop', isCoopDual);
    for (let idx = 0; idx < this.iceCubes.length; idx++) {
      this.iceCubes[idx].classList.toggle('hidden', idx >= h.maxIce);
      this.iceCubes[idx].classList.toggle('filled', h.p1Alive && idx < h.ice);
    }
    this.q('#ui-p1-ice-tag').classList.toggle('hidden', !isCoopDual);
    this.q('#ui-p1-ice-num').classList.toggle('hidden', !isCoopDual);
    this.q('#ui-p2-ice-wrap').classList.toggle('hidden', !isCoopDual);
    if (isCoopDual && h.p2) {
      this.setText(
        '#ui-p1-ice-num',
        h.p1Alive ? `${h.ice}/${h.maxIce}` : formatDownOrPct(h.p1RescueProgress),
      );
      for (let idx = 0; idx < this.p2IceCubes.length; idx++) {
        this.p2IceCubes[idx].classList.toggle('hidden', idx >= h.p2.maxIce);
        this.p2IceCubes[idx].classList.toggle('filled', h.p2.alive && idx < h.p2.ice);
      }
      this.setText(
        '#ui-p2-ice-num',
        h.p2.alive ? `${h.p2.ice}/${h.p2.maxIce}` : formatDownOrPct(h.p2.rescueProgress),
      );
    }

    const maxHeat = Math.max(h.p1Alive ? h.heat : 0, isCoopDual && h.p2?.alive ? h.p2.heat : 0);
    this.setText('#ui-heat-label', dict.hud.heat);
    this.setText(
      '#ui-heat-state',
      h.heatwaveActive || maxHeat > 50 ? dict.hud.heatWarn : dict.hud.coolOk,
    );
    this.q('#ui-thermal-row').classList.toggle('warn', h.heatwaveActive || maxHeat > 50);
    const heatBarPct = `${Math.round(maxHeat)}%`;
    if (this.lastHeatBarPct !== heatBarPct) {
      this.lastHeatBarPct = heatBarPct;
      this.q('#ui-heat-bar').style.width = heatBarPct;
    }

    this.setText('#ui-fizz-heading', dict.hud.fizz);
    const p1FizzTxt = h.p1Alive ? `${Math.round(h.fizz)}%` : formatDownOrPct(h.p1RescueProgress);
    this.setText('#ui-fizz-pct', isCoopDual ? '1P / 2P' : p1FizzTxt);
    const fizzBarEl = this.q('#ui-fizz-bar');
    const fizzBarPct = `${
      h.p1Alive ? Math.round(h.fizz) : Math.round(Math.min(1, h.p1RescueProgress) * 100)
    }%`;
    if (this.lastFizzBarPct !== fizzBarPct) {
      this.lastFizzBarPct = fizzBarPct;
      fizzBarEl.style.width = fizzBarPct;
    }
    const p1Rescuing = !h.p1Alive && h.p1RescueProgress > 0.02;
    const p1Downed = !h.p1Alive && !p1Rescuing;
    fizzBarEl.classList.toggle('rescuing', p1Rescuing);
    fizzBarEl.classList.toggle('downed', p1Downed);
    this.q('#ui-p1-fizz-tag').classList.toggle('hidden', !isCoopDual);
    this.q('#ui-p1-fizz-pct').classList.toggle('hidden', !isCoopDual);
    this.q('#ui-p2-fizz-wrap').classList.toggle('hidden', !isCoopDual);
    if (isCoopDual && h.p2) {
      this.setText('#ui-p1-fizz-pct', p1FizzTxt);
      const p2FizzBarEl = this.q('#ui-p2-fizz-bar');
      const p2FizzBarPct = `${
        h.p2.alive ? Math.round(h.p2.fizz) : Math.round(Math.min(1, h.p2.rescueProgress) * 100)
      }%`;
      if (this.lastP2FizzBarPct !== p2FizzBarPct) {
        this.lastP2FizzBarPct = p2FizzBarPct;
        p2FizzBarEl.style.width = p2FizzBarPct;
      }
      const p2Rescuing = !h.p2.alive && h.p2.rescueProgress > 0.02;
      const p2Downed = !h.p2.alive && !p2Rescuing;
      p2FizzBarEl.classList.toggle('rescuing', p2Rescuing);
      p2FizzBarEl.classList.toggle('downed', p2Downed);
      this.setText(
        '#ui-p2-fizz-pct',
        h.p2.alive ? `${Math.round(h.p2.fizz)}%` : formatDownOrPct(h.p2.rescueProgress),
      );
    }
    this.setText(
      '#ui-dash-hint',
      isCoopDual
        ? `1P:${formatKeyCode(h.keyBindings.dash)} 2P:${formatKeyCode(h.p2KeyBindings.dash)}`
        : `${formatKeyCode(h.keyBindings.dash)} ${dict.options.touchDash}`,
    );
    this.setText(
      '#ui-ipo-hint',
      isCoopDual
        ? `1P:${formatKeyCode(h.keyBindings.super)} 2P:${formatKeyCode(h.p2KeyBindings.super)}`
        : `${formatKeyCode(h.keyBindings.super)} ${h.lang === 'zh' ? '大招' : 'SUPER'}`,
    );
    const ipoBtn = this.q<HTMLButtonElement>('#btn-ipo');
    const tagReady = Boolean(isCoopDual && h.tagSuperReady);
    ipoBtn.classList.toggle('tag-ready', tagReady);
    let ipoTxt: string;
    if (isCoopDual && h.p2) {
      const p1Ready = h.p1Alive && h.fizz >= 100;
      const p2Ready = h.p2.alive && h.p2.fizz >= 100;
      ipoBtn.disabled =
        (!tagReady && !p1Ready && !p2Ready) ||
        (h.state !== 'playing' && h.state !== 'warning') ||
        h.attractDemo;
      ipoTxt = tagReady
        ? dict.v20.tagSuperReady
        : p1Ready
          ? `1P ${dict.hud.fizzReady}`
          : p2Ready
            ? `2P ${dict.hud.fizzReady}`
            : `1P ${Math.round(h.fizz)}% · 2P ${Math.round(h.p2.fizz)}%`;
    } else {
      ipoBtn.disabled =
        !h.p1Alive ||
        (!tagReady && h.fizz < 100) ||
        (h.state !== 'playing' && h.state !== 'warning') ||
        h.attractDemo;
      ipoTxt = tagReady
        ? dict.v20.tagSuperReady
        : h.fizz >= 100
          ? dict.hud.fizzReady
          : `${dict.hud.fizz} ${Math.round(h.fizz)}%`;
    }
    if (ipoBtn.textContent !== ipoTxt) ipoBtn.textContent = ipoTxt;

    // Crew Deck
    this.setText('#ui-crew-heading', dict.hud.crewDeck);
    const pill = this.q('#ui-formation-pill');
    let pillTxt: string;
    if (isCoopDual && h.p2) {
      const f1 =
        h.lang === 'zh'
          ? h.formation === 'wide'
            ? '广'
            : '聚'
          : h.formation === 'wide'
            ? 'W'
            : 'F';
      const f2 =
        h.lang === 'zh'
          ? h.p2.formation === 'wide'
            ? '广'
            : '聚'
          : h.p2.formation === 'wide'
            ? 'W'
            : 'F';
      pillTxt = h.lang === 'zh' ? `1P${f1}·2P${f2}` : `1P:${f1} 2P:${f2}`;
      pill.title = `1P: ${h.formation === 'wide' ? dict.hud.wide : dict.hud.focus} · 2P: ${h.p2.formation === 'wide' ? dict.hud.wide : dict.hud.focus}`;
    } else {
      pillTxt = h.formation === 'wide' ? dict.hud.wide : dict.hud.focus;
      pill.title = '';
    }
    if (pill.textContent !== pillTxt) pill.textContent = pillTxt;
    pill.classList.toggle('focus', h.formation === 'focus');

    const activeSquad = this.resolveCrewDeckOrder(h);
    this.buildCrewDeck(activeSquad);

    for (const cid of activeSquad) {
      const refs = this.crewCardEls.get(cid);
      if (!refs) continue;
      const p1Owns = h.crew.includes(cid);
      const p2Owns = Boolean(isCoopDual && h.p2?.crew.includes(cid));
      const unlocked = p1Owns || p2Owns;
      refs.card.classList.toggle('active', unlocked);
      refs.card.classList.toggle('locked', !unlocked);
      if (refs.ownerEl) {
        if (isCoopDual && unlocked && (h.p1Alive || h.p2?.alive)) {
          const ownerTag = p2Owns ? '2P' : '1P';
          const nextOwnerCls = `crew-owner-pill ${p2Owns ? 'owner-2p' : 'owner-1p'}`;
          if (refs.ownerEl.textContent !== ownerTag) refs.ownerEl.textContent = ownerTag;
          if (refs.ownerEl.className !== nextOwnerCls) refs.ownerEl.className = nextOwnerCls;
        } else if (refs.ownerEl.className !== 'crew-owner-pill hidden') {
          refs.ownerEl.className = 'crew-owner-pill hidden';
        }
      }
      const nextName = dict.crew[cid].name;
      const nextWeapon = unlocked ? dict.crew[cid].weapon : dict.hud.locked;
      if (refs.nameEl && refs.nameEl.textContent !== nextName) refs.nameEl.textContent = nextName;
      if (refs.weaponEl && refs.weaponEl.textContent !== nextWeapon) {
        refs.weaponEl.textContent = nextWeapon;
      }
    }

    const showCoopControls = h.coopActive || (h.state === 'title' && h.preferredPlayers === 2);
    const bindKeySig = `${h.lang}:${showCoopControls ? 2 : 1}:${h.mode}:${Object.values(h.keyBindings).join(',')}:${Object.values(h.p2KeyBindings).join(',')}`;
    if (this.lastControlsLang !== bindKeySig) {
      this.lastControlsLang = bindKeySig;
      this.q('#ui-controls-heading').textContent = dict.hud.controlsTitle;
      const kb = h.keyBindings;
      const kb2 = h.p2KeyBindings;
      const ctrlList = this.q('#ui-controls-list');
      if (!showCoopControls) {
        const ctrlRows = [
          {
            key: `${formatKeyCode(kb.up)}/${formatKeyCode(kb.left)}/${formatKeyCode(kb.down)}/${formatKeyCode(kb.right)}`,
            desc: dict.controls[0]?.desc ?? 'Move',
          },
          { key: formatKeyCode(kb.focus), desc: dict.controls[1]?.desc ?? 'Focus' },
          { key: formatKeyCode(kb.formation), desc: dict.controls[2]?.desc ?? 'Formation' },
          { key: formatKeyCode(kb.dash), desc: dict.controls[3]?.desc ?? 'Dash' },
          { key: formatKeyCode(kb.super), desc: dict.controls[4]?.desc ?? 'Super' },
          { key: formatKeyCode(kb.pause), desc: dict.controls[5]?.desc ?? 'Pause' },
        ];
        const showDropInTip = h.mode !== 'daily' && h.mode !== 'caravan';
        ctrlList.innerHTML =
          ctrlRows
            .map(
              (c) => `<div class="control-row"><span class="kbd-badge">${c.key}</span><span>${c.desc}</span></div>`,
            )
            .join('') +
          (showDropInTip ? `<div class="control-tip-row">${dict.v20.coopDropInTip}</div>` : '');
      } else {
        const actLabel = h.lang === 'zh' ? '操作' : 'ACT';
        const actMove = h.lang === 'zh' ? '移动' : 'MOVE';
        const actFocus = dict.options.touchFocus;
        const actForm = dict.options.touchForm;
        const actDash = dict.options.touchDash;
        const actSuper = h.lang === 'zh' ? '大招' : 'SUPER';
        const coopRows = [
          {
            act: actMove,
            p1: `${formatKeyCode(kb.up)}/${formatKeyCode(kb.left)}/${formatKeyCode(kb.down)}/${formatKeyCode(kb.right)}`,
            p2: `${formatKeyCode(kb2.up)}/${formatKeyCode(kb2.left)}/${formatKeyCode(kb2.down)}/${formatKeyCode(kb2.right)}`,
          },
          { act: actFocus, p1: formatKeyCode(kb.focus), p2: formatKeyCode(kb2.focus) },
          { act: actForm, p1: formatKeyCode(kb.formation), p2: formatKeyCode(kb2.formation) },
          { act: actDash, p1: formatKeyCode(kb.dash), p2: formatKeyCode(kb2.dash) },
          { act: actSuper, p1: formatKeyCode(kb.super), p2: formatKeyCode(kb2.super) },
        ];
        ctrlList.innerHTML = `
          <div class="controls-coop-grid">
            <span class="coop-grid-hdr">${actLabel}</span>
            <span class="coop-grid-hdr p1">1P</span>
            <span class="coop-grid-hdr p2">2P</span>
            ${coopRows
              .map(
                (r) =>
                  `<span class="coop-grid-act">${r.act}</span><span class="kbd-badge">${r.p1}</span><span class="kbd-badge p2">${r.p2}</span>`,
              )
              .join('')}
          </div>
          <div class="control-tip-stack">
            <div class="control-tip-line">${dict.v20.coopTipRescue}</div>
            <div class="control-tip-line">${dict.v20.coopTipTagSuper}</div>
          </div>
        `;
      }
    }

    // Right Bay: Comms CRT & Arches / Medal / Oscilloscope
    this.setText('#ui-comms-heading', dict.hud.comms);
    const speaker: SpeakerId = h.dialogue ? h.dialogue.speaker : 'umiusi';
    const portraitUrl = this.art.getUrl(speakerToArtId(speaker));
    const commsImg = this.q<HTMLImageElement>('#img-comms-portrait');
    if (commsImg.src !== portraitUrl) commsImg.src = portraitUrl;
    const speakerProfile =
      speaker === 'slug-boss'
        ? { name: stageCopy.bossName, tag: stageCopy.bossTitle }
        : speaker === 'tlb-chairman'
          ? { name: dict.v20.returnStages[3].bossName, tag: dict.v20.returnStages[3].bossTitle }
          : speaker === 'p2-slug'
            ? {
                name: h.lang === 'zh' ? '珊瑚副船长' : 'Coral Co-Captain',
                tag: dict.v20.coopJoinedBanner,
              }
            : dict.crew[speaker];
    this.setText('#ui-comms-speaker', speakerProfile.name);
    this.setText('#ui-comms-role', speakerProfile.tag);
    this.setText('#ui-comms-text', h.dialogue ? h.dialogue.text : dict.brand.tagline);

    this.setText('#ui-arches-heading', dict.hud.arches);
    this.setText(
      '#ui-weapon-lv',
      isCoopDual && h.p2
        ? `LV 1P:${h.weaponLv}·2P:${h.p2.weaponLv}`
        : `${dict.hud.weaponLv} ${h.weaponLv}`,
    );
    this.setText('#ui-arches-val', String(h.arches));
    this.setText('#ui-medal-label', dict.hud.fryMedal);
    const medalVal = MEDAL_VALUES[h.medalStep] ?? 5000;
    this.setText(
      '#ui-medal-val',
      h.medalStep === MEDAL_VALUES.length - 1 ? `${medalVal} ${dict.arcade.medalMax}` : `${medalVal}`,
    );

    this.setText('#ui-ipo-heading', dict.hud.ipoChart);
    const oscBtn = this.q('#btn-osc-mode');
    const oscTxt = this.oscMode === 'combo' ? dict.v12.oscCombo : dict.v12.oscAudio;
    if (oscBtn.textContent !== oscTxt) oscBtn.textContent = oscTxt;
    oscBtn.classList.toggle('active', this.oscMode === 'audio');
    this.setText('#ui-ipo-mult', `x${h.multiplier.toFixed(1)}`);
    if (this.oscMode === 'combo') {
      const oscSig = `${h.multiplier.toFixed(2)}:${h.comboHistory.join(',')}`;
      if (this.lastOscSig !== oscSig) {
        this.lastOscSig = oscSig;
        this.drawOscilloscope(h.comboHistory, h.multiplier);
      }
    } else {
      this.lastOscSig = '';
    }

    // Overlays
    if (h.state === 'title') this.lastPostcardStage = -1;
    const showTitle = h.state === 'title' && !this.isAnyModalOpen() && !h.attractDemo;
    this.q('#ov-title').classList.toggle('hidden', !showTitle);
    if (showTitle) {
      this.q('#ui-title-sub').textContent = h.lang === 'zh' ? dict.brand.zhSub : dict.brand.enSub;
      this.q('#ui-title-tagline').textContent = dict.brand.tagline;
      const isTitle2p = h.preferredPlayers === 2;
      const title1pBtn = this.q('#btn-title-1p');
      const title2pBtn = this.q('#btn-title-2p');
      title1pBtn.textContent = dict.v20.players1p;
      title2pBtn.textContent = dict.v20.players2p;
      title1pBtn.classList.toggle('active', !isTitle2p);
      title2pBtn.classList.toggle('active', isTitle2p);
      this.q('#ui-push-start').textContent = isTitle2p ? dict.v20.pushStartCoop : dict.arcade.pushStart;
      this.q('#ui-btn-campaign-label').textContent = isTitle2p
        ? dict.v20.titleStartCoop
        : dict.title.startCampaign;
      this.q('#btn-start-campaign').classList.toggle('coop-selected', isTitle2p);
      const badgeEl = this.q('#ui-active-chassis-badge');
      const p2BadgeEl = this.q('#ui-active-p2-chassis-badge');
      if (isTitle2p) {
        badgeEl.textContent = `1P:${dict.v15.chassisNames[h.chassis]}`;
        badgeEl.className = `chassis-chip ${h.chassis} p1-chip`;
        p2BadgeEl.textContent = `2P:${dict.v15.chassisNames[h.p2Chassis]}`;
        p2BadgeEl.className = `chassis-chip ${h.p2Chassis} p2-chip`;
      } else {
        badgeEl.textContent = dict.v15.chassisNames[h.chassis];
        badgeEl.className = `chassis-chip ${h.chassis}`;
        p2BadgeEl.className = `chassis-chip ${h.p2Chassis} hidden`;
      }
      const dailyCfg = getDailyConfig();
      this.q('#ui-btn-modes-label').textContent = dict.title.modesBtn;
      this.q('#ui-modes-daily-chip').textContent = `${dict.v15.modeDaily} ${dailyCfg.dateKey.slice(5)}`;
      this.q('#btn-leaderboard').textContent = dict.title.leaderboard;
      this.q('#btn-open-gallery').textContent = `${dict.v15.galleryBtn} ${h.trophiesUnlocked}/${h.trophiesTotal}`;
      this.q('#btn-open-jukebox').textContent = dict.v12.soundTestBtn;
    }

    // Stage Intro Postcard
    this.q('#ov-intro').classList.toggle('hidden', h.state !== 'stage_intro');
    if (h.state === 'stage_intro') {
      const postcardKey =
        h.loop * 100 + (h.loop === 2 ? h.returnStageIndex : h.stageIndex) + (h.tlbActive ? 10 : 0);
      if (this.lastPostcardStage !== postcardKey) {
        this.lastPostcardStage = postcardKey;
        const cardId: ArtId =
          h.stageIndex === 0
            ? 'card-stage1'
            : h.stageIndex === 1
              ? 'card-stage2'
              : h.stageIndex === 2
                ? 'card-stage3'
                : 'card-stage4';
        this.q<HTMLImageElement>('#img-intro-card').src = this.art.getUrl(cardId);
      }
      const showLoop2Badge = h.loop === 2 && h.loop2IntroBanner;
      const loop2Badge = this.q('#ui-intro-loop2');
      loop2Badge.classList.toggle('hidden', !showLoop2Badge);
      if (showLoop2Badge) loop2Badge.textContent = dict.v20.loop2Label;
      this.q('#ui-intro-code').textContent = `${stageCopy.code} · ${stageCopy.lyRange}`;
      this.q('#ui-intro-name').textContent = stageCopy.name;
      this.q('#ui-intro-blurb').textContent = stageCopy.blurb;
      this.q('#btn-launch').textContent = dict.overlays.launchBtn;
      this.q('#ui-skip-hint').textContent = dict.overlays.skipHint;
    }

    // IPO Cut-in
    const showCutin = h.state === 'cutin';
    this.q('#ov-cutin').classList.toggle('hidden', !showCutin);
    if (showCutin) {
      const isTagSuper = Boolean(h.tagSuperActive);
      const cutImgUrl = this.art.getUrl(isTagSuper ? 'cutin-tag-ipo' : 'cutin-ipo');
      const cutImg = this.q<HTMLImageElement>('#img-cutin');
      if (cutImg.src !== cutImgUrl) cutImg.src = cutImgUrl;
      const cutKey = `${h.dialogue?.id ?? 0}:${isTagSuper ? 'tag' : 'solo'}`;
      if (this.lastCutinKey !== cutKey) {
        this.lastCutinKey = cutKey;
        const strip = this.q('#ov-cutin .cutin-strip');
        strip.style.animation = 'none';
        void strip.offsetWidth;
        strip.style.animation = '';
      }
      this.q('#ui-cutin-caption').textContent = isTagSuper
        ? dict.dialogues.coop_tag_ipo.text
        : dict.dialogues.ipo_cast.text;
    }

    // Pause
    const showPause =
      h.state === 'paused' && !h.attractDemo && !h.replayPlaying && !this.isAnyModalOpen();
    this.q('#ov-pause').classList.toggle('hidden', !showPause);
    if (showPause) {
      const pauseCoopBadge = this.q('#ui-pause-coop');
      pauseCoopBadge.classList.toggle('hidden', !h.coopActive);
      if (h.coopActive) pauseCoopBadge.textContent = dict.v20.players2p;
      this.q('#ui-pause-title').textContent = dict.overlays.pausedTitle;
      this.q('#btn-resume').textContent = dict.overlays.resumeBtn;
      this.q('#btn-restart').textContent = dict.overlays.restartBtn;
      this.q('#btn-pause-title').textContent = dict.overlays.titleBtn;
    }

    // Continue
    const showContinue = h.state === 'continue';
    this.q('#ov-continue').classList.toggle('hidden', !showContinue);
    if (showContinue) {
      this.q('#ui-cont-title').textContent = dict.overlays.continueTitle;
      this.q('#ui-cont-timer').textContent = String(h.continueTimer);
      const contBase = h.coopActive ? dict.v20.continuePromptCoop : dict.overlays.continuePrompt;
      const contBadge =
        h.continuesLeft < 0
          ? h.continuesUsed > 0
            ? h.lang === 'zh'
              ? `${dict.v20.unlimitedContinuesTag} · ${dict.v20.continuesUsedTag} ${h.continuesUsed} 次`
              : `${dict.v20.unlimitedContinuesTag} · ${dict.v20.continuesUsedTag} ${h.continuesUsed}`
            : dict.v20.unlimitedContinuesTag
          : String(h.continuesLeft);
      this.q('#ui-cont-prompt').textContent = `${contBase} (${contBadge})`;
      this.q('#btn-continue-yes').textContent = dict.overlays.continueBtn;
      this.q('#btn-continue-no').textContent = dict.overlays.giveUpBtn;
    }

    // Pack B: Ticking Stage Clear Tally Board
    this.q('#ov-clear').classList.toggle('hidden', h.state !== 'stage_clear');
    if (h.state === 'stage_clear' && h.tally) {
      const r = h.tally.shownRatio;
      this.q('#ui-clear-stamp').textContent = dict.overlays.stageClearStamp;
      this.q('#ui-clear-stage').textContent = stageCopy.name;
      this.q('#lbl-tally-stage').textContent = dict.arcade.tallyStage;
      this.q('#val-tally-stage').textContent = `+${Math.round(h.tally.stageBonus * r)}`;
      this.q('#lbl-tally-arch').textContent = dict.arcade.tallyArch;
      this.q('#val-tally-arch').textContent = `+${Math.round(h.tally.archBonus * r)}`;
      this.q('#lbl-tally-ice').textContent = dict.arcade.tallyIce;
      this.q('#val-tally-ice').textContent = `+${Math.round(h.tally.iceBonus * r)}`;
      this.q('#lbl-tally-nomiss').textContent = dict.arcade.tallyNoMiss;
      this.q('#val-tally-nomiss').textContent = `+${Math.round(h.tally.noMissBonus * r)}`;
      this.q('#lbl-tally-total').textContent = dict.arcade.tallyTotal;
      this.q('#val-tally-total').textContent = `+${Math.round(h.tally.totalBonus * r)}`;
      const gradeEl = this.q('#ui-clear-grade');
      gradeEl.classList.toggle('hidden', !h.tally.stamped);
      gradeEl.className = `rank-stamp grade-${h.tally.grade.toLowerCase()}${h.tally.stamped ? '' : ' hidden'}`;
      gradeEl.textContent = h.tally.grade;
    }

    // End (Victory / Game Over) + A–Z Wheel Name Entry
    const isEnd = h.state === 'victory' || h.state === 'gameover';
    this.q('#ov-end').classList.toggle(
      'hidden',
      !isEnd ||
        this.leaderboardOpen ||
        this.receiptOpen ||
        this.optionsOpen ||
        this.serviceOpen ||
        this.jukeboxOpen,
    );
    if (isEnd) {
      const win = h.state === 'victory';
      const trueWin = win && h.tlbDefeated;
      this.q('#ui-end-title').textContent = trueWin
        ? dict.v20.trueVictoryTitle
        : win
          ? dict.overlays.victoryTitle
          : dict.overlays.gameOverTitle;
      this.q('#ui-end-sub').textContent = trueWin
        ? dict.v20.trueVictorySub
        : win
          ? dict.overlays.victorySub
          : dict.overlays.gameOverSub;
      const endImg = this.q<HTMLImageElement>('#img-ending');
      endImg.classList.toggle('hidden', !win);
      if (win) {
        const endArtUrl = this.art.getUrl(trueWin ? 'ending-true-return' : 'ending-victory');
        if (endImg.src !== endArtUrl) endImg.src = endArtUrl;
      }
      this.q('#ui-onecc-badge').classList.toggle('hidden', !(win && h.oneCC));
      this.q('#ui-onecc-badge').textContent = dict.overlays.oneCCBadge;
      const allClearBadgeEl = this.q('#ui-allclear-badge');
      const showAllClear = win && Boolean(h.allClearBadge);
      allClearBadgeEl.classList.toggle('hidden', !showAllClear);
      if (showAllClear) {
        allClearBadgeEl.textContent =
          h.allClearBadge === '2-ALL★'
            ? dict.v20.allClearTrue
            : h.allClearBadge === '2-ALL'
              ? dict.v20.allClear2
              : dict.v20.allClear1;
        allClearBadgeEl.classList.toggle('true-clear', h.allClearBadge === '2-ALL★');
      }
      this.q('#lbl-end-score').textContent = dict.overlays.finalScore;
      this.q('#val-end-score').textContent = String(h.score);
      this.q('#lbl-end-arches').textContent = dict.overlays.archesClaimed;
      this.q('#val-end-arches').textContent = String(h.arches);
      this.q('#lbl-end-rank').textContent = dict.overlays.rankLabel;
      const rankStamp = this.q('#val-end-rank-letter');
      rankStamp.className = `rank-stamp xs grade-${h.rank.toLowerCase()}${h.rank === 'SSS' ? ' is-sss' : ''}`;
      rankStamp.textContent = h.rank;
      this.q('#val-end-rank-title').textContent = dict.ranks[h.rank];
      const coopSplitEl = this.q('#ui-end-coop-split');
      coopSplitEl.classList.toggle('hidden', !h.coopActive);
      if (h.coopActive) {
        this.q('#lbl-end-p1').textContent = `1P · ${dict.v15.chassisNames[h.chassis]}`;
        this.q('#val-end-p1-score').textContent = h.p1Score.toLocaleString();
        this.q('#lbl-end-p2').textContent = `2P · ${dict.v15.chassisNames[h.p2Chassis]}`;
        this.q('#val-end-p2-score').textContent = h.p2Score.toLocaleString();
      }
      const clearTimeMs = h.mode === 'boss_rush' && win ? h.runElapsedMs : undefined;
      const canSave =
        h.mode !== 'practice' &&
        !this.scoreSavedForRun &&
        qualifiesForBoard(resolveBoardMode(h), h.score, clearTimeMs);
      this.q('#ov-end .end-card').classList.toggle('has-wheel', canSave);
      this.q('#ui-wheel-box').classList.toggle('hidden', !canSave);
      if (canSave) {
        this.q('#ui-wheel-title').textContent = h.coopActive
          ? dict.v20.nameEntryCoopTitle
          : dict.arcade.nameEntryTitle;
        this.q('#ui-wheel-hint').textContent = dict.arcade.nameEntryHint;
        this.q('#btn-save-score').textContent = dict.arcade.confirmBtn;
        this.refreshWheelDisplay();
      }
      this.q('#ui-practice-end-hint').classList.toggle('hidden', h.mode !== 'practice');
      this.q('#ui-practice-end-hint').textContent = dict.v12.practiceNoRankHint;
      this.q('#ui-saved-msg').classList.toggle('hidden', !this.scoreSavedForRun);
      this.q('#ui-saved-msg').textContent = dict.overlays.savedMsg;
      this.q('#btn-receipt').textContent = dict.options.receiptBtn;
      const hasReplay = Boolean(h.lastReplayCode) && h.mode !== 'practice';
      this.q('#btn-copy-replay').classList.toggle('hidden', !hasReplay);
      this.q('#btn-copy-replay').textContent = dict.v15.copyReplayBtn;
      this.q('#btn-set-demo').classList.toggle('hidden', !hasReplay);
      this.q('#btn-set-demo').textContent = dict.v15.setDemoBtn;
      this.q('#btn-end-retry').textContent = dict.overlays.restartBtn;
      this.q('#btn-end-title').textContent = dict.overlays.titleBtn;
    }

    this.q('#ov-receipt').classList.toggle('hidden', !this.receiptOpen);
    if (this.receiptOpen) {
      if (this.pendingReceiptData && this.pendingReceiptData.lang !== h.lang) {
        const next = this.buildCurrentReceiptData();
        if (next) {
          this.pendingReceiptData = next;
          this.q<HTMLImageElement>('#img-receipt-preview').src =
            createReceiptPreviewUrl(next).dataUrl;
        }
      }
      this.q('#ui-rcpt-title').textContent = dict.options.receiptModalTitle;
      this.q('#btn-rcpt-download').textContent = dict.options.receiptDownloadBtn;
      this.q('#btn-rcpt-close').textContent = dict.options.receiptBackBtn;
    }

    this.q('#ov-gallery').classList.toggle('hidden', !this.galleryOpen);
    if (this.galleryOpen) this.renderGalleryModal(h);

    this.q('#ov-options').classList.toggle('hidden', !this.optionsOpen);
    if (this.optionsOpen) this.renderOptionsModal(h);

    this.q('#ov-service').classList.toggle('hidden', !this.serviceOpen);
    if (this.serviceOpen) this.renderServiceModal(h);

    this.q('#ov-jukebox').classList.toggle('hidden', !this.jukeboxOpen);
    if (this.jukeboxOpen) this.renderJukeboxModal(h);

    this.q('#ov-modes').classList.toggle('hidden', !this.modesOpen);
    if (this.modesOpen) this.renderModesModal(h);

    this.q('#ov-practice').classList.toggle('hidden', !this.practiceOpen);
    if (this.practiceOpen) this.renderPracticeModal(h);

    this.q('#ov-board').classList.toggle('hidden', !this.leaderboardOpen);
    if (this.leaderboardOpen) this.renderLeaderboard(h);
  }

  private exitDemoIfActive(): void {
    if (this.latestHud && (this.latestHud.attractDemo || this.latestHud.replayPlaying)) {
      this.engine.exitDemoToTitle(true);
    }
  }

  private openOptionsModal(): void {
    this.exitDemoIfActive();
    if (this.latestHud && (this.latestHud.state === 'playing' || this.latestHud.state === 'warning')) {
      this.engine.togglePause();
    }
    this.closeAllModals();
    this.optionsOpen = true;
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private closeOptionsModal(): void {
    this.optionsOpen = false;
    this.bindingAction = null;
    this.keyConflictMsg = null;
    window.clearTimeout(this.keyConflictTimer);
    this.keyConflictTimer = 0;
    this.engine.setCapturingKey(false);
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private openServiceModal(): void {
    const h = this.latestHud;
    if (h && (h.attractDemo || h.replayPlaying)) {
      this.engine.exitDemoToTitle(true);
    } else if (h && (h.state === 'playing' || h.state === 'warning')) {
      this.engine.togglePause();
    }
    this.closeAllModals();
    this.serviceOpen = true;
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private closeServiceModal(): void {
    this.serviceOpen = false;
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private renderServiceModal(h: HudSnapshot): void {
    const dict = getDict(h.lang);
    this.q('#ui-srv-title').textContent = dict.v12.serviceTitle;
    this.q('#lbl-srv-diff').textContent = dict.v12.diffLabel;
    this.q('#lbl-srv-ice').textContent = dict.v12.startIceLabel;
    this.q('#lbl-srv-filter').textContent = dict.v12.filterLabel;
    this.q('#lbl-srv-autodash').textContent = dict.v12.autoDashLabel;
    this.q('#val-srv-autodash').textContent = h.dip.autoDash ? dict.v20.onLabel : dict.v20.offLabel;
    this.q('#btn-srv-autodash').classList.toggle('active', h.dip.autoDash);
    this.q('#lbl-srv-hitbox').textContent = dict.v12.alwaysHitboxLabel;
    this.q('#val-srv-hitbox').textContent = h.dip.alwaysHitbox ? dict.v20.onLabel : dict.v20.offLabel;
    this.q('#btn-srv-hitbox').classList.toggle('active', h.dip.alwaysHitbox);
    this.q('#lbl-srv-rank').textContent = dict.v12.dynamicRankLabel;
    this.q('#val-srv-rank').textContent = h.dip.dynamicRank ? dict.v20.onLabel : dict.v20.offLabel;
    this.q('#btn-srv-rank').classList.toggle('active', h.dip.dynamicRank);
    this.q('#lbl-srv-rank-meter').textContent = dict.v20.serviceRankLabel;
    const pct = Math.round(h.rankLevel * 100);
    this.q('#ui-srv-rank-bar').style.width = `${pct}%`;
    this.q('#ui-srv-rank-pct').textContent = `${pct}%`;
    this.q('#btn-srv-jukebox').textContent = dict.v12.soundTestBtn;
    this.q('#btn-srv-reset').textContent = dict.v12.resetDipBtn;
    this.q('#btn-srv-close').textContent = dict.overlays.closeBtn;

    const diffNames = {
      novice: dict.v12.diffNovice,
      arcade: dict.v12.diffArcade,
      maniac: dict.v12.diffManiac,
    };
    const diffGrp = this.q('#grp-srv-diff');
    diffGrp.innerHTML = DIFFICULTY_LIST.map(
      (d) => `<button class="service-pill${h.dip.difficulty === d ? ' active' : ''}" data-diff="${d}" type="button">${diffNames[d]}</button>`,
    ).join('');
    diffGrp.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.audio.playSfx('ui');
        this.engine.setDipSettings({ difficulty: btn.dataset.diff as 'novice' | 'arcade' | 'maniac' });
      });
    });

    const iceGrp = this.q('#grp-srv-ice');
    iceGrp.innerHTML = START_ICE_OPTIONS.map(
      (n) => `<button class="service-pill${h.dip.startIce === n ? ' active' : ''}" data-ice="${n}" type="button">${n}</button>`,
    ).join('');
    iceGrp.querySelectorAll<HTMLButtonElement>('[data-ice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.audio.playSfx('ui');
        this.engine.setDipSettings({ startIce: Number(btn.dataset.ice) as 2 | 3 | 4 });
      });
    });

    const filterNames = {
      clean: dict.v12.filterClean,
      crt: dict.v12.filterCrt,
      gameboy: dict.v12.filterGameboy,
      halftone: dict.v12.filterHalftone,
    };
    const filterGrp = this.q('#grp-srv-filter');
    filterGrp.innerHTML = VISUAL_FILTER_LIST.map(
      (f) => `<button class="service-pill${h.dip.visualFilter === f ? ' active' : ''}" data-filter="${f}" type="button">${filterNames[f]}</button>`,
    ).join('');
    filterGrp.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.audio.playSfx('ui');
        this.engine.setDipSettings({
          visualFilter: btn.dataset.filter as 'clean' | 'crt' | 'gameboy' | 'halftone',
        });
      });
    });

    this.q('#lbl-srv-loop2').textContent = dict.v20.loop2PolicyLabel;
    const loop2Names: Record<Loop2Policy, string> = {
      auto: dict.v20.loop2Auto,
      always: dict.v20.loop2Always,
      off: dict.v20.loop2Off,
    };
    const loop2Grp = this.q('#grp-srv-loop2');
    loop2Grp.innerHTML = LOOP2_POLICY_LIST.map(
      (p) =>
        `<button class="service-pill${h.loop2Policy === p ? ' active' : ''}" data-loop2="${p}" type="button">${loop2Names[p]}</button>`,
    ).join('');
    loop2Grp.querySelectorAll<HTMLButtonElement>('[data-loop2]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.audio.playSfx('ui');
        this.engine.setLoop2Policy(btn.dataset.loop2 as Loop2Policy);
      });
    });
  }

  private handleDeckStart(): void {
    const h = this.latestHud;
    if (!h) return;
    if (h.coopActive && !h.p1Alive && (h.state === 'playing' || h.state === 'warning')) {
      this.engine.revivePlayerWithCredit(0);
      return;
    }
    if (h.attractDemo || h.replayPlaying) {
      this.closeAllModals();
      this.engine.returnToTitle();
      return;
    }
    if (h.state === 'victory' || h.state === 'gameover') {
      this.closeAllModals();
      this.engine.returnToTitle();
      return;
    }
    if (h.state === 'continue') {
      this.engine.useContinue();
      return;
    }
    if (h.state === 'stage_intro') {
      this.engine.skipPostcard();
      return;
    }
    if (h.state === 'playing' || h.state === 'warning' || h.state === 'paused') {
      this.engine.togglePause();
      return;
    }
    if (this.modesOpen) {
      this.launchMode('campaign');
    } else if (this.isAnyModalOpen()) {
      this.closeAllModals();
      this.engine.audio.playSfx('ui');
      this.renderHud(h);
    } else if (h.state === 'title') {
      this.scoreSavedForRun = false;
      this.engine.startGame('campaign');
    }
  }

  private handleDeckStart2P(): void {
    const h = this.latestHud;
    if (!h) return;
    this.engine.audio.unlock();
    if (h.attractDemo) {
      this.engine.exitDemoToTitle(true);
    }
    if (h.replayPlaying) {
      this.engine.audio.playSfx('ui');
      return;
    }
    if (h.state === 'title') {
      this.scoreSavedForRun = false;
      this.closeAllModals();
      this.engine.startCoopGame('campaign');
      return;
    }
    if (!this.engine.joinOrReviveP2()) {
      this.engine.audio.playSfx('ui');
    }
  }

  private buildCurrentReceiptData(): ReceiptData | null {
    const h = this.latestHud;
    if (!h) return null;
    const initials = this.wheelIndices.map((i) => WHEEL_CHARS[i]).join('');
    const clearTimeMs =
      h.mode === 'boss_rush' && h.state === 'victory' ? h.runElapsedMs : undefined;
    let activeCrew: CrewId[];
    if (h.mode === 'practice') {
      const merged: CrewId[] = [];
      for (const cid of [...h.crew, ...(h.p2?.crew ?? [])]) {
        if (!merged.includes(cid)) merged.push(cid);
        if (merged.length === 4) break;
      }
      activeCrew = merged.length > 0 ? merged : buildActiveCrewOrder(h.crewLoadout);
    } else {
      activeCrew = buildActiveCrewOrder(h.crewLoadout);
    }
    return {
      lang: h.lang,
      mode: h.mode,
      initials,
      score: h.score,
      arches: h.arches,
      rank: h.rank,
      oneCC: h.state === 'victory' && h.oneCC,
      victory: h.state === 'victory',
      rankTitle: getDict(h.lang).ranks[h.rank],
      maxCombo: h.maxCombo,
      enemiesListed: h.enemiesListed,
      ly: h.ly,
      stageReached: h.stageReached,
      continuesUsed: h.continuesUsed,
      comboHistory: h.comboHistory,
      date: new Date().toISOString().slice(0, 10),
      difficulty: h.dip.difficulty,
      chassis: h.chassis,
      clearTimeMs,
      allClearBadge: h.allClearBadge,
      coopActive: h.coopActive,
      p1Score: h.p1Score,
      p2Score: h.p2Score,
      p2Chassis: h.p2Chassis,
      bossRushEx: h.bossRushEx,
      activeCrew,
    };
  }

  private openReceiptModal(): void {
    const data = this.buildCurrentReceiptData();
    if (!data) return;
    this.pendingReceiptData = data;
    const { dataUrl } = createReceiptPreviewUrl(data);
    const img = this.q<HTMLImageElement>('#img-receipt-preview');
    img.src = dataUrl;
    img.style.animation = 'none';
    void img.offsetWidth;
    img.style.animation = '';
    this.q('#ui-rcpt-toast').classList.add('hidden');
    this.q('#ui-receipt-msg').classList.add('hidden');
    this.receiptOpen = true;
    this.syncModalState();
    this.engine.audio.playSfx('stamp');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private closeReceiptModal(): void {
    this.receiptOpen = false;
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private openJukeboxModal(): void {
    this.exitDemoIfActive();
    if (!this.jukeboxOpen) {
      this.jukeboxSavedTrack = this.engine.audio.getCurrentTrack();
    }
    this.serviceOpen = false;
    this.optionsOpen = false;
    this.leaderboardOpen = false;
    this.practiceOpen = false;
    this.modesOpen = false;
    this.receiptOpen = false;
    this.jukeboxOpen = true;
    this.ensureAudioOscLoop();
    this.syncModalState();
    this.engine.audio.unlock();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private closeJukeboxModal(): void {
    this.jukeboxOpen = false;
    this.engine.audio.playBgm(this.jukeboxSavedTrack);
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private renderJukeboxModal(h: HudSnapshot): void {
    const dict = getDict(h.lang);
    this.q('#ui-jbx-title').textContent = dict.v12.jukeboxTitle;
    this.q('#lbl-jbx-bgm').textContent = dict.v12.bgmHeading;
    this.q('#lbl-jbx-sfx').textContent = dict.v12.sfxHeading;
    this.q('#btn-jbx-stop').textContent = dict.v12.stopBgmBtn;
    this.q('#btn-jbx-close').textContent = dict.overlays.closeBtn;

    const current = this.engine.audio.getCurrentTrack();
    const sig = `${h.lang}:${current}`;
    if (this.lastJukeboxLang === sig) return;
    this.lastJukeboxLang = sig;

    const bgmList = this.q('#ui-jbx-bgm-list');
    bgmList.innerHTML = this.engine.audio
      .getBgmCatalog()
      .map((t) => {
        const playing = current === t.id;
        return `<button class="jbx-track-btn${playing ? ' active' : ''}" data-bgm="${t.id}" type="button">
          <span>${playing ? '▶ ' : ''}${dict.v12.trackNames[t.id]}</span>
          <span>${t.bpm} BPM</span>
        </button>`;
      })
      .join('');
    bgmList.querySelectorAll<HTMLButtonElement>('[data-bgm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.audio.unlock();
        this.engine.audio.playBgm(btn.dataset.bgm as BgmTrack);
        this.lastJukeboxLang = '';
        if (this.latestHud) this.renderJukeboxModal(this.latestHud);
      });
    });

    const sfxGrid = this.q('#ui-jbx-sfx-grid');
    if (sfxGrid.childElementCount === 0) {
      sfxGrid.innerHTML = this.engine.audio
        .getSfxCatalog()
        .map((id) => `<button class="jbx-sfx-btn" data-sfx="${id}" type="button">${id.toUpperCase()}</button>`)
        .join('');
      sfxGrid.querySelectorAll<HTMLButtonElement>('[data-sfx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.sfx!;
          this.engine.audio.unlock();
          if (id === 'medal') {
            this.engine.audio.playMedal(this.jukeboxMedalStep);
            this.jukeboxMedalStep = (this.jukeboxMedalStep + 1) % 6;
          } else {
            this.engine.audio.playSfx(id as Parameters<typeof this.engine.audio.playSfx>[0]);
          }
        });
      });
    }
  }

  private openModesModal(): void {
    this.exitDemoIfActive();
    this.closeAllModals();
    this.modesOpen = true;
    this.squadDraft = this.latestHud ? [...this.latestHud.crewLoadout] : [...DEFAULT_CREW_LOADOUT];
    this.clearSquadHint();
    this.lastModesSig = '';
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private closeModesModal(): void {
    this.modesOpen = false;
    this.clearSquadHint();
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private renderModesModal(h: HudSnapshot): void {
    const dailyCfg = getDailyConfig();
    const sig = `${h.lang}:${h.preferredPlayers}:${h.chassis}:${h.p2Chassis}:${this.squadDraft.join(',')}:${this.squadHintMsg ?? ''}:${dailyCfg.dateKey}`;
    if (this.lastModesSig === sig) return;
    this.lastModesSig = sig;

    const dict = getDict(h.lang);
    const is2p = h.preferredPlayers === 2;
    this.q('#ui-modes-title').textContent = dict.title.modesTitle;
    const modes1pBtn = this.q('#btn-modes-1p');
    const modes2pBtn = this.q('#btn-modes-2p');
    modes1pBtn.textContent = dict.v20.players1p;
    modes2pBtn.textContent = dict.v20.players2p;
    modes1pBtn.classList.toggle('active', !is2p);
    modes2pBtn.classList.toggle('active', is2p);
    this.q('#ui-modes-p2-wrap').classList.toggle('hidden', !is2p);
    this.q('#lbl-modes-chassis').textContent = is2p
      ? dict.v20.p1ChassisHeading
      : dict.title.chassisHeading;
    this.q('#lbl-modes-p2chassis').textContent = dict.v20.p2ChassisHeading;
    this.q('#lbl-modes-squad').textContent = dict.v20.squadHeading;
    this.q('#ui-squad-starter-badge').textContent = dict.v20.squadStarterHint;
    const countEl = this.q('#ui-squad-count');
    if (this.squadDraft.length === 4) {
      countEl.textContent = dict.v20.squadReadyBadge;
      countEl.className = 'squad-count-badge ready';
    } else {
      countEl.textContent = `${this.squadDraft.length}/4`;
      countEl.className = 'squad-count-badge incomplete';
    }
    const hintEl = this.q('#ui-squad-hint');
    hintEl.classList.toggle('hidden', !this.squadHintMsg);
    hintEl.textContent = this.squadHintMsg ?? '';
    this.q('#lbl-squad-presets').textContent = dict.v20.presetLabel;
    this.q('#lbl-modes-daily').textContent = dict.title.dailyHeading;
    this.q('#lbl-modes-special').textContent = dict.title.specialModesHeading;
    this.q('#ui-daily-btn-title').textContent = `${dict.v15.modeDailyFull} · ${dailyCfg.dateKey.slice(5)}`;
    const dailyGo = this.q('#ui-daily-btn-go');
    dailyGo.textContent = dict.title.playGo;
    dailyGo.classList.toggle('hidden', is2p);
    const dailySoloBadge = this.q('#ui-daily-solo-badge');
    dailySoloBadge.textContent = dict.v20.soloOnlyBadge;
    dailySoloBadge.classList.toggle('hidden', !is2p);
    const dailyBtn = this.q<HTMLButtonElement>('#btn-start-daily');
    dailyBtn.disabled = is2p;
    dailyBtn.classList.toggle('solo-only-locked', is2p);
    this.q('#ui-daily-mods').innerHTML = dailyCfg.modifiers
      .map((m) => `<span class="daily-mod-pill">★ ${dict.v15.dailyModifiers[m]}</span>`)
      .join('');
    this.q('#btn-start-endless').textContent = dict.title.startEndless;
    this.q('#btn-start-bossrush').textContent = dict.v12.modeBossRush;
    this.q('#btn-start-bossrush-ex').textContent = dict.v20.modeBossRushEx;
    const caravanBtn = this.q<HTMLButtonElement>('#btn-start-caravan');
    caravanBtn.disabled = is2p;
    caravanBtn.classList.toggle('solo-only-locked', is2p);
    this.q('#ui-caravan-label').textContent = dict.v12.modeCaravan;
    const caravanSoloBadge = this.q('#ui-caravan-solo-badge');
    caravanSoloBadge.textContent = dict.v20.soloOnlyBadge;
    caravanSoloBadge.classList.toggle('hidden', !is2p);
    this.q('#btn-open-practice').textContent = dict.v12.modePractice;
    const campaignBtn = this.q('#btn-modes-campaign');
    campaignBtn.textContent = is2p ? dict.v20.titleStartCoop : dict.title.startCampaign;
    campaignBtn.className = `arcade-btn ${is2p ? 'daily' : 'primary'} compact`;
    this.q('#btn-modes-close').textContent = dict.overlays.closeBtn;

    const chGrp = this.q('#grp-chassis');
    chGrp.innerHTML = CHASSIS_LIST.map(
      (cid) =>
        `<button class="chassis-pill ${cid}${h.chassis === cid ? ' active' : ''}" data-chassis="${cid}" type="button">${dict.v15.chassisNames[cid]}</button>`,
    ).join('');
    chGrp.querySelectorAll<HTMLButtonElement>('[data-chassis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.audio.playSfx('ui');
        this.lastModesSig = '';
        this.engine.setChassis(btn.dataset.chassis as ChassisId);
      });
    });
    this.q('#ui-chassis-perk').textContent = dict.v15.chassisPerks[h.chassis];

    const p2ChGrp = this.q('#grp-p2-chassis');
    p2ChGrp.innerHTML = CHASSIS_LIST.map(
      (cid) =>
        `<button class="chassis-pill ${cid}${h.p2Chassis === cid ? ' active' : ''}" data-p2chassis="${cid}" type="button">${dict.v15.chassisNames[cid]}</button>`,
    ).join('');
    p2ChGrp.querySelectorAll<HTMLButtonElement>('[data-p2chassis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.engine.audio.playSfx('ui');
        this.lastModesSig = '';
        this.engine.setP2Chassis(btn.dataset.p2chassis as ChassisId);
      });
    });
    this.q('#ui-p2-chassis-perk').textContent = dict.v15.chassisPerks[h.p2Chassis];

    const activePreset = this.squadDraft.length === 4 ? detectCrewPreset(this.squadDraft) : null;
    const presetGrp = this.q('#grp-squad-presets');
    presetGrp.innerHTML = CREW_PRESET_ORDER.map(
      (pid) =>
        `<button class="squad-preset-pill${activePreset === pid ? ' active' : ''}" data-preset="${pid}" type="button">${dict.v20.presets[pid]}</button>`,
    ).join('');
    presetGrp.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.preset as CrewPresetId;
        this.squadDraft = [...CREW_PRESETS[pid]];
        this.clearSquadHint();
        this.engine.audio.playSfx('ui');
        this.engine.setCrewLoadout([...CREW_PRESETS[pid]]);
        this.lastModesSig = '';
        this.renderModesModal(h);
      });
    });

    const poolGrp = this.q('#grp-squad-pool');
    poolGrp.innerHTML = ALL_CREW_V2.map((cid) => {
      const slotIdx = this.squadDraft.indexOf(cid);
      const selected = slotIdx !== -1;
      const capped = !selected && this.squadDraft.length >= 4;
      const slotBadge =
        slotIdx === 0
          ? `<span class="squad-slot-badge starter">★1</span>`
          : slotIdx > 0
            ? `<span class="squad-slot-badge">${slotIdx + 1}</span>`
            : '';
      return `<button class="squad-chip${selected ? ' active' : ''}${capped ? ' capped' : ''}" data-companion="${cid}" type="button" aria-pressed="${selected}">
        ${slotBadge}
        <img class="squad-chip-avatar" src="${this.art.getUrl(speakerToArtId(cid))}" alt="${cid}" />
        <span class="squad-chip-name">${dict.crew[cid].name}</span>
      </button>`;
    }).join('');
    poolGrp.querySelectorAll<HTMLButtonElement>('[data-companion]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.companion as CrewId;
        const selected = this.squadDraft.includes(cid);
        if (selected) {
          this.squadDraft = this.squadDraft.filter((c) => c !== cid);
          this.clearSquadHint();
          this.engine.audio.playSfx('ui');
          this.lastModesSig = '';
          this.renderModesModal(h);
        } else if (this.squadDraft.length < 4) {
          this.squadDraft = [...this.squadDraft, cid];
          this.clearSquadHint();
          this.engine.audio.playSfx('ui');
          if (this.squadDraft.length === 4) {
            this.engine.setCrewLoadout(this.squadDraft as [CrewId, CrewId, CrewId, CrewId]);
          }
          this.lastModesSig = '';
          this.renderModesModal(h);
        } else {
          this.engine.audio.playSfx('ui');
          this.showSquadHint(dict.v20.squadFullHint, 2400);
          this.lastModesSig = '';
          this.renderModesModal(h);
        }
      });
    });
  }

  private openPracticeModal(): void {
    const fromModes = this.practiceOpenedFromModes;
    this.exitDemoIfActive();
    this.closeAllModals();
    this.practiceOpenedFromModes = fromModes;
    this.practiceOpen = true;
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private renderPracticeModal(h: HudSnapshot): void {
    const dict = getDict(h.lang);
    const is2p = h.preferredPlayers === 2;
    this.q('#ui-prc-title').textContent = dict.v12.practiceTitle;
    const prc1pBtn = this.q('#btn-prc-1p');
    const prc2pBtn = this.q('#btn-prc-2p');
    prc1pBtn.textContent = dict.v20.players1p;
    prc2pBtn.textContent = dict.v20.players2p;
    prc1pBtn.classList.toggle('active', !is2p);
    prc2pBtn.classList.toggle('active', is2p);
    this.q('#ui-prc-p2-wrap').classList.toggle('hidden', !is2p);
    if (is2p) {
      this.q('#lbl-prc-p2chassis').textContent = dict.v20.p2ChassisHeading;
      const prcP2Grp = this.q('#grp-prc-p2-chassis');
      prcP2Grp.innerHTML = CHASSIS_LIST.map(
        (cid) =>
          `<button class="chassis-pill ${cid}${h.p2Chassis === cid ? ' active' : ''}" data-prcp2chassis="${cid}" type="button">${dict.v15.chassisNames[cid]}</button>`,
      ).join('');
      prcP2Grp.querySelectorAll<HTMLButtonElement>('[data-prcp2chassis]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.audio.playSfx('ui');
          this.engine.setP2Chassis(btn.dataset.prcp2chassis as ChassisId);
          if (this.latestHud) this.renderPracticeModal(this.latestHud);
        });
      });
    }
    this.q('#lbl-prc-stage').textContent = dict.v12.practiceStage;
    this.q('#lbl-prc-entry').textContent = dict.v12.practiceEntry;
    this.q('#btn-prc-full').textContent = dict.v12.practiceFull;
    this.q('#btn-prc-full').classList.toggle('active', !this.practiceDraft.startAtBoss);
    this.q('#btn-prc-boss').textContent = dict.v12.practiceBoss;
    this.q('#btn-prc-boss').classList.toggle('active', this.practiceDraft.startAtBoss);
    this.q('#lbl-prc-shot').textContent = dict.v12.practiceShot;
    this.q('#lbl-prc-crew-title').textContent = dict.v12.practiceCrew;
    this.q('#ui-prc-crew-hint').textContent = `${dict.v20.practiceMaxCrewHint} (${this.practiceDraft.crew.length}/4)`;
    this.q('#ui-prc-note').textContent = dict.v12.practiceNoRankHint;
    this.q('#btn-prc-launch').textContent = dict.v12.practiceLaunch;
    this.q('#btn-prc-close').textContent = this.practiceOpenedFromModes
      ? dict.v20.backToHangarBtn
      : dict.overlays.closeBtn;

    const stGrp = this.q('#grp-prc-stage');
    const stageOptions: readonly { idx: 0 | 1 | 2 | 3 | 4; label: string }[] = [
      { idx: 0, label: 'ST-1' },
      { idx: 1, label: 'ST-2' },
      { idx: 2, label: 'ST-3' },
      { idx: 3, label: 'ST-4' },
      { idx: 4, label: dict.v20.practiceTlbLabel },
    ];
    stGrp.innerHTML = stageOptions
      .map(
        ({ idx, label }) =>
          `<button class="arcade-seg-btn${this.practiceDraft.stageIndex === idx ? ' active' : ''}" data-pstage="${idx}" title="${label}" type="button">${label}</button>`,
      )
      .join('');
    stGrp.querySelectorAll<HTMLButtonElement>('[data-pstage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.practiceDraft.stageIndex = Number(btn.dataset.pstage) as 0 | 1 | 2 | 3 | 4;
        this.engine.audio.playSfx('ui');
        if (this.latestHud) this.renderPracticeModal(this.latestHud);
      });
    });

    const shotGrp = this.q('#grp-prc-shot');
    shotGrp.innerHTML = ([1, 2, 3, 4, 5] as const)
      .map(
        (lv) => `<button class="arcade-seg-btn${this.practiceDraft.weaponLv === lv ? ' active' : ''}" data-plv="${lv}" type="button">LV.${lv}</button>`,
      )
      .join('');
    shotGrp.querySelectorAll<HTMLButtonElement>('[data-plv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.practiceDraft.weaponLv = Number(btn.dataset.plv) as 1 | 2 | 3 | 4 | 5;
        this.engine.audio.playSfx('ui');
        if (this.latestHud) this.renderPracticeModal(this.latestHud);
      });
    });

    const atMaxCrew = this.practiceDraft.crew.length >= 4;
    const crewGrp = this.q('#grp-prc-crew');
    crewGrp.innerHTML = ALL_CREW.map((cid) => {
      const on = this.practiceDraft.crew.includes(cid);
      const capped = !on && atMaxCrew;
      return `<button class="arcade-seg-btn${on ? ' active' : ''}${capped ? ' capped' : ''}" data-pcrew="${cid}" type="button" ${capped ? 'disabled' : ''}>${dict.crew[cid].name}</button>`;
    }).join('');
    crewGrp.querySelectorAll<HTMLButtonElement>('[data-pcrew]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.pcrew as CrewId;
        if (this.practiceDraft.crew.includes(cid)) {
          this.practiceDraft.crew = this.practiceDraft.crew.filter((c) => c !== cid);
        } else if (this.practiceDraft.crew.length < 4) {
          this.practiceDraft.crew = [...this.practiceDraft.crew, cid];
        } else {
          return;
        }
        this.engine.audio.playSfx('ui');
        if (this.latestHud) this.renderPracticeModal(this.latestHud);
      });
    });
  }

  private renderOptionsModal(h: HudSnapshot): void {
    const dict = getDict(h.lang);
    this.q('#ui-opt-title').textContent = dict.options.title;
    this.q('#ui-opt-acc-heading').textContent = dict.options.accessibilityHeading;
    this.q('#lbl-opt-hc').textContent = dict.options.highContrastBullets;
    this.q('#val-opt-hc').textContent = h.highContrastBullets
      ? dict.v20.onLabel
      : dict.v20.offLabel;
    this.q('#btn-opt-hc').classList.toggle('active', h.highContrastBullets);
    this.q('#lbl-opt-rf').textContent = dict.options.reducedFlash;
    this.q('#val-opt-rf').textContent = h.reducedFlash ? dict.v20.onLabel : dict.v20.offLabel;
    this.q('#btn-opt-rf').classList.toggle('active', h.reducedFlash);
    this.q('#lbl-opt-vib').textContent = dict.options.gamepadVibration;
    this.q('#val-opt-vib').textContent = h.gamepadVibration
      ? dict.v20.onLabel
      : dict.v20.offLabel;
    this.q('#btn-opt-vib').classList.toggle('active', h.gamepadVibration);
    this.q('#ui-opt-key-heading').textContent = dict.options.keybindsHeading;
    this.q('#opt-tab-p1').textContent = dict.v20.p1Tab;
    this.q('#opt-tab-p2').textContent = dict.v20.p2Tab;
    this.q('#opt-tab-p1').classList.toggle('active', this.optionsKeyTab === 'p1');
    this.q('#opt-tab-p2').classList.toggle('active', this.optionsKeyTab === 'p2');
    const isP2Tab = this.optionsKeyTab === 'p2';
    this.q('#btn-preset-wasd').textContent = isP2Tab
      ? dict.v20.presetP2Arrows
      : dict.options.presetWasd;
    this.q('#btn-preset-arcade').classList.remove('hidden');
    this.q('#btn-preset-arcade').textContent = isP2Tab
      ? dict.v20.presetP2Ijkl
      : dict.options.presetArcade;
    this.q('#btn-opt-close').textContent = dict.overlays.closeBtn;
    this.renderKeybindGrid(h);
  }

  private applyKeyPreset(preset: KeyBindings): void {
    this.bindingAction = null;
    window.clearTimeout(this.keyConflictTimer);
    this.keyConflictTimer = 0;
    this.keyConflictMsg = null;
    this.engine.setCapturingKey(false);
    this.engine.audio.playSfx('ui');

    const isP2 = this.optionsKeyTab === 'p2';
    const nextBindings = { ...preset };
    if (this.latestHud) {
      const otherBindings = isP2 ? this.latestHud.keyBindings : this.latestHud.p2KeyBindings;
      const conflicts = isP2
        ? findBindingConflicts(otherBindings, nextBindings)
        : findBindingConflicts(nextBindings, otherBindings);
      if (conflicts.length > 0) {
        this.keyConflictMsg = getDict(this.latestHud.lang).v20.keyConflictHint;
        this.keyConflictTimer = window.setTimeout(() => {
          this.keyConflictMsg = null;
          this.keyConflictTimer = 0;
          if (this.latestHud) this.renderKeybindGrid(this.latestHud);
        }, 2800);
      }
    }

    if (isP2) {
      this.engine.setP2KeyBindings(nextBindings);
    } else {
      this.engine.setKeyBindings(nextBindings);
    }
    if (this.latestHud) this.renderKeybindGrid(this.latestHud);
  }

  private renderKeybindGrid(h: HudSnapshot): void {
    const dict = getDict(h.lang);
    const prompt = this.q('#ui-keybind-prompt');
    if (this.bindingAction !== null) {
      prompt.textContent = dict.options.pressKeyPrompt;
      prompt.classList.remove('hidden', 'conflict');
    } else if (this.keyConflictMsg !== null) {
      prompt.textContent = this.keyConflictMsg;
      prompt.classList.remove('hidden');
      prompt.classList.add('conflict');
    } else {
      prompt.classList.add('hidden');
      prompt.classList.remove('conflict');
    }

    const activeBindings = this.optionsKeyTab === 'p2' ? h.p2KeyBindings : h.keyBindings;
    const grid = this.q('#ui-keybind-grid');
    const sig = `${h.lang}:${this.optionsKeyTab}:${this.bindingAction ?? ''}:${Object.values(activeBindings).join(',')}`;
    if (this.lastBindLang === sig) return;
    this.lastBindLang = sig;

    grid.innerHTML = KEY_ACTION_ORDER.map((act) => {
      const listening = this.bindingAction === act;
      const label = dict.options.keyActions[act];
      const keyLabel = listening ? '...' : formatKeyCode(activeBindings[act]);
      return `<button class="keybind-row${listening ? ' listening' : ''}" data-action="${act}" type="button">
        <span>${label}</span>
        <span class="kbd-badge">${keyLabel}</span>
      </button>`;
    }).join('');

    grid.querySelectorAll<HTMLButtonElement>('.keybind-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.action as KeyAction;
        this.bindingAction = this.bindingAction === act ? null : act;
        this.engine.setCapturingKey(this.bindingAction !== null);
        this.engine.audio.playSfx('ui');
        if (this.latestHud) this.renderKeybindGrid(this.latestHud);
      });
    });
  }

  private openGalleryModal(): void {
    this.exitDemoIfActive();
    this.closeAllModals();
    this.galleryOpen = true;
    this.previewArtId = null;
    this.galleryArtScrollTop = 0;
    this.lastGallerySig = '';
    this.syncModalState();
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderHud(this.latestHud);
  }

  private stepGalleryArt(delta: -1 | 1): void {
    if (!this.previewArtId) return;
    const idx = ALL_ART_IDS.indexOf(this.previewArtId);
    if (idx === -1) return;
    const nextIdx = (idx + delta + ALL_ART_IDS.length) % ALL_ART_IDS.length;
    this.previewArtId = ALL_ART_IDS[nextIdx];
    this.lastGallerySig = '';
    this.engine.audio.playSfx('ui');
    if (this.latestHud) this.renderGalleryModal(this.latestHud);
  }

  private renderGalleryModal(h: HudSnapshot): void {
    const dict = getDict(h.lang);
    this.q('#ui-gal-title').textContent = dict.v15.galleryTitle;
    this.q('#gtab-stamps').textContent = `${dict.v15.tabStamps} ${h.trophiesUnlocked}/${h.trophiesTotal}`;
    this.q('#gtab-postcards').textContent = dict.v15.tabPostcards;
    this.q('#gtab-bio').textContent = dict.v15.tabEncyclopedia;
    this.q('#gtab-replays').textContent = dict.v15.tabReplays;
    for (const gt of ['stamps', 'postcards', 'bio', 'replays'] as const) {
      this.q(`#gtab-${gt}`).classList.toggle('active', this.galleryTab === gt);
    }
    const inArtPreview = this.galleryTab === 'postcards' && this.previewArtId !== null;
    const galCloseBtn = this.q('#btn-gal-close');
    galCloseBtn.textContent = inArtPreview ? dict.v20.backToArtBtn : dict.overlays.closeBtn;
    galCloseBtn.className = inArtPreview ? 'arcade-btn secondary compact' : 'arcade-btn ghost compact';

    const body = this.q('#ui-gal-body');
    body.classList.toggle('is-preview', inArtPreview);

    const sig = `${h.lang}:${this.galleryTab}:${this.bioCategory}:${h.trophiesUnlocked}:${h.cabinetTheme}:${this.previewArtId ?? ''}:${h.hasSavedDemo}:${Boolean(h.lastReplayCode)}`;
    if (this.lastGallerySig === sig) return;
    this.lastGallerySig = sig;
    if (this.galleryTab === 'stamps') {
      const unlocked = new Set(loadUnlockedTrophies());
      const themeBtns = CABINET_THEMES.map((t) => {
        const ok = isThemeUnlocked(t.id, unlocked.size);
        const active = h.cabinetTheme === t.id;
        return `<button class="theme-chip${active ? ' active' : ''}${ok ? '' : ' locked'}" data-theme="${t.id}" type="button" ${ok ? '' : 'disabled'}>
          <span class="swatch" style="background:${t.swatch}"></span>
          <span>${dict.v15.themeNames[t.id]}${ok ? '' : ` (${t.unlockAt})`}</span>
        </button>`;
      }).join('');
      const stampCards = TROPHY_ORDER.map((tid) => {
        const on = unlocked.has(tid);
        const info = dict.v15.trophies[tid];
        return `<div class="stamp-card${on ? ' unlocked' : ' locked'}">
          <div class="stamp-title">${on ? '★ ' : '○ '}${info.name}</div>
          <div class="stamp-desc">${info.desc}</div>
        </div>`;
      }).join('');
      body.innerHTML = `
        <div class="opt-section-label">${dict.v15.themeLabel} (${unlocked.size}/${TROPHY_ORDER.length})</div>
        <div class="theme-grid">${themeBtns}</div>
        <div class="stamp-grid">${stampCards}</div>
      `;
      body.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.audio.playSfx('ui');
          this.lastGallerySig = '';
          this.engine.setCabinetTheme(btn.dataset.theme as HudSnapshot['cabinetTheme']);
        });
      });
      return;
    }

    if (this.galleryTab === 'postcards') {
      if (this.previewArtId) {
        const idx = ALL_ART_IDS.indexOf(this.previewArtId);
        const title = dict.v20.artTitles[this.previewArtId] ?? this.previewArtId;
        body.innerHTML = `
          <div class="art-preview">
            <div class="art-preview-stage">
              <img src="${this.art.getUrl(this.previewArtId)}" alt="${this.previewArtId}" />
            </div>
            <div class="art-preview-bar">
              <button class="arcade-btn dark sm art-nav-btn" id="btn-art-prev" type="button" aria-label="${dict.v20.artPrevLabel}">‹</button>
              <span class="art-preview-title">${title} (${idx + 1}/${ALL_ART_IDS.length})</span>
              <button class="arcade-btn dark sm art-nav-btn" id="btn-art-next" type="button" aria-label="${dict.v20.artNextLabel}">›</button>
            </div>
          </div>
        `;
        body.querySelector('#btn-art-prev')?.addEventListener('click', () => this.stepGalleryArt(-1));
        body.querySelector('#btn-art-next')?.addEventListener('click', () => this.stepGalleryArt(1));
        return;
      }
      body.innerHTML = `<div class="art-grid">${ALL_ART_IDS.map(
        (id) => `<button class="art-thumb" data-art="${id}" type="button"><img src="${this.art.getUrl(id)}" alt="${id}" /></button>`,
      ).join('')}</div>`;
      body.scrollTop = this.galleryArtScrollTop;
      body.querySelectorAll<HTMLButtonElement>('[data-art]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.galleryArtScrollTop = body.scrollTop;
          this.previewArtId = btn.dataset.art as ArtId;
          this.lastGallerySig = '';
          this.engine.audio.playSfx('ui');
          this.renderGalleryModal(h);
        });
      });
      return;
    }

    if (this.galleryTab === 'bio') {
      const fg = dict.v20.fieldGuide;
      const subTabs: Array<{ id: FieldGuideCategory; label: string }> = [
        { id: 'crew', label: `${fg.tabs.crew} ${BIO_IDS.length}` },
        { id: 'enemies', label: `${fg.tabs.enemies} ${FIELD_GUIDE_ENEMY_ORDER.length}` },
        { id: 'bosses', label: `${fg.tabs.bosses} ${FIELD_GUIDE_BOSS_ORDER.length}` },
        { id: 'pickups', label: `${fg.tabs.pickups} ${FIELD_GUIDE_PICKUP_ORDER.length}` },
      ];
      const subTabBar = `<div class="bio-subtabs">${subTabs
        .map(
          (st) =>
            `<button class="bio-subtab${this.bioCategory === st.id ? ' active' : ''}" data-bcat="${st.id}" type="button">${st.label}</button>`,
        )
        .join('')}</div>`;

      let cardsHtml = '';
      if (this.bioCategory === 'crew') {
        cardsHtml = BIO_IDS.map((sid) => {
          const displayName =
            sid === 'p2-slug' ? dict.v20.artTitles['portrait-p2-slug'] : dict.crew[sid].name;
          const bio = dict.v15.bioCards[sid];
          return `<div class="bio-card">
            <img src="${this.art.getUrl(speakerToArtId(sid))}" alt="${sid}" />
            <div>
              <div class="bio-name">${displayName}</div>
              <div class="bio-species">${bio.species}</div>
              <div class="bio-fact">${bio.fact}</div>
            </div>
          </div>`;
        }).join('');
      } else if (this.bioCategory === 'enemies') {
        cardsHtml = FIELD_GUIDE_ENEMY_ORDER.map((id) => {
          const entry = fg.enemies[id];
          return `<div class="bio-card pixel-card">
            <img src="${getFieldGuideSpriteUrl(id)}" alt="${id}" />
            <div>
              <div class="bio-name-row">
                <span class="bio-name">${entry.name}</span>
                <span class="bio-tag">${entry.tag}</span>
              </div>
              <div class="bio-species">${entry.spec}</div>
              <div class="bio-fact">${entry.fact}</div>
            </div>
          </div>`;
        }).join('');
      } else if (this.bioCategory === 'bosses') {
        cardsHtml = FIELD_GUIDE_BOSS_ORDER.map((id) => {
          const entry = fg.bosses[id];
          const isPortrait = isBossPortraitId(id);
          const imgSrc = isPortrait
            ? this.art.getUrl(speakerToArtId(id))
            : getFieldGuideSpriteUrl(id);
          const cardClass = isPortrait
            ? 'bio-card boss-portrait-card'
            : 'bio-card pixel-card boss-card';
          return `<div class="${cardClass}">
            <img src="${imgSrc}" alt="${id}" />
            <div>
              <div class="bio-name-row">
                <span class="bio-name">${entry.name}</span>
                <span class="bio-tag">${entry.tag}</span>
              </div>
              <div class="bio-species">${entry.spec}</div>
              <div class="bio-fact">${entry.fact}</div>
            </div>
          </div>`;
        }).join('');
      } else {
        cardsHtml = FIELD_GUIDE_PICKUP_ORDER.map((id) => {
          const entry = fg.pickups[id];
          return `<div class="bio-card pixel-card">
            <img src="${getFieldGuideSpriteUrl(id)}" alt="${id}" />
            <div>
              <div class="bio-name-row">
                <span class="bio-name">${entry.name}</span>
                <span class="bio-tag">${entry.tag}</span>
              </div>
              <div class="bio-species">${entry.spec}</div>
              <div class="bio-fact">${entry.fact}</div>
            </div>
          </div>`;
        }).join('');
      }

      body.innerHTML = `${subTabBar}<div class="bio-grid">${cardsHtml}</div>`;
      body.querySelectorAll<HTMLButtonElement>('[data-bcat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.bioCategory = btn.dataset.bcat as FieldGuideCategory;
          body.scrollTop = 0;
          this.lastGallerySig = '';
          this.engine.audio.playSfx('ui');
          this.renderGalleryModal(h);
        });
      });
      return;
    }

    // Replays tab
    const replayPlaceholder = dict.v15.replayPlaceholder.includes('UGT3-')
      ? dict.v15.replayPlaceholder
      : dict.v15.replayPlaceholder.replace('UGT2-...', 'UGT3-... / UGT2-...');
    body.innerHTML = `
      <div class="replay-panel">
        <button class="arcade-btn secondary compact" id="btn-watch-saved-demo" type="button" ${h.hasSavedDemo ? '' : 'disabled'}>
          ${h.hasSavedDemo ? dict.v15.watchSavedDemoBtn : dict.v15.noSavedDemoMsg}
        </button>
        <div class="replay-util-row">
          <button class="arcade-btn dark sm" id="btn-gal-copy-last" type="button" ${h.lastReplayCode ? '' : 'disabled'}>${dict.v20.copyLastReplayBtn}</button>
          <button class="arcade-btn ghost sm" id="btn-gal-clear-replay" type="button">${dict.v20.clearInputBtn}</button>
        </div>
        <textarea class="replay-input" id="input-replay-code" rows="4" placeholder="${replayPlaceholder}"></textarea>
        <div class="replay-msg hidden" id="ui-gal-replay-msg"></div>
        <div class="replay-err hidden" id="ui-replay-err">${dict.v15.invalidReplayMsg}</div>
        <button class="arcade-btn primary compact" id="btn-watch-replay" type="button">${dict.v15.watchReplayBtn}</button>
      </div>
    `;
    body.querySelector('#btn-watch-saved-demo')?.addEventListener('click', () => {
      const saved = loadBestReplayCode();
      if (saved) {
        this.closeAllModals();
        this.engine.startReplay(saved, true);
      }
    });
    body.querySelector('#btn-gal-copy-last')?.addEventListener('click', () => {
      if (!h.lastReplayCode) return;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        void navigator.clipboard.writeText(h.lastReplayCode).catch(() => {});
      }
      this.engine.audio.playSfx('ui');
      const err = body.querySelector<HTMLElement>('#ui-replay-err');
      err?.classList.add('hidden');
      const msg = body.querySelector<HTMLElement>('#ui-gal-replay-msg');
      if (msg) {
        msg.textContent = dict.v15.copiedReplayMsg;
        msg.classList.remove('hidden');
      }
    });
    body.querySelector('#btn-gal-clear-replay')?.addEventListener('click', () => {
      const input = body.querySelector<HTMLTextAreaElement>('#input-replay-code');
      if (input) input.value = '';
      body.querySelector<HTMLElement>('#ui-replay-err')?.classList.add('hidden');
      body.querySelector<HTMLElement>('#ui-gal-replay-msg')?.classList.add('hidden');
      this.engine.audio.playSfx('ui');
    });
    body.querySelector('#btn-watch-replay')?.addEventListener('click', () => {
      const input = body.querySelector<HTMLTextAreaElement>('#input-replay-code');
      const err = body.querySelector<HTMLElement>('#ui-replay-err');
      body.querySelector<HTMLElement>('#ui-gal-replay-msg')?.classList.add('hidden');
      const code = input?.value ?? '';
      if (this.engine.startReplay(code, false)) {
        this.closeAllModals();
      } else if (err) {
        err.classList.remove('hidden');
      }
    });
  }

  private renderLeaderboard(h: HudSnapshot): void {
    const dict = getDict(h.lang);
    this.q('#ov-board').classList.remove('hidden');
    this.q('#ov-title').classList.add('hidden');
    this.q('#ui-board-title').textContent = dict.overlays.leaderboardTitle;
    this.q('#tab-campaign').textContent = dict.overlays.campaignTab;
    this.q('#tab-endless').textContent = dict.overlays.endlessTab;
    this.q('#tab-boss_rush').textContent = dict.v12.bossRushTab;
    this.q('#tab-caravan').textContent = dict.v12.caravanTab;
    this.q('#tab-daily').textContent = dict.v15.dailyTab;
    this.q('#tab-coop').textContent = dict.v20.coopTab;
    for (const tab of ['campaign', 'endless', 'boss_rush', 'caravan', 'daily', 'coop'] as const) {
      const isActive =
        tab === 'boss_rush'
          ? this.leaderboardTab === 'boss_rush' || this.leaderboardTab === 'boss_rush_ex'
          : this.leaderboardTab === tab;
      this.q(`#tab-${tab}`).classList.toggle('active', isActive);
    }
    const isBossRushBoard =
      this.leaderboardTab === 'boss_rush' || this.leaderboardTab === 'boss_rush_ex';
    this.q('#ui-board-br-sub').classList.toggle('hidden', !isBossRushBoard);
    if (isBossRushBoard) {
      this.q('#tab-br-std').textContent = dict.v20.bossRushStdTab;
      this.q('#tab-br-ex').textContent = dict.v20.bossRushExTab;
      this.q('#tab-br-std').classList.toggle('active', this.leaderboardTab === 'boss_rush');
      this.q('#tab-br-ex').classList.toggle('active', this.leaderboardTab === 'boss_rush_ex');
    }
    this.q('#th-board-id').textContent = dict.v20.boardColId;
    this.q('#th-board-score').textContent = dict.v20.boardColScore;
    this.q('#th-board-col4').textContent = isBossRushBoard ? dict.v12.timeCol : dict.v20.boardColArch;
    this.q('#th-board-rank').textContent = dict.v20.boardColRank;
    this.q('#btn-board-close').textContent = dict.overlays.closeBtn;

    const today = getDailyConfig().dateKey;
    const entries = loadLeaderboard(this.leaderboardTab);
    const body = this.q('#ui-board-body');
    if (entries.length === 0) {
      body.innerHTML = `<tr><td colspan="5">${dict.overlays.emptyBoard}</td></tr>`;
      return;
    }
    const formatTime = (ms?: number): string => {
      if (!ms || ms <= 0) return '—';
      const totalSec = Math.floor(ms / 1000);
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      const cs = Math.floor((ms % 1000) / 10);
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
    };
    body.innerHTML = entries
      .map((e, i) => {
        const diffTag =
          e.difficulty === 'novice'
            ? ' <span class="diff-chip nov">N</span>'
            : e.difficulty === 'maniac'
              ? ' <span class="diff-chip man">M</span>'
              : '';
        const chTag =
          e.chassis === 'zero'
            ? ' <span class="diff-chip ch-z">Z</span>'
            : e.chassis === 'lemon'
              ? ' <span class="diff-chip ch-l">L</span>'
              : '';
        const todayTag =
          this.leaderboardTab === 'daily' && e.date === today
            ? ` <span class="diff-chip today">${dict.v15.todayBadge}</span>`
            : '';
        const col4 = isBossRushBoard ? formatTime(e.clearTimeMs) : String(e.arches);
        return `
          <tr>
            <td>${i + 1}</td>
            <td><strong>${e.initials}</strong>${e.oneCC ? ' ★' : ''}${diffTag}${chTag}${todayTag}</td>
            <td>${e.score.toLocaleString()}</td>
            <td>${col4}</td>
            <td>${e.rank}</td>
          </tr>`;
      })
      .join('');
  }

  private drawOscilloscope(history: number[], currentMult: number): void {
    const ctx = this.oscCtx;
    const w = this.oscCanvas.width;
    const h = this.oscCanvas.height;

    ctx.fillStyle = '#0B171D';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(50, 230, 183, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 24; x < w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 24; y < h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const maxScale = currentMult > 8 || history.some((v) => v > 8) ? 16 : 8;
    const span = maxScale - 1;
    if (history.length < 2) return;
    ctx.beginPath();
    history.forEach((v, i) => {
      const px = (i / (history.length - 1)) * w;
      const py = h - 12 - (Math.min(maxScale, v) - 1) / span * (h - 24);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    const grad = currentMult >= 5 ? this.oscGradGold : this.oscGradMint;
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = grad ?? 'rgba(50, 230, 183, 0.25)';
    ctx.fill();

    ctx.beginPath();
    history.forEach((v, i) => {
      const px = (i / (history.length - 1)) * w;
      const py = h - 12 - (Math.min(maxScale, v) - 1) / span * (h - 24);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = currentMult >= 5 ? '#FFC928' : '#32E6B7';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    const lastX = w - 2;
    const lastY = h - 12 - (Math.min(maxScale, history[history.length - 1]) - 1) / span * (h - 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
