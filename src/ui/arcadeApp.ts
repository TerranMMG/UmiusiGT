import { MEDAL_VALUES, PLAYER_MAX_ICE } from '../game/constants.ts';
import { UmiusiEngine } from '../game/engine.ts';
import { ArtRegistry, type ArtId } from '../game/render/artRegistry.ts';
import {
  loadLeaderboard,
  qualifiesForBoard,
  saveScore,
  type StorageGameMode,
} from '../game/storage.ts';
import type { CrewId, HudSnapshot, SpeakerId } from '../game/types.ts';
import { getDict } from '../i18n/index.ts';

const CREW_LIST: CrewId[] = ['pigeon', 'jellyfish', 'pufferfish', 'mantis'];
const WHEEL_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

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
    case 'slug-boss':
      return 'portrait-slug-boss';
  }
}

function speakerIconSvg(muted: boolean): string {
  if (muted) {
    return `<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#E8353E"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`;
  }
  return `<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#32E6B7"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6"/></svg>`;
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
  private leaderboardTab: StorageGameMode = 'campaign';
  private scoreSavedForRun = false;
  private lastCutinKey = '';
  private lastPostcardStage = -1;
  private lastControlsLang = '';

  // Classic 3-slot A–Z arcade wheel state
  private wheelIndices: [number, number, number] = [20, 12, 8]; // U M I
  private activeWheel = 0;

  private oscCanvas!: HTMLCanvasElement;
  private oscCtx!: CanvasRenderingContext2D;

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
  }

  private q<T extends HTMLElement>(selector: string): T {
    const el = this.root.querySelector<T>(selector);
    if (!el) throw new Error(`Missing UI element: ${selector}`);
    return el;
  }

  private buildShell(): void {
    this.root.innerHTML = `
      <div class="app-shell">
        <header class="marquee-box">
          <div class="marquee-sign">
            <div class="brand-emblem">${singleArchIconSvg(34)}</div>
            <div class="brand-text">
              <span class="brand-main" id="ui-brand-title">UMIUSI GT</span>
              <span class="brand-sub" id="ui-brand-sub"></span>
            </div>
          </div>
          <div class="nav-controls">
            <button class="rocker-btn" id="btn-lang" type="button">EN</button>
            <button class="rocker-btn" id="btn-ctrl" type="button">KB</button>
            <button class="rocker-btn" id="btn-crt" type="button">CRT</button>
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
            <section class="sticker-card">
              <div class="panel-heading">
                <span id="ui-ly-heading">LY</span>
                <span id="ui-stage-code">STAGE 01</span>
              </div>
              <div class="odometer">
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
              <div class="ice-row" id="ui-ice-row"></div>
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
              <div class="bar-track">
                <div class="bar-fill fizz" id="ui-fizz-bar" style="width: 45%"></div>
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
            <div class="stage-frame crt-on" id="ui-stage-frame">
              <canvas id="game-canvas" width="540" height="760"></canvas>
              <div class="crt-overlay"></div>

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
                  <button class="arcade-btn primary" id="btn-start-campaign" type="button"></button>
                  <button class="arcade-btn secondary" id="btn-start-endless" type="button"></button>
                  <button class="arcade-btn ghost" id="btn-leaderboard" type="button"></button>
                </div>
              </div>

              <!-- Stage Travel Postcard -->
              <div class="overlay-layer hidden" id="ov-intro">
                <div class="modal-card">
                  <span class="stamp-badge" id="ui-intro-code">STAGE 01</span>
                  <h2 class="modal-title" id="ui-intro-name"></h2>
                  <img class="postcard-img" id="img-intro-card" alt="GT Postcard" />
                  <p class="modal-blurb" id="ui-intro-blurb"></p>
                  <button class="arcade-btn primary" id="btn-launch" type="button"></button>
                  <div style="font-size: 10.5px; font-weight: 700; color: #6b5f51;" id="ui-skip-hint"></div>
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
                <div class="modal-card">
                  <span class="stamp-badge hidden" id="ui-onecc-badge">1CC</span>
                  <h2 class="modal-title" id="ui-end-title"></h2>
                  <img class="postcard-img hidden" id="img-ending" alt="Victory Celebration" />
                  <p class="modal-blurb" id="ui-end-sub"></p>
                  <div class="stats-pair">
                    <div>
                      <div style="font-size: 10px; font-weight: 800;" id="lbl-end-score">SCORE</div>
                      <div style="font-size: 17px; font-weight: 900;" id="val-end-score">0</div>
                    </div>
                    <div>
                      <div style="font-size: 10px; font-weight: 800;" id="lbl-end-arches">ARCHES</div>
                      <div style="font-size: 17px; font-weight: 900;" id="val-end-arches">0</div>
                    </div>
                  </div>
                  <div class="end-rank-display">
                    <div class="rank-stamp sm grade-a" id="val-end-rank-letter" aria-label="Final Rank">A</div>
                    <div class="end-rank-meta">
                      <span class="end-rank-kicker" id="lbl-end-rank">RANK</span>
                      <span class="end-rank-epithet" id="val-end-rank-title"></span>
                    </div>
                  </div>
                  <div class="wheel-entry hidden" id="ui-wheel-box">
                    <div class="wheel-title" id="ui-wheel-title">NAME ENTRY</div>
                    <div class="wheel-slots" id="ui-wheel-slots"></div>
                    <div class="wheel-hint" id="ui-wheel-hint"></div>
                    <button class="rocker-btn active" id="btn-save-score" type="button">OK</button>
                  </div>
                  <div class="hidden" id="ui-saved-msg" style="font-size: 12px; font-weight: 900; color: #1f8a65;"></div>
                  <div class="btn-row">
                    <button class="arcade-btn primary" id="btn-end-retry" type="button"></button>
                    <button class="arcade-btn ghost" id="btn-end-title" type="button"></button>
                  </div>
                </div>
              </div>

              <!-- Leaderboard Modal -->
              <div class="overlay-layer hidden" id="ov-board">
                <div class="modal-card">
                  <h2 class="modal-title" id="ui-board-title"></h2>
                  <div class="btn-row">
                    <button class="rocker-btn active" id="tab-campaign" type="button"></button>
                    <button class="rocker-btn" id="tab-endless" type="button"></button>
                  </div>
                  <table class="board-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>ID</th>
                        <th>SCORE</th>
                        <th>ARCH</th>
                        <th>RANK</th>
                      </tr>
                    </thead>
                    <tbody id="ui-board-body"></tbody>
                  </table>
                  <button class="arcade-btn ghost" id="btn-board-close" type="button"></button>
                </div>
              </div>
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
              <button class="start-1p-btn" id="btn-deck-start" type="button">1P START</button>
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
                <span id="ui-ipo-mult" style="color: #32E6B7;">x1.0</span>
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

    const iceRow = this.q('#ui-ice-row');
    iceRow.innerHTML = '';
    for (let i = 0; i < PLAYER_MAX_ICE; i++) {
      const div = document.createElement('div');
      div.className = 'ice-cube';
      iceRow.appendChild(div);
    }

    const crewGrid = this.q('#ui-crew-grid');
    crewGrid.innerHTML = '';
    for (const cid of CREW_LIST) {
      const card = document.createElement('div');
      card.className = 'crew-card locked';
      card.dataset.crew = cid;
      card.innerHTML = `
        <img class="crew-avatar" data-avatar="${cid}" alt="${cid}" />
        <div class="crew-name" data-name="${cid}"></div>
        <div class="crew-weapon" data-weapon="${cid}"></div>
      `;
      crewGrid.appendChild(card);
    }

    this.buildWheelSlots();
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
    for (const cid of CREW_LIST) {
      const img = this.root.querySelector<HTMLImageElement>(`img[data-avatar="${cid}"]`);
      if (img) img.src = this.art.getUrl(speakerToArtId(cid));
    }
  }

  private commitWheelScore(): void {
    if (!this.latestHud || this.scoreSavedForRun) return;
    const initials = this.wheelIndices.map((i) => WHEEL_CHARS[i]).join('');
    saveScore(this.latestHud.mode, {
      initials,
      score: this.latestHud.score,
      arches: this.latestHud.arches,
      rank: this.latestHud.rank,
      oneCC: this.latestHud.oneCC,
      stageReached: this.latestHud.stageIndex + 1,
      date: new Date().toISOString().slice(0, 10),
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
      if (!this.latestHud) return;
      this.engine.setControlMode(this.latestHud.controlMode === 'keyboard' ? 'mouse' : 'keyboard');
    });
    this.q('#btn-crt').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.setCrt(!this.latestHud.crt);
    });
    this.q('#btn-mute').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.engine.setMuted(!this.latestHud.muted);
    });
    this.q<HTMLInputElement>('#input-vol').addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value) / 100;
      this.engine.setVolume(val);
    });
    this.q('#btn-pause').addEventListener('click', () => this.engine.togglePause());
    this.q('#btn-ipo').addEventListener('click', () => this.engine.triggerIpo());
    this.q('#ui-formation-pill').addEventListener('click', () => this.engine.toggleFormation());

    // Coin-slot hardware deck buttons
    this.q('#btn-coin').addEventListener('click', () => this.engine.insertCoin());
    this.q('#btn-deck-start').addEventListener('click', () => {
      this.scoreSavedForRun = false;
      this.leaderboardOpen = false;
      this.engine.setLeaderboardOpen(false);
      this.engine.startGame('campaign');
    });

    this.q('#btn-start-campaign').addEventListener('click', () => {
      this.scoreSavedForRun = false;
      this.leaderboardOpen = false;
      this.engine.setLeaderboardOpen(false);
      this.engine.startGame('campaign');
    });
    this.q('#btn-start-endless').addEventListener('click', () => {
      this.scoreSavedForRun = false;
      this.leaderboardOpen = false;
      this.engine.setLeaderboardOpen(false);
      this.engine.startGame('endless');
    });
    this.q('#btn-leaderboard').addEventListener('click', () => {
      this.leaderboardOpen = true;
      this.engine.setLeaderboardOpen(true);
      if (this.latestHud) this.renderLeaderboard(this.latestHud);
    });
    this.q('#btn-board-close').addEventListener('click', () => {
      this.leaderboardOpen = false;
      this.engine.setLeaderboardOpen(false);
      if (this.latestHud) this.renderHud(this.latestHud);
    });
    this.q('#tab-campaign').addEventListener('click', () => {
      this.leaderboardTab = 'campaign';
      if (this.latestHud) this.renderLeaderboard(this.latestHud);
    });
    this.q('#tab-endless').addEventListener('click', () => {
      this.leaderboardTab = 'endless';
      if (this.latestHud) this.renderLeaderboard(this.latestHud);
    });

    this.q('#btn-launch').addEventListener('click', () => this.engine.skipPostcard());
    this.q('#btn-resume').addEventListener('click', () => this.engine.resume());
    this.q('#btn-restart').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.scoreSavedForRun = false;
      this.engine.startGame(this.latestHud.mode);
    });
    this.q('#btn-pause-title').addEventListener('click', () => this.engine.returnToTitle());
    this.q('#btn-continue-yes').addEventListener('click', () => this.engine.useContinue());
    this.q('#btn-continue-no').addEventListener('click', () => this.engine.giveUpContinue());

    this.q('#btn-end-retry').addEventListener('click', () => {
      if (!this.latestHud) return;
      this.scoreSavedForRun = false;
      this.engine.startGame(this.latestHud.mode);
    });
    this.q('#btn-end-title').addEventListener('click', () => this.engine.returnToTitle());
    this.q('#btn-save-score').addEventListener('click', () => this.commitWheelScore());

    // Keyboard navigation for classic A–Z 3-slot Wheel Name Entry
    window.addEventListener('keydown', (e) => {
      const h = this.latestHud;
      if (!h || this.scoreSavedForRun) return;
      if (h.state !== 'victory' && h.state !== 'gameover') return;
      if (!qualifiesForBoard(h.mode, h.score)) return;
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
    const stageCopy = dict.stages[h.stageIndex];

    // Marquee Header
    this.q('#ui-brand-title').textContent = dict.brand.title;
    this.q('#ui-brand-sub').textContent = h.lang === 'zh' ? dict.brand.zhSub : dict.brand.enSub;
    this.q('#btn-lang').textContent = dict.nav.langToggle;
    this.q('#btn-ctrl').textContent = h.controlMode === 'keyboard' ? dict.nav.kbMode : dict.nav.mouseMode;
    this.q('#btn-crt').textContent = dict.nav.crt;
    this.q('#btn-crt').classList.toggle('active', h.crt);
    this.q('#btn-mute').innerHTML = speakerIconSvg(h.muted);
    this.q('#ui-vol-label').textContent = dict.nav.volume;
    this.q<HTMLInputElement>('#input-vol').value = String(Math.round(h.volume * 100));
    this.q('#btn-pause').textContent = h.state === 'paused' ? dict.nav.resume : dict.nav.pause;
    this.q('#ui-stage-frame').classList.toggle('crt-on', h.crt);

    // Coin-Slot Control Deck
    this.q('#ui-coin-label').textContent = `${dict.arcade.insertCoin} [5]`;
    this.q('#ui-credit-label').textContent = dict.arcade.credit;
    this.q('#ui-credit-val').textContent = String(h.credits).padStart(2, '0');

    // Left Cockpit Stickers
    this.q('#ui-ly-heading').textContent = dict.hud.ly;
    this.q('#ui-stage-code').textContent =
      h.mode === 'endless' ? `${dict.endless.code} · L${h.endlessLoop + 1}` : stageCopy.code;
    this.q('#ui-ly-val').textContent = h.ly.toFixed(2);
    this.q('#ui-stage-bar').style.width = `${Math.round(h.stageProgress * 100)}%`;

    this.q('#ui-ice-heading').textContent = dict.hud.ice;
    this.q('#ui-ice-num').textContent = `${h.ice} / ${h.maxIce}`;
    this.root.querySelectorAll('.ice-cube').forEach((cube, idx) => {
      cube.classList.toggle('filled', idx < h.ice);
    });

    this.q('#ui-heat-label').textContent = dict.hud.heat;
    this.q('#ui-heat-state').textContent = h.heatwaveActive || h.heat > 50 ? dict.hud.heatWarn : dict.hud.coolOk;
    this.q('#ui-thermal-row').classList.toggle('warn', h.heatwaveActive || h.heat > 50);
    this.q('#ui-heat-bar').style.width = `${Math.round(h.heat)}%`;

    this.q('#ui-fizz-heading').textContent = dict.hud.fizz;
    this.q('#ui-fizz-pct').textContent = `${Math.round(h.fizz)}%`;
    this.q('#ui-fizz-bar').style.width = `${Math.round(h.fizz)}%`;
    this.q('#ui-dash-hint').textContent = dict.hud.pressDash;
    this.q('#ui-ipo-hint').textContent = dict.hud.pressIpo;
    const ipoBtn = this.q<HTMLButtonElement>('#btn-ipo');
    ipoBtn.disabled = h.fizz < 100 || (h.state !== 'playing' && h.state !== 'warning') || h.attractDemo;
    ipoBtn.textContent = h.fizz >= 100 ? dict.hud.fizzReady : `${dict.hud.fizz} ${Math.round(h.fizz)}%`;

    // Crew Deck
    this.q('#ui-crew-heading').textContent = dict.hud.crewDeck;
    const pill = this.q('#ui-formation-pill');
    pill.textContent = h.formation === 'wide' ? dict.hud.wide : dict.hud.focus;
    pill.classList.toggle('focus', h.formation === 'focus');

    for (const cid of CREW_LIST) {
      const card = this.root.querySelector<HTMLElement>(`.crew-card[data-crew="${cid}"]`);
      if (!card) continue;
      const unlocked = h.crew.includes(cid);
      card.classList.toggle('active', unlocked);
      card.classList.toggle('locked', !unlocked);
      const nameEl = card.querySelector<HTMLElement>(`[data-name="${cid}"]`);
      const wEl = card.querySelector<HTMLElement>(`[data-weapon="${cid}"]`);
      if (nameEl) nameEl.textContent = dict.crew[cid].name;
      if (wEl) wEl.textContent = unlocked ? dict.crew[cid].weapon : dict.hud.locked;
    }

    if (this.lastControlsLang !== h.lang) {
      this.lastControlsLang = h.lang;
      this.q('#ui-controls-heading').textContent = dict.hud.controlsTitle;
      const ctrlList = this.q('#ui-controls-list');
      ctrlList.innerHTML = dict.controls
        .map(
          (c) => `<div class="control-row"><span class="kbd-badge">${c.key}</span><span>${c.desc}</span></div>`,
        )
        .join('');
    }

    // Right Bay: Comms CRT & Arches / Medal / Oscilloscope
    this.q('#ui-comms-heading').textContent = dict.hud.comms;
    const speaker: SpeakerId = h.dialogue ? h.dialogue.speaker : 'umiusi';
    const portraitUrl = this.art.getUrl(speakerToArtId(speaker));
    const commsImg = this.q<HTMLImageElement>('#img-comms-portrait');
    if (commsImg.src !== portraitUrl) commsImg.src = portraitUrl;
    const speakerProfile =
      speaker === 'slug-boss'
        ? { name: stageCopy.bossName, tag: stageCopy.bossTitle }
        : dict.crew[speaker];
    this.q('#ui-comms-speaker').textContent = speakerProfile.name;
    this.q('#ui-comms-role').textContent = speakerProfile.tag;
    this.q('#ui-comms-text').textContent = h.dialogue ? h.dialogue.text : dict.brand.tagline;

    this.q('#ui-arches-heading').textContent = dict.hud.arches;
    this.q('#ui-weapon-lv').textContent = `${dict.hud.weaponLv} ${h.weaponLv}`;
    this.q('#ui-arches-val').textContent = String(h.arches);
    this.q('#ui-medal-label').textContent = dict.hud.fryMedal;
    const medalVal = MEDAL_VALUES[h.medalStep] ?? 5000;
    this.q('#ui-medal-val').textContent =
      h.medalStep === MEDAL_VALUES.length - 1 ? `${medalVal} ${dict.arcade.medalMax}` : `${medalVal}`;

    this.q('#ui-ipo-heading').textContent = dict.hud.ipoChart;
    this.q('#ui-ipo-mult').textContent = `x${h.multiplier.toFixed(1)}`;
    this.drawOscilloscope(h.comboHistory, h.multiplier);

    // Overlays
    if (h.state === 'title') this.lastPostcardStage = -1;
    this.q('#ov-title').classList.toggle('hidden', h.state !== 'title' || this.leaderboardOpen || h.attractDemo);
    this.q('#ui-title-sub').textContent = h.lang === 'zh' ? dict.brand.zhSub : dict.brand.enSub;
    this.q('#ui-title-tagline').textContent = dict.brand.tagline;
    this.q('#ui-push-start').textContent = dict.arcade.pushStart;
    this.q('#btn-start-campaign').textContent = dict.title.startCampaign;
    this.q('#btn-start-endless').textContent = dict.title.startEndless;
    this.q('#btn-leaderboard').textContent = dict.title.leaderboard;

    // Stage Intro Postcard
    this.q('#ov-intro').classList.toggle('hidden', h.state !== 'stage_intro');
    if (h.state === 'stage_intro') {
      if (this.lastPostcardStage !== h.stageIndex) {
        this.lastPostcardStage = h.stageIndex;
        const cardId: ArtId =
          h.stageIndex === 0 ? 'card-stage1' : h.stageIndex === 1 ? 'card-stage2' : 'card-stage3';
        this.q<HTMLImageElement>('#img-intro-card').src = this.art.getUrl(cardId);
      }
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
      const cutKey = `${h.dialogue?.id ?? 0}`;
      if (this.lastCutinKey !== cutKey) {
        this.lastCutinKey = cutKey;
        const strip = this.q('#ov-cutin .cutin-strip');
        strip.style.animation = 'none';
        void strip.offsetWidth;
        strip.style.animation = '';
      }
      this.q('#ui-cutin-caption').textContent = dict.dialogues.ipo_cast.text;
    }

    // Pause
    this.q('#ov-pause').classList.toggle('hidden', h.state !== 'paused');
    this.q('#ui-pause-title').textContent = dict.overlays.pausedTitle;
    this.q('#btn-resume').textContent = dict.overlays.resumeBtn;
    this.q('#btn-restart').textContent = dict.overlays.restartBtn;
    this.q('#btn-pause-title').textContent = dict.overlays.titleBtn;

    // Continue
    this.q('#ov-continue').classList.toggle('hidden', h.state !== 'continue');
    this.q('#ui-cont-title').textContent = dict.overlays.continueTitle;
    this.q('#ui-cont-timer').textContent = String(h.continueTimer);
    this.q('#ui-cont-prompt').textContent = `${dict.overlays.continuePrompt} (${h.continuesLeft})`;
    this.q('#btn-continue-yes').textContent = dict.overlays.continueBtn;
    this.q('#btn-continue-no').textContent = dict.overlays.giveUpBtn;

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
    this.q('#ov-end').classList.toggle('hidden', !isEnd || this.leaderboardOpen);
    if (isEnd) {
      const win = h.state === 'victory';
      this.q('#ui-end-title').textContent = win ? dict.overlays.victoryTitle : dict.overlays.gameOverTitle;
      this.q('#ui-end-sub').textContent = win ? dict.overlays.victorySub : dict.overlays.gameOverSub;
      this.q('#img-ending').classList.toggle('hidden', !win);
      this.q('#ui-onecc-badge').classList.toggle('hidden', !(win && h.oneCC));
      this.q('#ui-onecc-badge').textContent = dict.overlays.oneCCBadge;
      this.q('#lbl-end-score').textContent = dict.overlays.finalScore;
      this.q('#val-end-score').textContent = String(h.score);
      this.q('#lbl-end-arches').textContent = dict.overlays.archesClaimed;
      this.q('#val-end-arches').textContent = String(h.arches);
      this.q('#lbl-end-rank').textContent = dict.overlays.rankLabel;
      const rankStamp = this.q('#val-end-rank-letter');
      rankStamp.className = `rank-stamp sm grade-${h.rank.toLowerCase()}${h.rank === 'SSS' ? ' is-sss' : ''}`;
      rankStamp.textContent = h.rank;
      this.q('#val-end-rank-title').textContent = dict.ranks[h.rank];
      const canSave = !this.scoreSavedForRun && qualifiesForBoard(h.mode, h.score);
      this.q('#ui-wheel-box').classList.toggle('hidden', !canSave);
      if (canSave) {
        this.q('#ui-wheel-title').textContent = dict.arcade.nameEntryTitle;
        this.q('#ui-wheel-hint').textContent = dict.arcade.nameEntryHint;
        this.q('#btn-save-score').textContent = dict.arcade.confirmBtn;
        this.refreshWheelDisplay();
      }
      this.q('#ui-saved-msg').classList.toggle('hidden', !this.scoreSavedForRun);
      this.q('#ui-saved-msg').textContent = dict.overlays.savedMsg;
      this.q('#btn-end-retry').textContent = dict.overlays.restartBtn;
      this.q('#btn-end-title').textContent = dict.overlays.titleBtn;
    }

    this.q('#ov-board').classList.toggle('hidden', !this.leaderboardOpen);
    if (this.leaderboardOpen) this.renderLeaderboard(h);
  }

  private renderLeaderboard(h: HudSnapshot): void {
    const dict = getDict(h.lang);
    this.q('#ov-board').classList.remove('hidden');
    this.q('#ov-title').classList.add('hidden');
    this.q('#ui-board-title').textContent = dict.overlays.leaderboardTitle;
    this.q('#tab-campaign').textContent = dict.overlays.campaignTab;
    this.q('#tab-endless').textContent = dict.overlays.endlessTab;
    this.q('#tab-campaign').classList.toggle('active', this.leaderboardTab === 'campaign');
    this.q('#tab-endless').classList.toggle('active', this.leaderboardTab === 'endless');
    this.q('#btn-board-close').textContent = dict.overlays.closeBtn;

    const entries = loadLeaderboard(this.leaderboardTab);
    const body = this.q('#ui-board-body');
    if (entries.length === 0) {
      body.innerHTML = `<tr><td colspan="5">${dict.overlays.emptyBoard}</td></tr>`;
      return;
    }
    body.innerHTML = entries
      .map(
        (e, i) => `
          <tr>
            <td>${i + 1}</td>
            <td><strong>${e.initials}</strong>${e.oneCC ? ' ★' : ''}</td>
            <td>${e.score.toLocaleString()}</td>
            <td>${e.arches}</td>
            <td>${e.rank}</td>
          </tr>`,
      )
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

    if (history.length < 2) return;
    ctx.beginPath();
    history.forEach((v, i) => {
      const px = (i / (history.length - 1)) * w;
      const py = h - 12 - ((v - 1) / 7) * (h - 24);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, currentMult >= 5 ? 'rgba(255, 201, 40, 0.45)' : 'rgba(50, 230, 183, 0.42)');
    grad.addColorStop(1, 'rgba(50, 230, 183, 0.02)');
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    history.forEach((v, i) => {
      const px = (i / (history.length - 1)) * w;
      const py = h - 12 - ((v - 1) / 7) * (h - 24);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = currentMult >= 5 ? '#FFC928' : '#32E6B7';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    const lastX = w - 2;
    const lastY = h - 12 - ((history[history.length - 1] - 1) / 7) * (h - 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
