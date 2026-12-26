import { ArcadeAudio } from './audio/synth.ts';
import {
  ATTRACT_IDLE_DELAY,
  AUTO_COLLECT_Y,
  BASE_MAGNET_R,
  BOSS_WARNING_TIME,
  CONTINUE_SECONDS,
  EXTEND_THRESHOLDS,
  FIXED_DT,
  FIZZ_DASH_DURATION,
  FIZZ_DASH_SPEED,
  FIZZ_GRAZE_GAIN,
  FIZZ_MAX,
  FIZZ_SODA_GAIN,
  FOAM_WAKE_LIFE,
  FOAM_WAKE_R,
  GAME_H,
  GAME_W,
  IPO_ACTIVE_TIME,
  IPO_CUTIN_TIME,
  MAX_CONTINUES,
  MAX_FRAME_DT,
  MAX_WEAPON_LV,
  MEDAL_VALUES,
  PALETTE,
  PLAYER_FOCUS_SPEED,
  PLAYER_HITBOX_R,
  PLAYER_IFRAMES,
  PLAYER_SPEED,
  PLAYER_START_ICE,
  PLAYER_START_X,
  PLAYER_START_Y,
  POINT_BLANK_R,
  STAGE_CLEAR_TALLY_TIME,
  TOTAL_LY,
} from './constants.ts';
import { DualGamepadPoller, type GamepadSample, createEmptyGamepadSample } from './input/gamepad.ts';
import { isActionHeld as isActionHeldHelper, matchesPlayerAction } from './input/inputManager.ts';
import { ComicRenderer } from './render/sprites.ts';
import {
  type ControlMode,
  type KeyBindings,
  loadLeaderboard,
  loadSettings,
  saveSettings,
} from './storage.ts';
import {
  isPureModifierKey,
  isTitleBackdropOnly,
  isUsableSavedDemoTicks,
} from './systems/attract.ts';
import {
  nextBossPhaseFloor,
  resolveBulletHitBoss,
  updateBossState,
} from './systems/bosses.ts';
import {
  type CompanionCrewId,
  DEFAULT_CREW_LOADOUT,
  HERON_PARRY_FIZZ,
  HERON_PARRY_RADIUS,
  HERON_PARRY_SCORE,
  OCTOPUS_VENOM_DURATION,
  buildActiveCrewOrder,
  computeHeronHeatMult,
  computeVenomDamage,
  sanitizeCrewLoadout,
} from './systems/crew.ts';
import {
  type ChassisId,
  getChassisSpec,
  sanitizeChassisId,
} from './systems/chassis.ts';
import {
  type DailyConfig,
  buildDailyWaves,
  getDailyConfig,
} from './systems/daily.ts';
import {
  DEFAULT_DIP_SETTINGS,
  type DipSettings,
  getDifficultyTuning,
  isAuthenticOneCC,
  sanitizeDipSettings,
} from './systems/dip.ts';
import { fireEnemyPattern, updateEnemyMotion } from './systems/enemies.ts';
import {
  BOSS_RUSH_ENCOUNTERS,
  BOSS_RUSH_EX_ENCOUNTERS,
  CARAVAN_BOSS_TIME_SEC,
  CARAVAN_DURATION_SEC,
  DEFAULT_PRACTICE_CONFIG,
  type PracticeConfig,
  buildCaravanWaves,
  sanitizePracticeConfig,
} from './systems/modes.ts';
import {
  GATE_DASH_SCORE,
  LOOP2_ARCH_TALLY_BONUS,
  LOOP2_BULLET_SPEED_MULT,
  LOOP2_ENEMY_HP_MULT,
  LOOP2_FIRE_INTERVAL_MULT,
  LOOP2_SCORE_MULT,
  type LaneSignalState,
  type Loop2Policy,
  RETURN_SECTORS,
  computeReturnLy,
  createIdleLaneSignal,
  isInsideLane,
  laneCenterX,
  qualifiesForLoop2,
  qualifiesForTlb,
  sanitizeLoop2Policy,
  shouldFireLoop2Revenge,
} from './systems/returnLoop.ts';
import { createRng, getUtcDateKey } from './systems/prng.ts';
import { computeFinalRank, computeStageGrade } from './systems/ranking.ts';
import {
  INP_DASH,
  INP_DOWN,
  INP_FOCUS,
  INP_FORM,
  INP_LEFT,
  INP_RIGHT,
  INP_SUPER,
  INP_UP,
  type ReplayHeader,
  type ReplayTickInput,
  decodeReplay,
  encodeReplay,
  loadBestReplayCode,
  saveBestReplayCode,
} from './systems/replay.ts';
import {
  type CabinetThemeId,
  TROPHY_ORDER,
  type TrophyId,
  evaluateTrophies,
  isThemeUnlocked,
  loadUnlockedTrophies,
  sanitizeCabinetTheme,
  unlockTrophies,
} from './systems/trophies.ts';
import { buildTlbSprintWaves, createBoss, ENEMY_STATS, STAGES } from './systems/stages.ts';
import { firePlayerWeapons as firePlayerWeaponsSystem } from './systems/weapons.ts';
import type {
  BgProp,
  BossState,
  Bullet,
  ComicPopup,
  DialogueEvent,
  DialogueKey,
  Enemy,
  EnemySpec,
  FoamZone,
  GameMode,
  GameState,
  HudSnapshot,
  Lang,
  MuzzleFlash,
  Particle,
  Pickup,
  PickupKind,
  PlayerState,
  RankGrade,
  ScoreFloat,
  SkillBanner,
  StarSpec,
  TallyBreakdown,
  WaveEvent,
} from './types.ts';
import { getDialogue, getDict } from '../i18n/index.ts';

const MAX_PARTICLES = 240;
const MAX_FOAMS = 32;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

interface FormationTracker {
  total: number;
  killed: number;
  remaining: number;
}

export class UmiusiEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer = new ComicRenderer();
  public audio = new ArcadeAudio();

  private onHud: (snap: HudSnapshot) => void;
  private rafId = 0;
  private destroyed = false;
  private lastTimestamp = 0;
  private accumulator = 0;
  private time = 0;
  private hudEmitTimer = 0;

  private state: GameState = 'title';
  private mode: GameMode = 'campaign';
  private lang: Lang;
  private controlMode: ControlMode;
  private crt: boolean;
  private highContrastBullets: boolean;
  private reducedFlash: boolean;
  private gamepadVibration: boolean;
  private keyBindings: KeyBindings;
  private p2KeyBindings: KeyBindings;
  private dip: DipSettings;
  private chassis: ChassisId = 'classic';
  private cabinetTheme: CabinetThemeId = 'candy';
  private crewLoadout: [CompanionCrewId, CompanionCrewId, CompanionCrewId] = [...DEFAULT_CREW_LOADOUT];
  private heronParryCount = 0;
  private octopusMarkedKills = 0;
  private simRng = createRng(19940819);
  private fxRng = createRng(19940820);
  private runSeed = 19940819;
  private dailyConfig: DailyConfig = getDailyConfig();
  private overfizzIdleTimer = 0;
  private ipoConvertCount = 0;
  private maxIpoConvert = 0;
  private secretPropsDestroyed = 0;
  private replayRecording: ReplayTickInput[] = [];
  private replayPlaying = false;
  private replayTicks: ReplayTickInput[] = [];
  private replayCursor = 0;
  private replayHeader: ReplayHeader | null = null;
  private preReplaySettings: { chassis: ChassisId; dip: DipSettings; crt: boolean } | null = null;
  private lastReplayCode: string | null = null;
  private hasSavedDemo = false;
  private touchedThisTick = false;
  private unlockedTrophies: TrophyId[] = [];
  private recentTrophyId: TrophyId | null = null;
  private recentTrophyTimer = 0;
  private rankLevel = 0;
  private bossRushStep = 0;
  private bossRushDelay = 0;
  private runElapsedMs = 0;
  private caravanTimeLeft = CARAVAN_DURATION_SEC;
  private practiceConfig: PracticeConfig = { ...DEFAULT_PRACTICE_CONFIG };
  private gamepad = new DualGamepadPoller();
  private lastPadSample: GamepadSample = createEmptyGamepadSample();
  private wasPadConnected = false;
  private onMenuNav: ((dir: 'up' | 'down' | 'left' | 'right' | 'confirm') => void) | null = null;
  private playTimeSec = 0;

  private stageIndex = 0;
  private stageTime = 0;
  private endlessLoop = 0;
  private currentLoop: 1 | 2 = 1;
  private loopReached: 1 | 2 = 1;
  private returnStageIndex: 0 | 1 | 2 | 3 = 0;
  private loop2ContinuesUsed = 0;
  private loop2Policy: Loop2Policy = 'auto';
  private tlbActive = false;
  private tlbDefeated = false;
  private bossRushEx = false;
  private laneSignal: LaneSignalState = createIdleLaneSignal();
  private loop2IntroBanner = false;
  private dashedTollGroups = new Set<number>();
  private waves: WaveEvent[] = [];
  private bossSpawned = false;
  private boss: BossState | null = null;
  private introTimer = 0;
  private warningTimer = 0;
  private warningSirenStep = 0;
  private warningBossArmor = 0;
  private clearTimer = 0;
  private clearElapsed = 0;
  private tally: TallyBreakdown | null = null;
  private cutinTimer = 0;
  private ipoActiveTimer = 0;
  private hitstopTimer = 0;
  private bossSlowmoTimer = 0;
  private screenFlash = 0;
  private shakeMag = 0;

  private score = 0;
  private hiScore = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private multiplier = 1;
  private comboHistory: number[] = Array(32).fill(1);
  private historyTick = 0;

  // Pack C: Medal chain & formation wipe tracking
  private medalStep = 0;
  private formations = new Map<number, FormationTracker>();

  // Pack B: Stage no-miss, arches per stage & score EXTEND!!
  private stageArches = 0;
  private stageNoMiss = true;
  private stageHits = 0;
  private stageStartScore = 0;
  private stageContinuesUsed = 0;
  private nextExtendIdx = 0;
  private extendBannerTimer = 0;

  // Pack A: Coin-op credits & Attract-Mode Demo
  private credits = 3;
  private attractIdleTimer = 0;
  private attractDemo = false;
  private leaderboardOpen = false;
  private modalOpen = false;
  private capturingKey = false;

  private arches = 0;
  private enemiesListed = 0;
  private continuesLeft = MAX_CONTINUES;
  private continuesUsed = 0;
  private continueTimer = CONTINUE_SECONDS;
  private stageClearBonus = 0;
  private nextEnemyId = 1;
  private nextDialogueId = 1;
  private dialogue: DialogueEvent | null = null;
  private lastDialogueKey: DialogueKey | null = null;
  private spokeEnemyHint = false;
  private spokeHeatwave = false;
  private spokeHighGraze = false;
  private heatwaveTimer = 0;
  private heatwaveActive = false;

  private player: PlayerState;
  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private pickups: Pickup[] = [];
  private foams: FoamZone[] = [];
  private particles: Particle[] = [];
  private muzzleFlashes: MuzzleFlash[] = [];
  private scoreFloats: ScoreFloat[] = [];
  private popups: ComicPopup[] = [];
  private skillBanner: SkillBanner | null = null;
  private stars: StarSpec[] = [];
  private bgProps: BgProp[] = [];
  private propSpawnTimer = 0.6;

  private keys = new Set<string>();
  private pointerActive = false;
  private pointerX = PLAYER_START_X;
  private pointerY = PLAYER_START_Y;
  private lastClickTime = 0;
  private activeTouchId: number | null = null;
  private touchLastX = 0;
  private touchLastY = 0;
  private touchFocusHeld = false;
  private touchDetected = false;

  constructor(canvas: HTMLCanvasElement, onHud: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = context;
    this.onHud = onHud;

    const settings = loadSettings();
    this.lang = settings.lang;
    this.controlMode = settings.controlMode;
    this.crt = settings.crt;
    this.highContrastBullets = settings.highContrastBullets;
    this.reducedFlash = settings.reducedFlash;
    this.gamepadVibration = settings.gamepadVibration;
    this.keyBindings = { ...settings.keyBindings };
    this.p2KeyBindings = { ...settings.p2KeyBindings };
    void this.p2KeyBindings; // Reserved for M4 2P co-op input wiring
    this.dip = { ...settings.dip };
    this.chassis = sanitizeChassisId(settings.chassis);
    this.cabinetTheme = sanitizeCabinetTheme(settings.cabinetTheme);
    this.crewLoadout = sanitizeCrewLoadout(settings.crewLoadout);
    this.loop2Policy = sanitizeLoop2Policy(settings.loop2Policy);
    void this.heronParryCount;
    void this.octopusMarkedKills;
    this.unlockedTrophies = loadUnlockedTrophies();
    if (!isThemeUnlocked(this.cabinetTheme, this.unlockedTrophies.length)) {
      this.cabinetTheme = 'candy';
    }
    this.hasSavedDemo = Boolean(loadBestReplayCode());
    this.crt = this.dip.visualFilter === 'crt';
    this.audio.setMuted(settings.muted);
    this.audio.setVolume(settings.volume);
    this.hiScore = this.readHiScore('campaign');

    this.player = this.makeInitialPlayer();
    this.initStars();
    this.resizeCanvas();
    this.bindEvents();

    this.audio.playBgm('title');
    this.emitHud();
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private readHiScore(mode: GameMode): number {
    if (mode === 'practice') return 0;
    const storageMode =
      mode === 'boss_rush' && this.bossRushEx ? 'boss_rush_ex' : mode;
    const board = loadLeaderboard(storageMode);
    return board.length > 0 ? board[0].score : 0;
  }

  private getBossRushEncounters() {
    return this.bossRushEx ? BOSS_RUSH_EX_ENCOUNTERS : BOSS_RUSH_ENCOUNTERS;
  }

  private hasDailyMod(mod: DailyConfig['modifiers'][number]): boolean {
    return this.mode === 'daily' && this.dailyConfig.modifiers.includes(mod);
  }

  private getEffectiveTuning() {
    const base = getDifficultyTuning(this.dip.difficulty);
    const ch = getChassisSpec(this.chassis);
    const rankFactor = this.dip.dynamicRank ? this.rankLevel : 0;
    const dailyScore = this.hasDailyMod('glass_cannon') ? 1.4 : 1.0;
    const dailyFire = this.hasDailyMod('turbo_fizz') ? 0.85 : 1.0;
    const l2 = this.currentLoop === 2;
    return {
      ...base,
      enemyHpMult: base.enemyHpMult * (l2 ? LOOP2_ENEMY_HP_MULT : 1),
      bulletSpeedMult:
        base.bulletSpeedMult * (1 + rankFactor * 0.1) * (l2 ? LOOP2_BULLET_SPEED_MULT : 1),
      fireIntervalMult:
        base.fireIntervalMult *
        (1 - rankFactor * 0.15) *
        dailyFire *
        (l2 ? LOOP2_FIRE_INTERVAL_MULT : 1),
      heatRateMult: base.heatRateMult * ch.heatRateMult,
      scoreMult: base.scoreMult * ch.scoreMult * dailyScore * (l2 ? LOOP2_SCORE_MULT : 1),
    };
  }

  private makeInitialPlayer(): PlayerState {
    const ch = getChassisSpec(this.chassis);
    const maxIce = ch.maxIce;
    const startIce = Math.max(1, Math.min(maxIce, this.dip.startIce + ch.baseIceDelta));
    return {
      x: PLAYER_START_X,
      y: PLAYER_START_Y,
      vx: 0,
      vy: 0,
      ice: startIce,
      maxIce,
      fizz: 30,
      overfizz: 0,
      overfizzActive: false,
      chassis: this.chassis,
      heat: 0,
      weaponLv: 1,
      crew: ['pigeon'],
      formation: 'wide',
      focusing: false,
      iframeTimer: 1.2,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirY: -1,
      fireCooldown: 0,
      pigeonCooldown: 0,
      jellyCooldown: 0,
      pufferCooldown: 0,
      pufferPuffTimer: 0,
      mantisCooldown: 0,
      mantisPunchTimer: 0,
      heronCooldown: 0,
      heronStrikeTimer: 0,
      octopusCooldown: 0,
      octopusPulseTimer: 0,
      bank: 0,
      wobble: 0,
      crackSeed: 1,
    };
  }

  private initStars(): void {
    this.stars = [];
    for (let i = 0; i < 72; i++) {
      const layer = (i % 3) as 0 | 1 | 2;
      this.stars.push({
        x: this.fxRng.next() * GAME_W,
        y: this.fxRng.next() * GAME_H,
        size: layer === 0 ? 1.5 : layer === 1 ? 2.4 : 3.2,
        speed: layer === 0 ? 32 : layer === 1 ? 74 : 138,
        layer,
        color:
          i % 7 === 0 ? PALETTE.iceCyan : i % 11 === 0 ? PALETTE.archYellow : PALETTE.cream,
        twinkle: this.fxRng.next() * Math.PI * 2,
      });
    }
  }

  private resizeCanvas(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = GAME_W * dpr;
    this.canvas.height = GAME_H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private handleResize = (): void => {
    this.resizeCanvas();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (this.capturingKey) return;

    this.audio.unlock();
    const code = e.code;

    // Coin-op insert coin key [5] works everywhere!
    if (code === 'Digit5') {
      this.insertCoin();
      return;
    }

    // Wake up cleanly from Attract-Mode Demo or Replay
    if (this.attractDemo || this.replayPlaying) {
      if (isPureModifierKey(e.key)) return;
      this.stopAttractDemo();
      return;
    }

    if (this.state === 'title') {
      if (this.modalOpen || this.leaderboardOpen || isPureModifierKey(e.key)) return;
      this.attractIdleTimer = 0;
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startGame('campaign');
      }
      return;
    }

    if (
      this.state === 'playing' ||
      this.state === 'warning' ||
      this.state === 'stage_intro' ||
      this.state === 'cutin' ||
      this.state === 'continue' ||
      this.state === 'stage_clear'
    ) {
      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
        if (code === 'Space' && (e.target as HTMLElement | null)?.tagName === 'BUTTON') {
          (e.target as HTMLElement).blur();
        }
      }
    }

    if (e.repeat) {
      this.keys.add(code);
      return;
    }

    this.keys.add(code);

    if (this.state === 'stage_intro' && (code === 'Space' || code === 'Enter')) {
      this.skipPostcard();
      return;
    }

    if (this.state === 'stage_clear' && this.clearElapsed >= 1.2 && (code === 'Space' || code === 'Enter')) {
      this.advanceAfterStageClear();
      return;
    }

    if (matchesPlayerAction(code, this.keyBindings, 'pause', true)) {
      if (this.state === 'playing' || this.state === 'paused' || this.state === 'warning') {
        this.togglePause();
      }
      return;
    }

    if (this.state === 'playing' || this.state === 'warning') {
      if (matchesPlayerAction(code, this.keyBindings, 'formation', true)) {
        this.toggleFormation();
      } else if (matchesPlayerAction(code, this.keyBindings, 'dash', true)) {
        this.tryFizzDash();
      } else if (matchesPlayerAction(code, this.keyBindings, 'super', true)) {
        this.triggerIpo();
      }
    } else if (this.state === 'continue' && (code === 'Space' || code === 'Enter')) {
      this.useContinue();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
  };

  private mapClientToLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = GAME_W / Math.max(1, rect.width);
    const sy = GAME_H / Math.max(1, rect.height);
    return {
      x: clamp((clientX - rect.left) * sx, 24, GAME_W - 24),
      y: clamp((clientY - rect.top) * sy, 36, GAME_H - 36),
    };
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (this.activeTouchId !== e.pointerId) return;
      e.preventDefault();
      const pt = this.mapClientToLogical(e.clientX, e.clientY);
      const dx = pt.x - this.touchLastX;
      const dy = pt.y - this.touchLastY;
      this.touchLastX = pt.x;
      this.touchLastY = pt.y;
      if (this.state === 'playing' || this.state === 'warning') {
        const gain = this.player.focusing || this.touchFocusHeld ? 0.85 : 1.18;
        this.player.x = clamp(this.player.x + dx * gain, 26, GAME_W - 26);
        this.player.y = clamp(this.player.y + dy * gain, 44, GAME_H - 42);
        this.player.bank += (clamp(dx / 8, -1, 1) - this.player.bank) * 0.45;
        this.touchedThisTick = true;
      }
      return;
    }
    const pt = this.mapClientToLogical(e.clientX, e.clientY);
    this.pointerX = pt.x;
    this.pointerY = pt.y;
    this.pointerActive = true;
    if (this.state === 'title' && !this.attractDemo) this.attractIdleTimer = 0;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.attractDemo || this.replayPlaying) {
      this.stopAttractDemo();
      return;
    }
    if (this.state === 'stage_intro') {
      this.skipPostcard();
      return;
    }
    if (this.state === 'stage_clear' && this.clearElapsed >= 1.2) {
      this.advanceAfterStageClear();
      return;
    }
    if (e.pointerType === 'touch') {
      this.touchDetected = true;
      e.preventDefault();
      if (this.state === 'playing' || this.state === 'warning') {
        const pt = this.mapClientToLogical(e.clientX, e.clientY);
        this.activeTouchId = e.pointerId;
        this.touchLastX = pt.x;
        this.touchLastY = pt.y;
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore unsupported pointer capture environments
        }
        this.emitHud();
      }
      return;
    }
    if (this.state !== 'playing' && this.state !== 'warning') return;
    if (e.button === 2) {
      e.preventDefault();
      this.tryFizzDash();
      return;
    }
    const pt = this.mapClientToLogical(e.clientX, e.clientY);
    this.pointerX = pt.x;
    this.pointerY = pt.y;
    this.pointerActive = true;

    const now = performance.now();
    if (now - this.lastClickTime < 280) {
      this.triggerIpo();
    }
    this.lastClickTime = now;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activeTouchId === e.pointerId) {
      this.activeTouchId = null;
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.state === 'playing' || this.state === 'warning') e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    this.audio.stop();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  // ---------- Public UI Commands ----------

  public setLeaderboardOpen(open: boolean): void {
    this.leaderboardOpen = open;
    this.attractIdleTimer = 0;
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    this.attractIdleTimer = 0;
  }

  public setCapturingKey(capturing: boolean): void {
    this.capturingKey = capturing;
  }

  public setMenuNavHandler(
    handler: ((dir: 'up' | 'down' | 'left' | 'right' | 'confirm') => void) | null,
  ): void {
    this.onMenuNav = handler;
  }

  public setTouchFocus(held: boolean): void {
    this.touchFocusHeld = Boolean(held);
  }

  public triggerDash(): void {
    if (this.state !== 'playing' && this.state !== 'warning') return;
    this.tryFizzDash();
  }

  public setKeyBindings(bindings: KeyBindings): void {
    this.keyBindings = { ...bindings };
    saveSettings({ keyBindings: this.keyBindings });
    this.emitHud();
  }

  public setHighContrastBullets(on: boolean): void {
    this.highContrastBullets = Boolean(on);
    saveSettings({ highContrastBullets: this.highContrastBullets });
    this.emitHud();
  }

  public setReducedFlash(on: boolean): void {
    this.reducedFlash = Boolean(on);
    saveSettings({ reducedFlash: this.reducedFlash });
    this.emitHud();
  }

  public setGamepadVibration(on: boolean): void {
    this.gamepadVibration = Boolean(on);
    saveSettings({ gamepadVibration: this.gamepadVibration });
    this.emitHud();
  }

  public insertCoin(): void {
    this.audio.unlock();
    this.audio.playSfx('coin');
    this.credits = Math.min(9, this.credits + 1);
    this.attractIdleTimer = 0;
    this.emitHud();
  }

  public setChassis(id: ChassisId): void {
    this.chassis = sanitizeChassisId(id);
    this.player.chassis = this.chassis;
    saveSettings({ chassis: this.chassis });
    this.emitHud();
  }

  public setCabinetTheme(id: CabinetThemeId): void {
    const clean = sanitizeCabinetTheme(id);
    if (!isThemeUnlocked(clean, this.unlockedTrophies.length)) return;
    this.cabinetTheme = clean;
    saveSettings({ cabinetTheme: clean });
    this.emitHud();
  }

  public setCrewLoadout(loadout: readonly CompanionCrewId[]): void {
    this.crewLoadout = sanitizeCrewLoadout(loadout);
    saveSettings({ crewLoadout: [...this.crewLoadout] });
    this.emitHud();
  }

  public setLoop2Policy(policy: Loop2Policy): void {
    this.loop2Policy = sanitizeLoop2Policy(policy);
    saveSettings({ loop2Policy: this.loop2Policy });
    this.emitHud();
  }

  public saveLastRunAsDemo(): boolean {
    if (!this.lastReplayCode) return false;
    saveBestReplayCode(this.lastReplayCode);
    this.hasSavedDemo = true;
    this.emitHud();
    return true;
  }

  private restorePreReplaySettings(): void {
    if (!this.preReplaySettings) return;
    this.chassis = this.preReplaySettings.chassis;
    this.dip = { ...this.preReplaySettings.dip };
    this.crt = this.preReplaySettings.crt;
    this.preReplaySettings = null;
  }

  public startReplay(code: string, isDemo = false, allowShortDemo = true): boolean {
    const decoded = decodeReplay(code);
    if (!decoded) return false;
    if (isDemo && !allowShortDemo && !isUsableSavedDemoTicks(decoded.ticks.length)) {
      return false;
    }
    this.audio.unlock();
    this.attractIdleTimer = 0;
    if (!this.preReplaySettings) {
      this.preReplaySettings = {
        chassis: this.chassis,
        dip: { ...this.dip },
        crt: this.crt,
      };
    }
    this.replayPlaying = true;
    this.attractDemo = isDemo;
    this.replayTicks = decoded.ticks;
    this.replayCursor = 0;
    this.replayHeader = decoded.header;
    this.runSeed = decoded.header.seed;
    this.simRng = createRng(this.runSeed);
    this.mode = decoded.header.mode;
    this.chassis = decoded.header.chassis;
    this.dip = { ...decoded.header.dip };
    this.crt = this.dip.visualFilter === 'crt';
    if (decoded.header.mode === 'daily') {
      this.dailyConfig = getDailyConfig(decoded.header.dailyDate);
    }
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.comboHistory = Array(32).fill(1);
    this.medalStep = 0;
    this.arches = 0;
    this.enemiesListed = 0;
    this.rankLevel = 0;
    this.bossRushStep = 0;
    this.runElapsedMs = 0;
    this.caravanTimeLeft = CARAVAN_DURATION_SEC;
    this.continuesLeft = 0;
    this.continuesUsed = 0;
    this.heronParryCount = 0;
    this.octopusMarkedKills = 0;
    this.currentLoop = 1;
    this.loopReached = 1;
    this.returnStageIndex = 0;
    this.loop2ContinuesUsed = 0;
    this.tlbActive = false;
    this.tlbDefeated = false;
    this.bossRushEx = false;
    this.laneSignal = createIdleLaneSignal();
    this.loop2IntroBanner = false;
    this.dashedTollGroups.clear();
    this.player = this.makeInitialPlayer();
    this.clearArenaEntities();
    if (this.mode === 'endless') {
      this.player.crew = buildActiveCrewOrder(this.crewLoadout);
      this.player.weaponLv = 2;
      this.beginStage(0);
    } else if (this.mode === 'boss_rush') {
      this.player.crew = buildActiveCrewOrder(this.crewLoadout);
      this.player.weaponLv = 3;
      this.player.fizz = 50;
      this.startBossRushEncounter(0);
    } else if (this.mode === 'caravan') {
      this.player.crew = buildActiveCrewOrder(this.crewLoadout);
      this.player.weaponLv = 3;
      this.stageIndex = 1;
      this.waves = buildCaravanWaves();
      this.state = 'playing';
      if (!isDemo) this.audio.playBgm('caravan');
    } else if (this.mode === 'daily') {
      this.stageIndex = this.dailyConfig.stageIndex;
      this.waves = buildDailyWaves(this.dailyConfig);
      this.state = 'playing';
      if (!isDemo) this.audio.playBgm(STAGES[this.stageIndex].bgm);
    } else {
      this.beginStage(0);
    }
    if (this.state === 'stage_intro') this.state = 'playing';
    this.emitHud();
    return true;
  }

  private startAttractDemo(): void {
    const saved = loadBestReplayCode();
    if (saved && this.startReplay(saved, true, false)) {
      return;
    }
    this.mode = 'campaign';
    this.attractDemo = true;
    this.replayPlaying = false;
    this.boss = null;
    this.warningTimer = 0;
    this.clearElapsed = 0;
    this.clearTimer = 0;
    this.tally = null;
    this.ipoActiveTimer = 0;
    this.heatwaveActive = false;
    this.heatwaveTimer = 0;
    this.simRng = createRng(19940819);
    this.stageIndex = 0;
    this.stageTime = 0;
    this.endlessLoop = 0;
    this.currentLoop = 1;
    this.loopReached = 1;
    this.returnStageIndex = 0;
    this.loop2ContinuesUsed = 0;
    this.tlbActive = false;
    this.tlbDefeated = false;
    this.bossRushEx = false;
    this.laneSignal = createIdleLaneSignal();
    this.loop2IntroBanner = false;
    this.dashedTollGroups.clear();
    this.score = 0;
    this.combo = 0;
    this.multiplier = 1;
    this.medalStep = 0;
    this.arches = 0;
    this.player = this.makeInitialPlayer();
    this.player.crew = ['pigeon', 'jellyfish'];
    this.player.weaponLv = 2;
    this.clearArenaEntities();
    this.waves = STAGES[0].waves();
    this.state = 'playing';
    this.emitHud();
  }

  public exitDemoToTitle(silent = false): void {
    if (!this.attractDemo && !this.replayPlaying) return;
    this.attractDemo = false;
    this.replayPlaying = false;
    this.replayTicks = [];
    this.replayCursor = 0;
    this.replayHeader = null;
    this.restorePreReplaySettings();
    this.attractIdleTimer = 0;
    if (silent) {
      this.mode = 'campaign';
      this.clearArenaEntities();
      this.state = 'title';
      this.stageIndex = 0;
      this.stageTime = 0;
      this.endlessLoop = 0;
      this.currentLoop = 1;
      this.loopReached = 1;
      this.returnStageIndex = 0;
      this.loop2ContinuesUsed = 0;
      this.tlbActive = false;
      this.tlbDefeated = false;
      this.bossRushEx = false;
      this.laneSignal = createIdleLaneSignal();
      this.loop2IntroBanner = false;
      this.dashedTollGroups.clear();
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.comboTimer = 0;
      this.multiplier = 1;
      this.comboHistory = Array(32).fill(1);
      this.medalStep = 0;
      this.nextExtendIdx = 0;
      this.extendBannerTimer = 0;
      this.arches = 0;
      this.enemiesListed = 0;
      this.playTimeSec = 0;
      this.continuesLeft = MAX_CONTINUES;
      this.continuesUsed = 0;
      this.stageClearBonus = 0;
      this.stageArches = 0;
      this.stageNoMiss = true;
      this.stageHits = 0;
      this.stageStartScore = 0;
      this.stageContinuesUsed = 0;
      this.heronParryCount = 0;
      this.octopusMarkedKills = 0;
      this.tally = null;
      this.player = this.makeInitialPlayer();
      this.dialogue = null;
      this.lastDialogueKey = null;
      this.audio.playBgm('title');
      this.emitHud();
      return;
    }
    this.returnToTitle();
  }

  private stopAttractDemo(): void {
    this.exitDemoToTitle(false);
  }

  private checkTrophies(
    extra: Parameters<typeof evaluateTrophies>[0] extends infer T ? Partial<T> : never = {},
  ): void {
    if (this.attractDemo || this.replayPlaying || this.mode === 'practice') return;
    const newlyEarned = evaluateTrophies(
      {
        mode: this.mode,
        chassis: this.chassis,
        difficulty: this.dip.difficulty,
        crewCount: this.player.crew.length,
        medalStep: this.medalStep,
        maxIpoConvert: this.maxIpoConvert,
        overfizz: this.player.overfizz,
        secretPropsDestroyed: this.secretPropsDestroyed,
        score: this.score,
        rank: this.computeRank(),
        oneCC: this.state === 'victory' && isAuthenticOneCC(this.continuesUsed, this.dip),
        ...extra,
      },
      new Set(this.unlockedTrophies),
    );
    if (newlyEarned.length > 0) {
      const res = unlockTrophies(newlyEarned);
      this.unlockedTrophies = res.unlocked;
      if (res.newlyAdded.length > 0) {
        this.recentTrophyId = res.newlyAdded[0];
        this.recentTrophyTimer = 3.2;
        this.audio.playSfx('stamp');
      }
    }
  }

  private finalizeReplay(): void {
    if (this.attractDemo || this.replayPlaying || this.mode === 'practice') return;
    if (this.replayRecording.length === 0) return;
    const header: ReplayHeader = {
      v: 1,
      mode: this.mode,
      seed: this.runSeed,
      chassis: this.chassis,
      dip: { ...this.dip },
      ...(this.mode === 'daily' ? { dailyDate: this.dailyConfig.dateKey } : {}),
      score: this.score,
      rank: this.computeRank(),
      initials: 'UMI',
      totalTicks: this.replayRecording.length,
    };
    this.lastReplayCode = encodeReplay(header, this.replayRecording);
  }

  private enterEndState(victory: boolean): void {
    if (this.attractDemo || this.replayPlaying) {
      this.stopAttractDemo();
      return;
    }
    this.state = victory ? 'victory' : 'gameover';
    this.audio.playBgm(victory ? (this.tlbDefeated ? 'true_victory' : 'victory') : 'none');
    if (victory && this.mode !== 'practice') {
      const rank = this.computeRank();
      if (this.tlbDefeated) {
        this.speak('victory_true', 8.0);
      } else {
        this.speak(rank === 'S' || rank === 'SSS' ? 'victory_s' : 'victory_normal', 8.0);
      }
    }
    this.finalizeReplay();
    this.checkTrophies({ victory });
    this.emitHud();
  }

  public startGame(
    mode: GameMode,
    practiceCfg?: PracticeConfig,
    opts?: { bossRushEx?: boolean },
  ): void {
    this.audio.unlock();
    if (this.attractDemo || this.replayPlaying) {
      this.attractDemo = false;
      this.replayPlaying = false;
      this.replayTicks = [];
      this.replayCursor = 0;
      this.replayHeader = null;
    }
    this.restorePreReplaySettings();
    this.attractIdleTimer = 0;
    if (mode !== 'practice') {
      if (this.credits <= 0) this.credits = 1;
      this.credits = Math.max(0, this.credits - 1);
      this.audio.playSfx('coin');
    } else {
      this.audio.playSfx('ui');
    }
    this.mode = mode;
    this.currentLoop = 1;
    this.loopReached = 1;
    this.returnStageIndex = 0;
    this.loop2ContinuesUsed = 0;
    this.tlbActive = false;
    this.tlbDefeated = false;
    this.bossRushEx = mode === 'boss_rush' && Boolean(opts?.bossRushEx);
    this.laneSignal = createIdleLaneSignal();
    this.loop2IntroBanner = false;
    this.dashedTollGroups.clear();

    if (mode === 'daily') {
      this.dailyConfig = getDailyConfig(getUtcDateKey());
      this.runSeed = this.dailyConfig.seed;
    } else {
      this.runSeed = ((Date.now() ^ 0x5f3759df) >>> 0) || 19940819;
    }
    this.simRng = createRng(this.runSeed);
    this.replayRecording = [];
    this.lastReplayCode = null;
    this.overfizzIdleTimer = 0;
    this.ipoConvertCount = 0;
    this.maxIpoConvert = 0;
    this.secretPropsDestroyed = 0;
    this.heronParryCount = 0;
    this.octopusMarkedKills = 0;

    this.hiScore = mode === 'practice' ? 0 : Math.max(this.hiScore, this.readHiScore(mode));
    this.stageIndex = 0;
    this.endlessLoop = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.comboHistory = Array(32).fill(1);
    this.medalStep = 0;
    this.nextExtendIdx = 0;
    this.extendBannerTimer = 0;
    this.arches = 0;
    this.enemiesListed = 0;
    this.playTimeSec = 0;
    this.rankLevel = 0;
    this.bossRushStep = 0;
    this.bossRushDelay = 0;
    this.runElapsedMs = 0;
    this.caravanTimeLeft = CARAVAN_DURATION_SEC;
    this.continuesLeft =
      mode === 'boss_rush' || mode === 'caravan' || mode === 'daily' ? 0 : MAX_CONTINUES;
    this.continuesUsed = 0;
    this.stageClearBonus = 0;
    this.stageArches = 0;
    this.stageNoMiss = true;
    this.stageHits = 0;
    this.stageStartScore = 0;
    this.stageContinuesUsed = 0;
    this.heronParryCount = 0;
    this.octopusMarkedKills = 0;
    this.tally = null;
    this.spokeEnemyHint = false;
    this.spokeHeatwave = false;
    this.spokeHighGraze = false;
    this.player = this.makeInitialPlayer();

    if (mode !== 'practice') {
      this.checkTrophies({ runStarted: true });
    }

    if (mode === 'endless') {
      this.player.crew = buildActiveCrewOrder(this.crewLoadout);
      this.player.weaponLv = 2;
      this.checkTrophies();
    } else if (mode === 'boss_rush') {
      this.player.crew = buildActiveCrewOrder(this.crewLoadout);
      this.player.weaponLv = 3;
      this.player.fizz = 50;
      this.player.ice = this.player.maxIce;
      this.clearArenaEntities();
      this.startBossRushEncounter(0);
      return;
    } else if (mode === 'caravan') {
      this.player.crew = buildActiveCrewOrder(this.crewLoadout);
      this.player.weaponLv = 3;
      this.player.fizz = 40;
      this.clearArenaEntities();
      this.stageIndex = 1;
      this.stageTime = 0;
      this.stageArches = 0;
      this.stageNoMiss = true;
      this.waves = buildCaravanWaves();
      this.state = 'playing';
      this.audio.playBgm('caravan');
      this.emitHud();
      return;
    } else if (mode === 'daily') {
      if (this.hasDailyMod('armor_convoy')) {
        this.player.crew = ['pigeon', 'mantis'];
      }
      if (this.hasDailyMod('glass_cannon')) {
        this.player.ice = Math.min(2, this.player.maxIce);
      }
      this.player.weaponLv = 2;
      this.clearArenaEntities();
      this.stageIndex = this.dailyConfig.stageIndex;
      this.stageTime = 0;
      this.stageArches = 0;
      this.stageNoMiss = true;
      this.waves = buildDailyWaves(this.dailyConfig);
      this.state = 'playing';
      this.audio.playBgm(STAGES[this.stageIndex].bgm);
      this.emitHud();
      return;
    } else if (mode === 'practice') {
      this.practiceConfig = sanitizePracticeConfig(practiceCfg ?? this.practiceConfig);
      this.player.crew = [...this.practiceConfig.crew];
      this.player.weaponLv = this.practiceConfig.weaponLv;
      this.player.ice = this.player.maxIce;
      this.player.fizz = 50;
      this.clearArenaEntities();
      if (this.practiceConfig.stageIndex === 4) {
        this.stageIndex = 3;
        this.returnStageIndex = 3;
        this.tlbActive = true;
        this.stageArches = 0;
        this.stageNoMiss = true;
        this.stageHits = 0;
        this.stageStartScore = this.score;
        this.stageContinuesUsed = 0;
        if (this.practiceConfig.startAtBoss) {
          this.stageTime = RETURN_SECTORS[3].durationSec;
          this.waves = [];
          this.beginBossWarning('tlb-fortress', 1.0);
          return;
        }
        this.stageTime = 0;
        this.waves = buildTlbSprintWaves();
        this.heatwaveActive = false;
        this.heatwaveTimer = 4.5;
        this.state = 'stage_intro';
        this.introTimer = 3.2;
        this.audio.playBgm('stage4');
        this.speak('tlb_warn', 4.5);
        this.emitHud();
        return;
      }
      if (this.practiceConfig.startAtBoss) {
        this.stageIndex = this.practiceConfig.stageIndex;
        this.stageTime = STAGES[this.stageIndex].durationSec;
        this.stageArches = 0;
        this.stageNoMiss = true;
        this.waves = [];
        this.beginBossWarning();
        return;
      }
      this.beginStage(this.practiceConfig.stageIndex);
      return;
    }

    this.clearArenaEntities();
    this.beginStage(0);
  }

  private startBossRushEncounter(stepIdx: number): void {
    const encounters = this.getBossRushEncounters();
    const enc = encounters[stepIdx];
    if (!enc) {
      this.enterEndState(true);
      return;
    }
    this.bossRushStep = stepIdx;
    this.bossRushDelay = 0;
    this.stageIndex = enc.stageIndex === 4 ? 3 : enc.stageIndex;
    this.tlbActive = enc.bossKind === 'tlb-fortress';
    if (this.tlbActive) this.returnStageIndex = 3;
    this.stageTime = 0;
    this.enemies = [];
    this.bullets = [];
    this.boss = null;
    this.bossSpawned = true;
    this.heatwaveActive = false;
    this.player.heat = 0;

    if (enc.kind === 'midboss' && enc.enemyKind) {
      this.state = 'playing';
      if (!this.attractDemo) this.audio.playBgm('caravan');
      this.spawnEnemy({
        kind: enc.enemyKind,
        x: GAME_W / 2,
        y: -80,
        isMidBoss: true,
        motion: 'midboss',
        hpMult: enc.hpMult,
        dropsArch: true,
        dropsSoda: true,
      });
    } else if (enc.kind === 'boss' && enc.bossKind) {
      this.beginBossWarning(enc.bossKind, enc.hpMult);
    }
    this.emitHud();
  }

  private clearArenaEntities(): void {
    this.enemies = [];
    this.bullets = [];
    this.pickups = [];
    this.foams = [];
    this.particles = [];
    this.muzzleFlashes = [];
    this.scoreFloats = [];
    this.popups = [];
    this.skillBanner = null;
    this.bgProps = [];
    this.formations.clear();
    this.boss = null;
    this.bossSpawned = false;
    this.pendingBossKind = null;
    this.pendingBossHpMult = 1;
    this.bossRushDelay = 0;
    this.ipoActiveTimer = 0;
    this.cutinTimer = 0;
    this.warningTimer = 0;
    this.bossSlowmoTimer = 0;
    this.screenFlash = 0;
    this.heatwaveActive = false;
    this.heatwaveTimer = 0;
  }

  private beginStage(index: number): void {
    this.stageIndex = index;
    this.stageTime = 0;
    this.stageArches = 0;
    this.stageNoMiss = true;
    this.stageHits = 0;
    this.stageStartScore = this.score;
    this.stageContinuesUsed = 0;
    this.enemies = [];
    this.bullets = [];
    this.foams = [];
    this.muzzleFlashes = [];
    this.formations.clear();
    this.boss = null;
    this.bossSpawned = false;
    this.warningTimer = 0;
    this.tally = null;
    this.waves = STAGES[index].waves();
    this.laneSignal = createIdleLaneSignal();
    this.dashedTollGroups.clear();
    this.loop2IntroBanner = false;
    this.heatwaveActive = false;
    this.heatwaveTimer = 7;
    this.player.heat = 0;
    this.state = 'stage_intro';
    this.introTimer = 3.2;
    if (!this.attractDemo) this.audio.playBgm(STAGES[index].bgm);
    if (this.mode === 'endless' && index === 0 && this.endlessLoop === 0) {
      this.speak('endless_start', 4.5);
    } else if (index === 0) {
      this.speak('s1_start', 4.5);
    } else if (index === 1) {
      this.speak('s2_start', 4.5);
    } else if (index === 2) {
      this.speak('s3_start', 4.5);
    } else {
      this.speak('s4_start', 4.5);
    }
    this.emitHud();
  }

  private beginReturnStage(returnIdx: 0 | 1 | 2 | 3): void {
    this.returnStageIndex = returnIdx;
    const sector = RETURN_SECTORS[returnIdx];
    this.stageIndex = sector.stageIndex;
    this.tlbActive = returnIdx === 3;
    this.stageTime = 0;
    this.stageArches = 0;
    this.stageNoMiss = true;
    this.stageHits = 0;
    this.stageStartScore = this.score;
    this.stageContinuesUsed = 0;
    this.enemies = [];
    this.bullets = [];
    this.foams = [];
    this.muzzleFlashes = [];
    this.formations.clear();
    this.boss = null;
    this.bossSpawned = false;
    this.pendingBossKind = null;
    this.pendingBossHpMult = 1;
    this.warningTimer = 0;
    this.tally = null;
    this.laneSignal = createIdleLaneSignal();
    this.dashedTollGroups.clear();
    this.waves = returnIdx === 3 ? buildTlbSprintWaves() : STAGES[sector.stageIndex].waves();
    this.heatwaveActive = false;
    this.heatwaveTimer = returnIdx === 3 ? 4.5 : 7;
    this.player.heat = 0;
    this.state = 'stage_intro';
    this.introTimer = 3.2;
    if (!this.attractDemo) this.audio.playBgm(sector.bgm);
    if (returnIdx === 0) {
      this.loop2IntroBanner = true;
      this.speak('loop2_enter', 4.8);
    } else if (returnIdx === 2) {
      this.loop2IntroBanner = false;
      this.speak('s4_start', 4.5);
    } else if (returnIdx === 3) {
      this.loop2IntroBanner = false;
      this.speak('tlb_warn', 4.5);
    } else {
      this.loop2IntroBanner = false;
      this.speak('s2_start', 4.5);
    }
    this.emitHud();
  }

  public skipPostcard(): void {
    if (this.state !== 'stage_intro') return;
    this.audio.unlock();
    this.audio.playSfx('ui');
    this.state = 'playing';
    this.introTimer = 0;
    this.loop2IntroBanner = false;
    this.emitHud();
  }

  public togglePause(): void {
    if (this.attractDemo || this.replayPlaying) {
      this.stopAttractDemo();
      return;
    }
    if (this.state === 'playing' || this.state === 'warning') {
      this.state = 'paused';
      this.audio.playSfx('ui');
      this.emitHud();
    } else if (this.state === 'paused') {
      this.state = this.warningTimer > 0 ? 'warning' : 'playing';
      this.audio.playSfx('ui');
      this.emitHud();
    }
  }

  public resume(): void {
    if (this.attractDemo || this.replayPlaying) {
      this.stopAttractDemo();
      return;
    }
    if (this.state === 'paused') {
      this.state = this.warningTimer > 0 ? 'warning' : 'playing';
      this.audio.playSfx('ui');
      this.emitHud();
    }
  }

  public toggleFormation(): void {
    if (this.state !== 'playing' && this.state !== 'warning') return;
    this.player.formation = this.player.formation === 'wide' ? 'focus' : 'wide';
    this.audio.playSfx('ui');
    const dict = getDict(this.lang);
    const isWide = this.player.formation === 'wide';
    this.showSkillBanner(
      isWide ? dict.hud.skillWide : dict.hud.skillFocus,
      '',
      isWide ? PALETTE.slugBlue : PALETTE.slugCoral,
      1.4,
    );
    this.emitHud();
  }

  public useContinue(): void {
    if (this.state !== 'continue' || this.continuesLeft <= 0) return;
    this.audio.unlock();
    this.audio.playSfx('coin');
    this.audio.playSfx('powerup');
    this.continuesLeft -= 1;
    this.continuesUsed += 1;
    this.stageContinuesUsed += 1;
    if (this.currentLoop === 2) this.loop2ContinuesUsed += 1;
    if (this.credits > 0) this.credits -= 1;
    this.player.ice = PLAYER_START_ICE;
    this.player.fizz = 75;
    this.player.heat = 0;
    this.player.iframeTimer = 2.8;
    this.clearEnemyBulletsToFries(this.player.x, this.player.y, 900, false);
    this.compactBullets();
    this.state = this.warningTimer > 0 ? 'warning' : 'playing';
    this.emitHud();
  }

  public giveUpContinue(): void {
    if (this.state !== 'continue') return;
    this.enterEndState(false);
  }

  public returnToTitle(): void {
    this.audio.playSfx('ui');
    this.attractDemo = false;
    this.attractIdleTimer = 0;
    this.replayPlaying = false;
    this.replayTicks = [];
    this.replayCursor = 0;
    this.replayHeader = null;
    this.restorePreReplaySettings();
    this.mode = 'campaign';
    this.clearArenaEntities();
    this.state = 'title';
    this.stageIndex = 0;
    this.stageTime = 0;
    this.endlessLoop = 0;
    this.currentLoop = 1;
    this.loopReached = 1;
    this.returnStageIndex = 0;
    this.loop2ContinuesUsed = 0;
    this.tlbActive = false;
    this.tlbDefeated = false;
    this.bossRushEx = false;
    this.laneSignal = createIdleLaneSignal();
    this.loop2IntroBanner = false;
    this.dashedTollGroups.clear();
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.comboHistory = Array(32).fill(1);
    this.medalStep = 0;
    this.nextExtendIdx = 0;
    this.extendBannerTimer = 0;
    this.arches = 0;
    this.enemiesListed = 0;
    this.playTimeSec = 0;
    this.continuesLeft = MAX_CONTINUES;
    this.continuesUsed = 0;
    this.stageClearBonus = 0;
    this.stageArches = 0;
    this.stageNoMiss = true;
    this.stageHits = 0;
    this.stageStartScore = 0;
    this.stageContinuesUsed = 0;
    this.heronParryCount = 0;
    this.octopusMarkedKills = 0;
    this.tally = null;
    this.player = this.makeInitialPlayer();
    this.dialogue = null;
    this.lastDialogueKey = null;
    this.audio.playBgm('title');
    this.emitHud();
  }

  public setLang(lang: Lang): void {
    this.lang = lang;
    saveSettings({ lang });
    if (this.state === 'title' && !this.attractDemo) this.attractIdleTimer = 0;
    if (this.dialogue && this.lastDialogueKey) {
      const updated = getDialogue(this.lang, this.lastDialogueKey);
      this.dialogue = {
        ...this.dialogue,
        speaker: updated.speaker,
        text: updated.text,
      };
    }
    this.emitHud();
  }

  public setControlMode(mode: ControlMode): void {
    this.controlMode = mode;
    saveSettings({ controlMode: mode });
    if (this.state === 'title' && !this.attractDemo) this.attractIdleTimer = 0;
    this.emitHud();
  }

  public setCrt(crt: boolean): void {
    this.crt = crt;
    this.dip = { ...this.dip, visualFilter: crt ? 'crt' : 'clean' };
    saveSettings({ crt, dip: this.dip });
    if (this.state === 'title' && !this.attractDemo) this.attractIdleTimer = 0;
    this.emitHud();
  }

  public setDipSettings(partial: Partial<DipSettings>): void {
    this.dip = sanitizeDipSettings({ ...this.dip, ...partial }, this.crt);
    this.crt = this.dip.visualFilter === 'crt';
    saveSettings({ dip: this.dip, crt: this.crt });
    this.emitHud();
  }

  public resetDipSettings(): void {
    this.dip = { ...DEFAULT_DIP_SETTINGS };
    this.crt = this.dip.visualFilter === 'crt';
    saveSettings({ dip: this.dip, crt: this.crt });
    this.emitHud();
  }

  public getDipSettings(): DipSettings {
    return { ...this.dip };
  }

  public getRankLevel(): number {
    return this.rankLevel;
  }

  public setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
    saveSettings({ muted });
    this.emitHud();
  }

  public setVolume(volume: number): void {
    const v = clamp(volume, 0, 1);
    this.audio.setVolume(v);
    saveSettings({ volume: v });
    this.emitHud();
  }

  public triggerIpo(): void {
    if (this.attractDemo) return;
    if ((this.state !== 'playing' && this.state !== 'warning') || this.player.fizz < FIZZ_MAX || this.ipoActiveTimer > 0) {
      return;
    }
    const overBonus = this.player.overfizz > 0.1 ? Math.round(this.player.overfizz * 12000) : 0;
    if (overBonus > 0) {
      this.score += overBonus;
      this.addScoreFloat(this.player.x, this.player.y - 36, `+${overBonus}`, PALETTE.archYellow, 1.35);
    }
    this.player.fizz = 0;
    this.player.overfizz = 0;
    this.player.overfizzActive = false;
    this.overfizzIdleTimer = 0;
    this.ipoConvertCount = 0;
    this.multiplier = this.calcMultiplier(this.combo);
    this.player.heat = Math.max(0, this.player.heat - 60);
    this.player.iframeTimer = Math.max(this.player.iframeTimer, IPO_ACTIVE_TIME + 0.7);
    this.cutinTimer = IPO_CUTIN_TIME;
    this.state = 'cutin';
    this.screenFlash = 0.55;
    this.audio.playSfx('ipo');
    this.speak('ipo_cast', 4.2);
    this.emitHud();
  }

  private showSkillBanner(text: string, sub: string, accent: string, duration = 1.75): void {
    if (this.attractDemo) return;
    this.skillBanner = {
      text,
      sub,
      accent,
      life: duration,
      maxLife: duration,
    };
  }

  private speak(key: DialogueKey, duration = 4.2): void {
    if (this.attractDemo) return;
    this.lastDialogueKey = key;
    const line = getDialogue(this.lang, key);
    this.dialogue = {
      id: this.nextDialogueId++,
      speaker: line.speaker,
      text: line.text,
      timer: duration,
    };
  }

  // ---------- Main Fixed-Step Loop ----------

  private rumble(intensity: 'light' | 'medium' | 'heavy'): void {
    this.gamepad.rumbleSlot(0, intensity, this.gamepadVibration && !this.reducedFlash);
  }

  private pollGamepadInputs(): void {
    const [pad] = this.gamepad.pollAll();
    this.lastPadSample = pad;
    if (pad.connected !== this.wasPadConnected) {
      this.wasPadConnected = pad.connected;
      this.emitHud();
    }
    if (!pad.connected) return;

    if (pad.coinPressed) {
      this.insertCoin();
      return;
    }

    if ((this.attractDemo || this.replayPlaying) && (pad.confirmPressed || pad.pausePressed || pad.dashPressed || pad.superPressed)) {
      this.stopAttractDemo();
      return;
    }

    if (this.state === 'title') {
      if (!this.modalOpen && !this.leaderboardOpen && pad.confirmPressed) {
        this.audio.unlock();
        this.startGame('campaign');
      }
      return;
    }

    if (this.state === 'stage_intro' && pad.confirmPressed) {
      this.skipPostcard();
      return;
    }
    if (this.state === 'stage_clear' && this.clearElapsed >= 1.2 && pad.confirmPressed) {
      this.advanceAfterStageClear();
      return;
    }
    if (this.state === 'continue' && pad.confirmPressed) {
      this.useContinue();
      return;
    }
    if (this.state === 'victory' || this.state === 'gameover') {
      if (this.onMenuNav && !this.modalOpen && !this.leaderboardOpen) {
        if (pad.navUp) this.onMenuNav('up');
        else if (pad.navDown) this.onMenuNav('down');
        else if (pad.navLeft) this.onMenuNav('left');
        else if (pad.navRight) this.onMenuNav('right');
        else if (pad.confirmPressed) this.onMenuNav('confirm');
      }
      return;
    }

    if (pad.pausePressed && (this.state === 'playing' || this.state === 'warning' || this.state === 'paused')) {
      this.togglePause();
      return;
    }

    if (this.state === 'playing' || this.state === 'warning') {
      if (pad.formationPressed) this.toggleFormation();
      if (pad.dashPressed) this.tryFizzDash();
      if (pad.superPressed) this.triggerIpo();
    }
  }

  private loop = (now: number): void => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this.loop);

    this.pollGamepadInputs();

    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0), MAX_FRAME_DT);

    if (this.state !== 'paused') {
      this.accumulator += dt;
      while (this.accumulator >= FIXED_DT) {
        this.step(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }
    }

    this.draw();
  };

  private step(rawDt: number): void {
    // Slow-motion climax during boss explosion finale!
    const dt = this.bossSlowmoTimer > 0 ? rawDt * 0.38 : rawDt;
    if (this.bossSlowmoTimer > 0) {
      this.bossSlowmoTimer = Math.max(0, this.bossSlowmoTimer - rawDt);
    }

    this.time += dt;
    this.screenFlash = Math.max(0, this.screenFlash - rawDt * 2.2);
    this.extendBannerTimer = Math.max(0, this.extendBannerTimer - rawDt);
    if (this.recentTrophyTimer > 0) {
      this.recentTrophyTimer -= rawDt;
      if (this.recentTrophyTimer <= 0) this.recentTrophyId = null;
    }
    if (this.skillBanner) {
      this.skillBanner.life -= rawDt;
      if (this.skillBanner.life <= 0) this.skillBanner = null;
    }
    this.updateStarsAndProps(dt);

    if (this.dialogue) {
      this.dialogue.timer -= rawDt;
      if (this.dialogue.timer <= 0) this.dialogue = null;
    }

    if (this.state === 'title') {
      this.updateParticles(dt);
      this.updatePopups(dt);
      if (!this.leaderboardOpen && !this.modalOpen) {
        this.attractIdleTimer += rawDt;
        if (this.attractIdleTimer >= ATTRACT_IDLE_DELAY) {
          this.startAttractDemo();
        }
      }
      return;
    }

    if (this.state === 'victory' || this.state === 'gameover') {
      this.updateParticles(dt);
      this.updateScoreFloats(dt);
      this.updatePopups(dt);
      return;
    }

    if (this.state === 'stage_intro') {
      this.introTimer -= rawDt;
      this.player.wobble = Math.max(0, this.player.wobble - rawDt * 2);
      if (this.introTimer <= 0) {
        this.state = 'playing';
        this.loop2IntroBanner = false;
        this.emitHud();
      }
      return;
    }

    if (this.state === 'cutin') {
      this.cutinTimer -= rawDt;
      this.shakeMag = Math.max(this.shakeMag, 5);
      if (this.cutinTimer <= 0) {
        this.state = this.warningTimer > 0 ? 'warning' : 'playing';
        this.ipoActiveTimer = IPO_ACTIVE_TIME;
        this.shakeMag = 12;
        this.screenFlash = 0.65;
        this.executeIpoBlast();
        this.emitHud();
      }
      return;
    }

    if (this.state === 'continue') {
      this.continueTimer -= rawDt;
      if (this.continueTimer <= 0) {
        this.giveUpContinue();
      } else {
        this.hudEmitTimer += rawDt;
        if (this.hudEmitTimer >= 0.1) {
          this.hudEmitTimer = 0;
          this.emitHud();
        }
      }
      return;
    }

    if (this.state === 'stage_clear') {
      this.clearElapsed += rawDt;
      this.clearTimer -= rawDt;
      if (this.tally) {
        const nextRatio = clamp(this.clearElapsed / 2.2, 0, 1);
        if (nextRatio < 1 && Math.floor(nextRatio * 20) !== Math.floor(this.tally.shownRatio * 20)) {
          this.audio.playSfx('tally');
        }
        this.tally.shownRatio = nextRatio;
        if (nextRatio >= 1 && !this.tally.stamped) {
          this.tally.stamped = true;
          this.audio.playSfx('stamp');
          this.screenFlash = 0.35;
        }
      }
      this.updateParticles(dt);
      this.updateScoreFloats(dt);
      this.updatePopups(dt);
      this.updatePickups(dt, true);
      this.hudEmitTimer += rawDt;
      if (this.hudEmitTimer >= 0.05) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      if (this.clearTimer <= 0) {
        this.advanceAfterStageClear();
      }
      return;
    }

    // Playing or Warning state with brief hitstop support
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.shakeMag = Math.max(0, this.shakeMag - rawDt * 24);
      return;
    }

    // Pre-boss WARNING!! countdown & triple Klaxon siren
    if (this.state === 'warning') {
      this.warningTimer -= rawDt;
      const stepIdx = Math.floor((BOSS_WARNING_TIME - this.warningTimer) / 0.72);
      if (stepIdx > this.warningSirenStep) {
        this.warningSirenStep = stepIdx;
        this.audio.playSfx('warning');
      }
      if (this.warningTimer <= 0) {
        this.spawnStageBoss();
      }
    } else {
      this.stageTime += dt;
    }
    if (!this.attractDemo) {
      this.playTimeSec += rawDt;
      const bossDying = Boolean(this.boss && this.boss.defeatedTimer > 0);
      if (this.mode === 'boss_rush') {
        if (!bossDying) this.runElapsedMs += rawDt * 1000;
        if (this.bossRushDelay > 0) {
          this.bossRushDelay -= rawDt;
          if (this.bossRushDelay <= 0) {
            this.startBossRushEncounter(this.bossRushStep + 1);
            return;
          }
        }
      } else if (this.mode === 'caravan' && !bossDying) {
        this.caravanTimeLeft = Math.max(0, this.caravanTimeLeft - rawDt);
        if (this.caravanTimeLeft <= 0) {
          this.clearEnemyBulletsToFries(this.player.x, this.player.y, 1000, true);
          this.addPopup(
            GAME_W / 2,
            GAME_H / 2 - 40,
            this.lang === 'zh' ? '时间到!' : 'TIME UP!',
            PALETTE.ink,
            PALETTE.archYellow,
            1.45,
            1.8,
          );
          this.enterEndState(true);
          return;
        }
      }
    }

    // End attract demo gracefully after ~16–18s or when replay finishes
    if (this.replayPlaying && this.replayCursor >= this.replayTicks.length) {
      this.stopAttractDemo();
      return;
    }
    if (this.attractDemo && this.stageTime >= (this.replayPlaying ? 18 : 16)) {
      this.stopAttractDemo();
      return;
    }

    this.shakeMag = Math.max(0, this.shakeMag - rawDt * 28);

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.multiplier = 1;
      }
    }

    this.historyTick += dt;
    if (this.historyTick >= 0.2) {
      this.historyTick = 0;
      this.comboHistory.shift();
      this.comboHistory.push(this.multiplier);
    }

    if (this.ipoActiveTimer > 0) {
      this.ipoActiveTimer -= dt;
      this.clearEnemyBulletsToFries(this.player.x, this.player.y, 900, true);
      this.applyIpoDamageTick(dt);
    }

    this.updateHeatwave(dt);
    this.updatePlayer(dt);
    if (this.state === 'playing') {
      this.updateLaneSignal(dt);
      this.updateWavesAndBoss();
    }
    this.updateFoams(dt);
    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateBullets(dt);
    this.updatePickups(dt, this.player.y < AUTO_COLLECT_Y || this.player.dashTimer > 0 || this.ipoActiveTimer > 0);
    this.updateMuzzleFlashes(dt);
    this.updateParticles(dt);
    this.updateScoreFloats(dt);
    this.updatePopups(dt);

    if (!this.attractDemo && this.score > this.hiScore) this.hiScore = this.score;

    this.hudEmitTimer += rawDt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateStarsAndProps(dt: number): void {
    const speedBoost = this.state === 'playing' || this.state === 'warning' ? 1 : 0.45;
    for (const s of this.stars) {
      s.y += s.speed * speedBoost * dt;
      if (s.y > GAME_H + 8) {
        s.y = -8;
        s.x = this.fxRng.next() * GAME_W;
      }
    }

    if (isTitleBackdropOnly(this.state, this.attractDemo, this.replayPlaying)) {
      return;
    }

    this.propSpawnTimer -= dt;
    if (this.propSpawnTimer <= 0) {
      this.propSpawnTimer = this.stageIndex === 1 ? 1.1 : 1.65;
      const side = this.simRng.next() < 0.5 ? 0.12 + this.simRng.next() * 0.16 : 0.72 + this.simRng.next() * 0.16;
      const kind: BgProp['kind'] =
        this.stageIndex === 0
          ? this.simRng.next() < 0.5
            ? 'arch-beacon'
            : 'lamp'
          : this.stageIndex === 1
            ? this.simRng.next() < 0.65
              ? 'fry'
              : 'burger-sat'
            : 'arch-tower';
      const destructible =
        kind !== 'lamp' && this.simRng.next() < (this.stageIndex === 1 ? 0.45 : 0.34);
      this.bgProps.push({
        x: GAME_W * side,
        y: -46,
        speed: this.stageIndex === 1 ? 95 + this.simRng.next() * 45 : 70 + this.simRng.next() * 25,
        scale: destructible ? 1.08 : 0.72 + this.simRng.next() * 0.42,
        rot: kind === 'fry' ? this.simRng.next() * Math.PI : 0,
        vrot: kind === 'fry' ? (this.simRng.next() - 0.5) * 1.4 : 0,
        kind,
        destructible,
        hp: destructible ? 45 : 0,
        maxHp: destructible ? 45 : 0,
        hitFlash: 0,
        secretKind: destructible ? (this.simRng.next() < 0.5 ? 'crown' : 'arch') : undefined,
      });
    }
    for (let i = this.bgProps.length - 1; i >= 0; i--) {
      const p = this.bgProps[i];
      p.y += p.speed * speedBoost * dt;
      p.rot += p.vrot * dt;
      p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.y > GAME_H + 70) this.bgProps.splice(i, 1);
    }
  }

  private updateHeatwave(dt: number): void {
    const cfg = STAGES[this.stageIndex];
    const sectorHeat =
      this.currentLoop === 2
        ? RETURN_SECTORS[this.returnStageIndex].hasHeatwave
        : this.tlbActive
          ? RETURN_SECTORS[3].hasHeatwave
          : cfg.hasHeatwave;
    const hasHeat = sectorHeat || this.hasDailyMod('solar_flare');
    if (!hasHeat || this.attractDemo) {
      this.heatwaveActive = false;
      this.player.heat = Math.max(0, this.player.heat - dt * 15);
      return;
    }

    this.heatwaveTimer -= dt;
    if (this.heatwaveTimer <= 0) {
      this.heatwaveActive = !this.heatwaveActive;
      this.heatwaveTimer = this.heatwaveActive ? 6.5 : 8.5;
      if (this.heatwaveActive && !this.spokeHeatwave) {
        this.spokeHeatwave = true;
        this.speak('s3_heatwave', 4.0);
      }
    }

    if (this.heatwaveActive) {
      const heatRate =
        11.5 * this.getEffectiveTuning().heatRateMult * computeHeronHeatMult(this.player.crew);
      this.player.heat = clamp(this.player.heat + dt * heatRate, 0, 100);
      if (this.player.heat >= 100) {
        this.player.heat = 28;
        this.hurtPlayer(true);
      }
    } else {
      this.player.heat = Math.max(0, this.player.heat - dt * 6);
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.iframeTimer = Math.max(0, p.iframeTimer - dt);
    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.wobble = Math.max(0, p.wobble - dt * 3.5);
    p.pufferPuffTimer = Math.max(0, p.pufferPuffTimer - dt);
    p.mantisPunchTimer = Math.max(0, p.mantisPunchTimer - dt);
    p.heronStrikeTimer = Math.max(0, p.heronStrikeTimer - dt);
    p.octopusPulseTimer = Math.max(0, p.octopusPulseTimer - dt);

    // Overfizz decay when holding 100% Fizz idle for > 2.5s
    if (p.overfizzActive) {
      this.overfizzIdleTimer += dt;
      if (this.overfizzIdleTimer > 2.5) {
        p.overfizz = Math.max(0, p.overfizz - dt * 0.15);
        this.multiplier = this.calcMultiplier(this.combo);
      }
    }

    if (this.replayPlaying) {
      const tick = this.replayTicks[this.replayCursor++];
      if (tick) {
        p.focusing = Boolean(tick.mask & INP_FOCUS);
        if (tick.mask & INP_FORM) this.toggleFormation();
        if (tick.mask & INP_DASH) this.tryFizzDash();
        if (tick.mask & INP_SUPER) this.triggerIpo();
        if (p.dashTimer > 0) {
          p.dashTimer -= dt;
          p.x += p.dashDirX * FIZZ_DASH_SPEED * dt;
          p.y += p.dashDirY * FIZZ_DASH_SPEED * dt;
          if (this.simRng.next() < 0.7) {
            if (this.foams.length >= MAX_FOAMS) this.foams.shift();
            this.foams.push({
              x: p.x + (this.simRng.next() - 0.5) * 14,
              y: p.y + (this.simRng.next() - 0.5) * 10,
              r: FOAM_WAKE_R,
              life: FOAM_WAKE_LIFE,
              maxLife: FOAM_WAKE_LIFE,
            });
          }
          this.spawnBubble(p.x, p.y, 2, PALETTE.iceCyan);
        } else if (tick.pointer) {
          const dx = tick.pointer.x - p.x;
          p.x = clamp(tick.pointer.x, 26, GAME_W - 26);
          p.y = clamp(tick.pointer.y, 44, GAME_H - 42);
          p.bank += (clamp(dx / 12, -1, 1) - p.bank) * Math.min(1, dt * 12);
        } else {
          let rix = 0;
          let riy = 0;
          if (tick.mask & INP_LEFT) rix -= 1;
          if (tick.mask & INP_RIGHT) rix += 1;
          if (tick.mask & INP_UP) riy -= 1;
          if (tick.mask & INP_DOWN) riy += 1;
          if (rix !== 0 || riy !== 0) {
            const len = Math.max(1, Math.hypot(rix, riy));
            const ch = getChassisSpec(p.chassis);
            const speed = p.focusing
              ? PLAYER_FOCUS_SPEED * ch.focusSpeedMult
              : PLAYER_SPEED * ch.speedMult;
            p.x += (rix / len) * speed * dt;
            p.y += (riy / len) * speed * dt;
            p.bank += (rix - p.bank) * Math.min(1, dt * 12);
          } else {
            p.bank *= 0.85;
          }
        }
        p.x = clamp(p.x, 26, GAME_W - 26);
        p.y = clamp(p.y, 44, GAME_H - 42);
      }
      this.firePlayerWeapons(dt);
      return;
    }

    if (this.attractDemo) {
      // Friendly AI pilot dodges nearby bullets gently & sweeps beneath enemies
      const desiredX =
        this.enemies.length > 0
          ? clamp(this.enemies[0].x + Math.sin(this.time * 2.2) * 38, 60, GAME_W - 60)
          : GAME_W / 2 + Math.sin(this.time * 1.4) * 140;
      const dx = desiredX - p.x;
      p.x += clamp(dx * 3.2, -240, 240) * dt;
      p.y = GAME_H - 132 + Math.sin(this.time * 2.5) * 18;
      p.bank += (clamp(dx / 45, -1, 1) - p.bank) * Math.min(1, dt * 10);
      p.focusing = false;
      this.firePlayerWeapons(dt);
      return;
    }

    const ch = getChassisSpec(p.chassis);
    const focusing =
      isActionHeldHelper(this.keys, this.keyBindings, 'focus', true) ||
      this.touchFocusHeld ||
      this.lastPadSample.focus;
    p.focusing = focusing;

    let ix = 0;
    let iy = 0;
    if (isActionHeldHelper(this.keys, this.keyBindings, 'left', true)) ix -= 1;
    if (isActionHeldHelper(this.keys, this.keyBindings, 'right', true)) ix += 1;
    if (isActionHeldHelper(this.keys, this.keyBindings, 'up', true)) iy -= 1;
    if (isActionHeldHelper(this.keys, this.keyBindings, 'down', true)) iy += 1;
    if (ix === 0 && iy === 0 && this.lastPadSample.connected) {
      ix = this.lastPadSample.moveX;
      iy = this.lastPadSample.moveY;
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.x += p.dashDirX * FIZZ_DASH_SPEED * dt;
      p.y += p.dashDirY * FIZZ_DASH_SPEED * dt;
      if (this.simRng.next() < 0.7) {
        if (this.foams.length >= MAX_FOAMS) this.foams.shift();
        this.foams.push({
          x: p.x + (this.simRng.next() - 0.5) * 14,
          y: p.y + (this.simRng.next() - 0.5) * 10,
          r: FOAM_WAKE_R,
          life: FOAM_WAKE_LIFE,
          maxLife: FOAM_WAKE_LIFE,
        });
      }
      this.spawnBubble(p.x, p.y, 2, PALETTE.iceCyan);
    } else if (ix !== 0 || iy !== 0) {
      const len = Math.max(1, Math.hypot(ix, iy));
      const speed = focusing
        ? PLAYER_FOCUS_SPEED * ch.focusSpeedMult
        : PLAYER_SPEED * ch.speedMult;
      p.vx = (ix / len) * speed;
      p.vy = (iy / len) * speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.bank += (ix - p.bank) * Math.min(1, dt * 12);
    } else if (this.controlMode === 'mouse' && this.pointerActive) {
      const dx = this.pointerX - p.x;
      const dy = this.pointerY - p.y;
      const d = Math.hypot(dx, dy);
      const speed = focusing
        ? PLAYER_FOCUS_SPEED * ch.focusSpeedMult
        : PLAYER_SPEED * 1.15 * ch.speedMult;
      if (d > 4) {
        const move = Math.min(d, speed * dt);
        p.vx = (dx / d) * (move / dt);
        p.vy = (dy / d) * (move / dt);
        p.x += (dx / d) * move;
        p.y += (dy / d) * move;
        p.bank += (clamp(dx / 40, -1, 1) - p.bank) * Math.min(1, dt * 12);
      } else {
        p.bank *= 0.85;
      }
    } else {
      p.vx = 0;
      p.vy = 0;
      p.bank *= 0.85;
    }

    p.x = clamp(p.x, 26, GAME_W - 26);
    p.y = clamp(p.y, 44, GAME_H - 42);

    // Record compact input tick for replay code export (non-practice runs only)
    if (this.mode !== 'practice' && this.replayRecording.length < 21600) {
      let mask = 0;
      if (iy < -0.2) mask |= INP_UP;
      if (iy > 0.2) mask |= INP_DOWN;
      if (ix < -0.2) mask |= INP_LEFT;
      if (ix > 0.2) mask |= INP_RIGHT;
      if (focusing) mask |= INP_FOCUS;
      if ((this.controlMode === 'mouse' && this.pointerActive) || this.touchedThisTick) {
        this.replayRecording.push({ mask, pointer: { x: p.x, y: p.y } });
      } else {
        this.replayRecording.push({ mask });
      }
      this.touchedThisTick = false;
    }

    this.firePlayerWeapons(dt);
  }

  private tryFizzDash(isAuto = false): void {
    const p = this.player;
    const dashCost = getChassisSpec(p.chassis).dashCost;
    if (p.dashCooldown > 0 || p.dashTimer > 0 || p.fizz < dashCost) return;

    p.fizz -= dashCost;
    if (p.fizz < FIZZ_MAX) {
      p.overfizzActive = false;
      p.overfizz = 0;
      this.multiplier = this.calcMultiplier(this.combo);
    }
    p.dashTimer = FIZZ_DASH_DURATION;
    p.dashCooldown = 0.36;
    p.iframeTimer = Math.max(p.iframeTimer, isAuto ? FIZZ_DASH_DURATION + 0.55 : FIZZ_DASH_DURATION + 0.14);
    p.wobble = 1;
    p.heat = Math.max(0, p.heat - 32);

    let dx = 0;
    let dy = 0;
    if (isActionHeldHelper(this.keys, this.keyBindings, 'left', true)) dx -= 1;
    if (isActionHeldHelper(this.keys, this.keyBindings, 'right', true)) dx += 1;
    if (isActionHeldHelper(this.keys, this.keyBindings, 'up', true)) dy -= 1;
    if (isActionHeldHelper(this.keys, this.keyBindings, 'down', true)) dy += 1;
    if (dx === 0 && dy === 0 && this.lastPadSample.connected) {
      dx = this.lastPadSample.moveX;
      dy = this.lastPadSample.moveY;
    }
    if (dx === 0 && dy === 0) dy = -1;
    const len = Math.hypot(dx, dy);
    p.dashDirX = dx / len;
    p.dashDirY = dy / len;

    this.audio.playSfx('dash');
    this.rumble('light');
    const dict = getDict(this.lang);
    if (isAuto) {
      this.clearEnemyBulletsToFries(p.x, p.y, 110, false);
      this.addPopup(
        p.x,
        p.y - 28,
        this.lang === 'zh' ? '自动冲刺!' : 'AUTO-FIZZ!',
        PALETTE.ink,
        PALETTE.iceCyan,
        1.1,
        1.35,
      );
    } else {
      this.showSkillBanner(dict.popups.fizz, dict.hud.skillDashSub, PALETTE.iceCyan, 1.55);
    }
    this.emitHud();
  }

  private addMuzzleFlash(x: number, y: number, r: number, color: string): void {
    if (this.muzzleFlashes.length > 20) this.muzzleFlashes.shift();
    this.muzzleFlashes.push({ x, y, r, color, life: 0.06, maxLife: 0.06 });
  }

  private firePlayerWeapons(dt: number): void {
    firePlayerWeaponsSystem({
      player: this.player,
      dt,
      attractDemo: this.attractDemo,
      bullets: this.bullets,
      shotDmgMult: getChassisSpec(this.player.chassis).shotDmgMult,
      playSfx: (id) => this.audio.playSfx(id),
      addMuzzleFlash: (x, y, r, color) => this.addMuzzleFlash(x, y, r, color),
    });
  }

  private spawnEnemyBullet(
    style: Bullet['style'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    r = 6,
  ): void {
    const spdMult = this.getEffectiveTuning().bulletSpeedMult;
    this.bullets.push({
      owner: 'enemy',
      style,
      x,
      y,
      vx: vx * spdMult,
      vy: vy * spdMult,
      r,
      damage: 1,
      age: 0,
      maxAge: 7.5,
      pierce: 0,
      homing: false,
      slowOnHit: false,
      armorBreak: false,
      grazed: false,
      spin: this.simRng.next() * Math.PI * 2,
      dead: false,
    });
  }

  private pendingBossKind: BossState['kind'] | null = null;
  private pendingBossHpMult = 1;

  private updateLaneSignal(dt: number): void {
    if (this.stageIndex !== 3 || this.bossSpawned || this.attractDemo) return;
    const sig = this.laneSignal;
    if (sig.phase === 'idle') {
      sig.cooldown -= dt;
      if (sig.cooldown <= 0) {
        sig.phase = 'warn';
        sig.lane = this.simRng.int(0, 2) as 0 | 1 | 2;
        sig.kind = this.simRng.next() < 0.55 ? 'express' : 'convoy';
        sig.timer = 1.4;
        sig.convoySpawned = false;
        this.audio.playSfx('lane_warn');
      }
    } else if (sig.phase === 'warn') {
      sig.timer -= dt;
      if (sig.timer <= 0) {
        sig.phase = 'active';
        sig.timer = 6.5;
      }
    } else {
      sig.timer -= dt;
      if (sig.kind === 'convoy' && !sig.convoySpawned) {
        sig.convoySpawned = true;
        this.spawnEnemy({
          kind: 'delivery-van',
          x: laneCenterX(sig.lane),
          y: -52,
          lane: sig.lane,
          hpMult: 1.65 + this.endlessLoop * 0.45,
          dropsArch: true,
          dropsSoda: true,
        });
      }
      if (sig.timer <= 0) {
        this.laneSignal = createIdleLaneSignal(7.5 + this.simRng.next() * 2.0);
      }
    }
  }

  private updateWavesAndBoss(): void {
    for (const w of this.waves) {
      if (!w.triggered && this.stageTime >= w.time) {
        w.triggered = true;
        const specs = w.spawn({ endlessLoop: this.endlessLoop });
        for (const sp of specs) this.spawnEnemy(sp);
        if (this.mode === 'campaign' && this.stageIndex === 0 && !this.spokeEnemyHint && w.time >= 6) {
          this.spokeEnemyHint = true;
          this.speak('s1_enemy', 3.8);
        } else if (this.mode === 'campaign' && this.stageIndex === 1 && w.time >= 8.5 && w.time < 10) {
          this.speak('s2_fryer', 3.8);
        }
      }
    }

    if (this.attractDemo || this.mode === 'boss_rush') return;

    if (this.mode === 'daily') {
      if (!this.bossSpawned && this.stageTime >= this.dailyConfig.durationSec) {
        this.beginBossWarning(this.dailyConfig.bossKind, 0.92);
      }
      return;
    }

    if (this.mode === 'caravan') {
      if (!this.bossSpawned && this.stageTime >= CARAVAN_BOSS_TIME_SEC) {
        this.beginBossWarning('burger-boss', 0.75);
      }
      return;
    }

    const cfg = STAGES[this.stageIndex];
    const durationSec =
      this.currentLoop === 2
        ? RETURN_SECTORS[this.returnStageIndex].durationSec
        : this.tlbActive
          ? RETURN_SECTORS[3].durationSec
          : cfg.durationSec;
    if (!this.bossSpawned && this.stageTime >= durationSec) {
      for (const e of this.enemies) {
        if (!e.isMidBoss && e.age < 10) e.age = 10;
      }
      if (this.enemies.length === 0 || this.stageTime >= durationSec + 4.5) {
        this.beginBossWarning();
      }
    }
  }

  private beginBossWarning(overrideKind?: BossState['kind'], overrideHpMult = 1): void {
    const cfg = STAGES[this.stageIndex];
    const defaultKind = this.tlbActive
      ? 'tlb-fortress'
      : this.currentLoop === 2
        ? RETURN_SECTORS[this.returnStageIndex].bossKind
        : cfg.bossKind;
    this.bossSpawned = true;
    this.pendingBossKind = overrideKind ?? defaultKind;
    if (this.pendingBossKind === 'tlb-fortress') {
      this.tlbActive = true;
    }
    this.pendingBossHpMult = overrideHpMult;
    const diffMult = this.getEffectiveTuning().enemyHpMult;
    const preview = createBoss(this.pendingBossKind, this.stageIndex, this.endlessLoop);
    this.warningBossArmor = Math.round(preview.maxHp * overrideHpMult * diffMult);
    this.warningTimer = BOSS_WARNING_TIME;
    this.warningSirenStep = 0;
    this.state = 'warning';
    this.audio.playBgm('none');
    this.audio.playSfx('warning');
    this.emitHud();
  }

  private spawnStageBoss(): void {
    const cfg = STAGES[this.stageIndex];
    const defaultKind = this.tlbActive
      ? 'tlb-fortress'
      : this.currentLoop === 2
        ? RETURN_SECTORS[this.returnStageIndex].bossKind
        : cfg.bossKind;
    const kind = this.pendingBossKind ?? defaultKind;
    const hpScale = this.pendingBossHpMult * this.getEffectiveTuning().enemyHpMult;
    const b = createBoss(kind, this.stageIndex, this.endlessLoop);
    b.maxHp = Math.max(100, Math.round(b.maxHp * hpScale));
    b.hp = b.maxHp;
    for (const pt of b.parts) {
      pt.maxHp = Math.max(50, Math.round(pt.maxHp * hpScale));
      pt.hp = pt.maxHp;
    }
    this.boss = b;
    this.warningTimer = 0;
    this.state = 'playing';
    this.audio.playBgm(kind === 'tlb-fortress' ? 'tlb' : 'boss');
    if (kind === 'tlb-fortress') this.speak('tlb_warn', 4.5);
    else if (kind === 'drive-thru-boss') this.speak('s4_boss', 4.2);
    else if (this.stageIndex === 0) this.speak('s1_boss', 4.2);
    else if (this.stageIndex === 1) this.speak('s2_boss', 4.2);
    else this.speak('s3_boss', 4.2);
    this.emitHud();
  }

  private spawnEnemy(sp: EnemySpec): void {
    const base = ENEMY_STATS[sp.kind];
    const hpMult = (sp.hpMult ?? 1) * this.getEffectiveTuning().enemyHpMult;
    const hp = Math.max(1, Math.round(base.hp * hpMult));
    const shieldHp = Math.round(base.shieldHp * hpMult);
    if (sp.formationId !== undefined) {
      const f = this.formations.get(sp.formationId) ?? { total: 0, killed: 0, remaining: 0 };
      f.total += 1;
      f.remaining += 1;
      this.formations.set(sp.formationId, f);
    }
    const isMidBoss = Boolean(sp.isMidBoss);
    if (isMidBoss && !this.attractDemo) {
      const dict = getDict(this.lang);
      this.addPopup(GAME_W / 2, 110, dict.arcade.midBossAlert, PALETTE.ink, PALETTE.archYellow, 1.2, 1.55);
      this.speak(
        this.stageIndex === 0
          ? 'midboss_1'
          : this.stageIndex === 1
            ? 'midboss_2'
            : this.stageIndex === 2
              ? 'midboss_3'
              : 'midboss_4',
        3.8,
      );
      this.audio.playSfx('warning');
    }
    this.enemies.push({
      id: this.nextEnemyId++,
      kind: sp.kind,
      x: sp.x,
      y: sp.y,
      startX: sp.x,
      vx: sp.vx ?? 0,
      vy: sp.vy ?? base.vy,
      r: isMidBoss ? base.r * 1.38 : base.r,
      hp,
      maxHp: hp,
      shieldHp,
      maxShieldHp: shieldHp,
      age: 0,
      fireTimer: isMidBoss ? 0.9 : 0.65 + this.simRng.next() * 0.6,
      paramA: sp.paramA ?? 1,
      paramB: sp.paramB ?? 0,
      hitFlash: 0,
      slowTimer: 0,
      venomTimer: 0,
      score: isMidBoss ? base.score * 6 : base.score,
      dropsArch: Boolean(sp.dropsArch),
      dropsCrate: Boolean(sp.dropsCrate),
      dropsPower: Boolean(sp.dropsPower),
      dropsSoda: Boolean(sp.dropsSoda),
      dropsIce: Boolean(sp.dropsIce),
      laserWarn: 0,
      laserFire: 0,
      laserAngle: Math.PI / 2,
      formationId: sp.formationId,
      motion: sp.motion ?? (sp.kind === 'snail' ? 'sine' : 'straight'),
      isMidBoss,
      knockbackY: 0,
      tollGroupId: sp.tollGroupId,
      tollDashed: false,
      lane: sp.lane,
    });
  }

  private updateEnemies(dt: number): void {
    const targets = [{ x: this.player.x, y: this.player.y }];
    const hasDoubleFries = this.hasDailyMod('double_fries');
    const fireIntervalMult = this.getEffectiveTuning().fireIntervalMult;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const speedMult = updateEnemyMotion(e, dt, this.mode, hasDoubleFries);

      e.fireTimer -= dt * speedMult;
      if (e.kind === 'flare-mirror') {
        if (e.laserWarn > 0) {
          e.laserWarn -= dt;
          if (e.laserWarn <= 0) e.laserFire = 0.72;
        } else if (e.laserFire > 0) {
          e.laserFire -= dt;
          this.checkLineHitPlayer(e.x, e.y, e.laserAngle, 10);
        } else if (e.fireTimer <= 0 && e.y > 40 && e.y < GAME_H * 0.6) {
          e.fireTimer = 2.35;
          e.laserWarn = 0.62;
          e.laserAngle = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        }
      } else if (e.fireTimer <= 0 && e.y > 16 && e.y < GAME_H - 120) {
        fireEnemyPattern(
          e,
          targets,
          fireIntervalMult,
          this.stageIndex,
          (style, x, y, vx, vy, r) => this.spawnEnemyBullet(style, x, y, vx, vy, r),
        );
      }

      if (
        !this.attractDemo &&
        this.player.iframeTimer <= 0 &&
        distSq(e.x, e.y, this.player.x, this.player.y) < (e.r + PLAYER_HITBOX_R) ** 2
      ) {
        this.hurtPlayer(false);
      }

      if (e.y > GAME_H + 72 || e.x < -90 || e.x > GAME_W + 90) {
        if (e.formationId !== undefined) {
          this.onFormationMemberRemoved(e.formationId, false, e.x, e.y);
        }
        this.enemies.splice(i, 1);
      }
    }

    // Paired toll-barrier horizontal lasers & GATE DASH! +3000
    if (!this.attractDemo) {
      const tollPairs = new Map<number, Enemy[]>();
      for (const e of this.enemies) {
        if (
          e.kind === 'toll-barrier' &&
          e.tollGroupId !== undefined &&
          e.y > 20 &&
          e.y < GAME_H - 40
        ) {
          const list = tollPairs.get(e.tollGroupId) ?? [];
          list.push(e);
          tollPairs.set(e.tollGroupId, list);
        }
      }
      for (const [groupId, pair] of tollPairs.entries()) {
        if (pair.length < 2) continue;
        const a = pair[0];
        const b = pair[1];
        if (a.tollDashed || b.tollDashed) continue;
        const minX = Math.min(a.x, b.x);
        const maxX = Math.max(a.x, b.x);
        const laserY = (a.y + b.y) * 0.5;
        if (this.player.x >= minX && this.player.x <= maxX) {
          if (this.player.dashTimer > 0 && Math.abs(this.player.y - laserY) <= 18 + PLAYER_HITBOX_R) {
            if (!this.dashedTollGroups.has(groupId)) {
              a.tollDashed = true;
              b.tollDashed = true;
              this.dashedTollGroups.add(groupId);
              const pts = this.addScore(GATE_DASH_SCORE);
              this.audio.playSfx('wipe');
              this.addPopup(
                this.player.x,
                this.player.y - 28,
                getDict(this.lang).v20.gateDashPopup,
                PALETTE.ink,
                PALETTE.iceCyan,
                1.15,
                1.45,
              );
              this.addScoreFloat(this.player.x, this.player.y - 52, `+${pts}`, PALETTE.archYellow, 1.2);
            }
          } else if (
            this.player.iframeTimer <= 0 &&
            Math.abs(this.player.y - laserY) <= 10 + PLAYER_HITBOX_R
          ) {
            this.hurtPlayer(false);
          }
        }
      }
    }
  }

  private onFormationMemberRemoved(formationId: number, killed: boolean, x: number, y: number): void {
    const f = this.formations.get(formationId);
    if (!f) return;
    f.remaining -= 1;
    if (killed) f.killed += 1;
    if (f.remaining <= 0) {
      if (f.killed === f.total && f.total >= 2 && !this.attractDemo) {
        const dict = getDict(this.lang);
        const bonus = 2000;
        this.addScore(bonus);
        this.audio.playSfx('wipe');
        this.addPopup(
          clamp(x, 85, GAME_W - 85),
          clamp(y, 70, GAME_H - 90),
          dict.arcade.formationWipe,
          PALETTE.ink,
          PALETTE.archYellow,
          1.12,
          1.55,
        );
        this.addScoreFloat(clamp(x, 85, GAME_W - 85), clamp(y - 26, 55, GAME_H - 110), `+${bonus}`, PALETTE.archYellow, 1.25);
        for (let k = 0; k < 4; k++) {
          this.spawnPickup('fries', clamp(x + (k - 1.5) * 18, 40, GAME_W - 40), clamp(y, 60, 420), 100);
        }
      }
      this.formations.delete(formationId);
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b) return;
    updateBossState(
      b,
      dt,
      [{ x: this.player.x, y: this.player.y, iframeTimer: this.player.iframeTimer }],
      {
        fxRand: () => this.fxRng.next(),
        spawnBullet: (style, x, y, vx, vy, r) => this.spawnEnemyBullet(style, x, y, vx, vy, r),
        spawnExplosion: (x, y, color, count, comicFireball) =>
          this.spawnExplosion(x, y, color, count, comicFireball),
        clearEnemyBulletsToFries: (cx, cy, radius, convertToFries) =>
          this.clearEnemyBulletsToFries(cx, cy, radius, convertToFries),
        playSfx: (id) => this.audio.playSfx(id),
        setShakeMag: (mag) => {
          this.shakeMag = mag;
        },
        setScreenFlash: (flash) => {
          this.screenFlash = flash;
        },
        addPowPopup: (x, y) => {
          this.addPopup(
            x,
            y,
            getDict(this.lang).popups.pow,
            PALETTE.ink,
            PALETTE.archYellow,
            1.25,
            1.45,
          );
        },
        speak: (key, duration) => this.speak(key, duration),
        onLaserHitTarget: () => {
          this.hurtPlayer(false);
        },
        onStageClear: () => {
          this.finishStageClear();
        },
        onHeatwavePulse: () => {
          this.heatwaveActive = true;
          this.heatwaveTimer = 5.0;
        },
      },
    );
  }

  private checkLineHitPlayer(ox: number, oy: number, angle: number, halfWidth: number): void {
    if (this.player.iframeTimer > 0 || this.attractDemo) return;
    const dx = this.player.x - ox;
    const dy = this.player.y - oy;
    const proj = dx * Math.cos(angle) + dy * Math.sin(angle);
    if (proj < 0) return;
    const perp = Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle));
    if (perp < halfWidth + PLAYER_HITBOX_R) {
      this.hurtPlayer(false);
    }
  }

  private updateFoams(dt: number): void {
    for (let i = this.foams.length - 1; i >= 0; i--) {
      const f = this.foams[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.foams.splice(i, 1);
        continue;
      }
      for (let j = 0; j < this.bullets.length; j++) {
        const b = this.bullets[j];
        if (b.dead || b.owner !== 'enemy') continue;
        if (distSq(b.x, b.y, f.x, f.y) < (f.r + b.r) ** 2) {
          this.spawnBubble(b.x, b.y, 2, PALETTE.icePale);
          this.addScore(80);
          b.dead = true;
        }
      }
    }
    this.compactBullets();
  }

  private compactBullets(): void {
    let write = 0;
    for (let read = 0; read < this.bullets.length; read++) {
      const b = this.bullets[read];
      if (!b.dead) {
        this.bullets[write++] = b;
      }
    }
    this.bullets.length = write;
  }

  private updateBullets(dt: number): void {
    const p = this.player;
    const count = this.bullets.length;
    for (let i = 0; i < count; i++) {
      const b = this.bullets[i];
      if (!b || b.dead) continue;
      b.age += dt;
      if (b.age > b.maxAge) {
        b.dead = true;
        continue;
      }

      if (b.homing && b.owner === 'player') {
        const target = this.findNearestTarget(b.x, b.y);
        if (target) {
          const desired = Math.atan2(target.y - b.y, target.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const next = cur + clamp(diff, -dt * 7.5, dt * 7.5);
          const spd = 490;
          b.vx = Math.cos(next) * spd;
          b.vy = Math.sin(next) * spd;
        }
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x < -40 || b.x > GAME_W + 40 || b.y < -50 || b.y > GAME_H + 50) {
        b.dead = true;
        continue;
      }

      if (b.owner === 'player') {
        let consumed = false;

        // Night Heron active parry: wave bullets cancel enemy projectiles up to bulletCancels
        if ((b.bulletCancels ?? 0) > 0) {
          for (let j = 0; j < count; j++) {
            const eb = this.bullets[j];
            if (!eb || eb.dead || eb.owner !== 'enemy') continue;
            if (distSq(b.x, b.y, eb.x, eb.y) < (HERON_PARRY_RADIUS + eb.r) ** 2) {
              eb.dead = true;
              b.bulletCancels = (b.bulletCancels ?? 1) - 1;
              this.spawnImpactSparks(eb.x, eb.y, PALETTE.iceCyan, 4);
              if (!this.attractDemo) {
                this.audio.playSfx('heron_parry');
                this.addScore(HERON_PARRY_SCORE);
                p.fizz = clamp(p.fizz + HERON_PARRY_FIZZ, 0, FIZZ_MAX);
                if (p.fizz >= FIZZ_MAX) {
                  if (!p.overfizzActive) {
                    p.overfizzActive = true;
                    this.addPopup(
                      p.x,
                      p.y - 30,
                      getDict(this.lang).v15.overfizzBanner,
                      PALETTE.ink,
                      PALETTE.archYellow,
                      1.08,
                    );
                  }
                  p.overfizz = clamp(p.overfizz + 0.02, 0, 1);
                  this.overfizzIdleTimer = 0;
                  this.multiplier = this.calcMultiplier(this.combo);
                  if (p.overfizz >= 0.99) this.checkTrophies();
                }
                this.heronParryCount += 1;
                this.addPopup(
                  eb.x,
                  eb.y - 12,
                  getDict(this.lang).popups.heronParry,
                  PALETTE.ink,
                  PALETTE.iceCyan,
                  0.86,
                );
              }
              if ((b.bulletCancels ?? 0) <= 0) break;
            }
          }
        }

        // Shootable secret scenery props check (Pack C!)
        for (let k = this.bgProps.length - 1; k >= 0; k--) {
          const prop = this.bgProps[k];
          if (!prop.destructible) continue;
          if (distSq(b.x, b.y, prop.x, prop.y) < (b.r + 24 * prop.scale) ** 2) {
            prop.hp -= b.damage;
            prop.hitFlash = 0.09;
            this.spawnImpactSparks(b.x, b.y, PALETTE.archYellow, 3);
            if (prop.hp <= 0) {
              this.shatterSecretProp(k);
            }
            consumed = true;
            break;
          }
        }

        // Enemies hit check
        if (!consumed) {
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (distSq(b.x, b.y, e.x, e.y) < (b.r + e.r) ** 2) {
              this.spawnImpactSparks(b.x, b.y, PALETTE.cream, 3);
              this.damageEnemy(j, b);
              if (b.pierce > 0) {
                b.pierce -= 1;
              } else {
                consumed = true;
                break;
              }
            }
          }
        }

        // Boss hit check (turrets first!)
        if (!consumed && this.boss && !this.boss.entering && this.boss.defeatedTimer <= 0) {
          consumed = this.checkBulletHitBoss(b);
        }
        if (consumed) b.dead = true;
      } else {
        const d2 = distSq(b.x, b.y, p.x, p.y);
        const grazeR = getChassisSpec(p.chassis).grazeRadius;
        if (!b.grazed && d2 < (grazeR + b.r) ** 2 && d2 > (PLAYER_HITBOX_R + b.r) ** 2) {
          b.grazed = true;
          this.onGraze(b.x, b.y);
        }
        if (!this.attractDemo && p.iframeTimer <= 0 && d2 < (PLAYER_HITBOX_R + b.r * 0.85) ** 2) {
          b.dead = true;
          this.hurtPlayer(false);
        }
      }
    }
    this.compactBullets();
  }

  private shatterSecretProp(idx: number): void {
    const prop = this.bgProps[idx];
    if (!prop) return;
    this.bgProps.splice(idx, 1);
    this.secretPropsDestroyed += 1;
    this.checkTrophies();
    const dict = getDict(this.lang);
    this.spawnExplosion(prop.x, prop.y, PALETTE.archYellow, 14, true);
    this.audio.playSfx('wipe');
    this.addScore(10000);
    this.addPopup(prop.x, prop.y - 12, dict.arcade.secretCrown, PALETTE.ink, PALETTE.archYellow, 1.15);
    this.addScoreFloat(prop.x, prop.y - 34, '+10000', PALETTE.slugYellow, 1.3);
    this.spawnPickup(prop.secretKind === 'arch' ? 'arch' : 'soda', prop.x, prop.y, 1000);
    if (prop.secretKind === 'crown') {
      this.spawnPickup('ice', prop.x + 18, prop.y, 500);
    }
  }

  private findNearestTarget(x: number, y: number): { x: number; y: number } | null {
    let bestD = Infinity;
    let best: { x: number; y: number } | null = null;
    for (const e of this.enemies) {
      const d = distSq(x, y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (this.boss && !this.boss.entering && this.boss.defeatedTimer <= 0) {
      for (const pt of this.boss.parts) {
        if (!pt.alive) continue;
        const px = this.boss.x + pt.offsetX;
        const py = this.boss.y + pt.offsetY;
        const d = distSq(x, y, px, py);
        if (d < bestD) {
          bestD = d;
          best = { x: px, y: py };
        }
      }
      const d = distSq(x, y, this.boss.x, this.boss.y);
      if (d < bestD) best = this.boss;
    }
    return best;
  }

  private damageEnemy(idx: number, b: Bullet): void {
    const e = this.enemies[idx];
    if (!e) return;
    if (e.isMidBoss) {
      if (e.hitFlash <= 0) e.hitFlash = 0.12;
    } else {
      e.hitFlash = 0.06;
    }
    e.knockbackY = Math.max(-7, e.knockbackY - 2.6);
    if (b.slowOnHit) e.slowTimer = 1.6;

    const dmg = computeVenomDamage(b.damage, e.venomTimer);
    if (b.appliesVenom) {
      const fresh = e.venomTimer <= 0;
      e.venomTimer = OCTOPUS_VENOM_DURATION;
      if (!this.attractDemo) {
        this.audio.playSfx('venom_mark');
        if (fresh) {
          this.addPopup(
            e.x,
            e.y - 22,
            getDict(this.lang).popups.venomMark,
            PALETTE.cream,
            '#3388FF',
            0.88,
          );
        }
      }
    }

    if (e.shieldHp > 0) {
      const mult = b.armorBreak ? 2.6 : 1;
      e.shieldHp -= dmg * mult;
      if (b.armorBreak) {
        if (!this.attractDemo) this.audio.playSfx('bonk');
        this.addPopup(e.x, e.y - 24, getDict(this.lang).popups.bonk, PALETTE.ink, PALETTE.mantisEmerald, 1.0);
      } else if (!this.attractDemo) {
        this.audio.playSfx('hit');
      }
      if (e.shieldHp <= 0) {
        e.shieldHp = 0;
        this.shakeMag = Math.max(this.shakeMag, 4.5);
        this.spawnExplosion(e.x, e.y, PALETTE.cheese, 10, true);
        this.addPopup(e.x, e.y - 22, getDict(this.lang).popups.shieldBreak, PALETTE.ink, PALETTE.cheese, 1.05, 1.5);
      }
      return;
    }

    e.hp -= dmg;
    if (b.armorBreak) {
      if (!this.attractDemo) this.audio.playSfx('bonk');
      this.addPopup(e.x, e.y - 18, getDict(this.lang).popups.bonk, PALETTE.ink, PALETTE.mantisEmerald, 0.92);
    } else if (!this.attractDemo) {
      this.audio.playSfx('hit');
    }

    if (e.hp <= 0) {
      this.killEnemy(idx, false);
    }
  }

  private killEnemy(idx: number, fromIpo: boolean): void {
    const e = this.enemies[idx];
    if (!e) return;
    this.enemies.splice(idx, 1);
    this.enemiesListed += 1;
    this.registerCombo();

    // Point-blank close-range bonus (+25%, or +60% on Daily point_blank modifier)
    const close = distSq(e.x, e.y, this.player.x, this.player.y) <= POINT_BLANK_R * POINT_BLANK_R;
    const closeMult = this.hasDailyMod('point_blank') ? 1.6 : 1.25;
    const rawPts = close ? Math.round(e.score * closeMult) : e.score;
    const awarded = this.addScore(rawPts);
    const fizzBoost = this.hasDailyMod('turbo_fizz') ? 1.5 : 1;
    this.player.fizz = clamp(this.player.fizz + (e.dropsArch || e.isMidBoss ? 8 : 3) * fizzBoost, 0, FIZZ_MAX);
    if (this.player.fizz >= FIZZ_MAX) {
      if (!this.player.overfizzActive) {
        this.player.overfizzActive = true;
        this.addPopup(this.player.x, this.player.y - 30, getDict(this.lang).v15.overfizzBanner, PALETTE.ink, PALETTE.archYellow, 1.08);
      }
      this.player.overfizz = clamp(this.player.overfizz + (e.isMidBoss ? 0.18 : 0.04), 0, 1);
      this.overfizzIdleTimer = 0;
      this.multiplier = this.calcMultiplier(this.combo);
      if (this.player.overfizz >= 0.99) this.checkTrophies();
    }
    this.spawnExplosion(e.x, e.y, e.dropsArch || e.isMidBoss ? PALETTE.archYellow : PALETTE.orangeHot, e.isMidBoss ? 20 : 10, true);
    if (!this.attractDemo) this.audio.playSfx('explode');

    if (e.formationId !== undefined) {
      this.onFormationMemberRemoved(e.formationId, true, e.x, e.y);
    }

    if (this.dip.dynamicRank && !this.attractDemo) {
      this.rankLevel = clamp(this.rankLevel + (e.isMidBoss ? 0.08 : 0.008), 0, 1);
    }

    // Revenge bullets: Loop 2 point-blank sealing vs Loop 1 Maniac DIP
    const tuning = this.getEffectiveTuning();
    const isRevengeEligible =
      e.isMidBoss ||
      e.kind === 'hauler' ||
      e.kind === 'fryer' ||
      e.kind === 'cheese-guard' ||
      e.kind === 'elite-slug' ||
      e.kind === 'flare-mirror' ||
      e.kind === 'delivery-van' ||
      e.kind === 'toll-barrier';
    if (this.currentLoop === 2 && !fromIpo && !this.attractDemo && isRevengeEligible) {
      const revengeCount = shouldFireLoop2Revenge({
        loop: 2,
        difficulty: this.dip.difficulty,
        enemyX: e.x,
        enemyY: e.y,
        nearestPlayerX: this.player.x,
        nearestPlayerY: this.player.y,
        isEligibleEnemy: isRevengeEligible,
        fromIpo,
      });
      if (revengeCount === 0) {
        this.addPopup(
          e.x,
          e.y - 20,
          getDict(this.lang).v20.revengeSealed,
          PALETTE.ink,
          PALETTE.iceCyan,
          0.9,
          1.1,
        );
      } else {
        const aim = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        const offsets = revengeCount === 3 ? [-0.18, 0, 0.18] : [0];
        for (const off of offsets) {
          this.spawnEnemyBullet(
            'orb-orange',
            e.x,
            e.y,
            Math.cos(aim + off) * 155,
            Math.sin(aim + off) * 155,
            5,
          );
        }
      }
    } else if (
      !fromIpo &&
      !this.attractDemo &&
      tuning.revengeBullets &&
      isRevengeEligible &&
      distSq(e.x, e.y, this.player.x, this.player.y) > 110 * 110
    ) {
      const aim = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      for (const off of [-0.14, 0.14]) {
        this.spawnEnemyBullet('orb-orange', e.x, e.y, Math.cos(aim + off) * 150, Math.sin(aim + off) * 150, 5);
      }
    }

    if (this.mode === 'boss_rush' && e.isMidBoss) {
      this.clearEnemyBulletsToFries(e.x, e.y, 1000, true);
      this.bossRushDelay = 1.3;
    }

    const markedBonus = e.venomTimer > 0 ? 1 : 0;
    if (markedBonus > 0) {
      this.octopusMarkedKills += 1;
    }
    const fryCount =
      (e.isMidBoss ? 8 : e.dropsArch ? 4 : 2) * (this.hasDailyMod('double_fries') ? 2 : 1) +
      markedBonus;
    for (let i = 0; i < fryCount; i++) {
      this.spawnPickup('fries', e.x + (this.simRng.next() - 0.5) * 28, e.y + (this.simRng.next() - 0.5) * 18, 100);
    }
    if (e.dropsArch) this.spawnPickup('arch', e.x, e.y, 1000);
    if (e.dropsCrate) this.spawnPickup('crate', e.x, e.y, 600);
    if (e.dropsPower) this.spawnPickup('power', e.x, e.y, 400);
    if (e.dropsSoda) this.spawnPickup('soda', e.x, e.y, 500);
    if (e.dropsIce) this.spawnPickup('ice', e.x, e.y, 500);

    if (!this.attractDemo) {
      this.addScoreFloat(
        e.x,
        e.y - 6,
        close ? `+${awarded}!` : `+${awarded}`,
        close ? PALETTE.iceCyan : PALETTE.slugYellow,
        e.isMidBoss ? 1.35 : close ? 1.1 : 0.96,
      );
    }

    const dict = getDict(this.lang);
    if (fromIpo) {
      const label = this.fxRng.next() < 0.5 ? dict.popups.listed : dict.popups.listedForced;
      this.addPopup(e.x, e.y, label, PALETTE.cream, PALETTE.dinerRed, 1.0);
    } else if (close && !this.attractDemo && !e.isMidBoss) {
      this.addPopup(e.x, e.y - 24, dict.arcade.pointBlank, PALETTE.ink, PALETTE.iceCyan, 0.82);
    } else if (e.dropsArch) {
      this.addPopup(e.x, e.y - 16, dict.popups.pow, PALETTE.ink, PALETTE.archYellow, 0.92);
    }
  }

  private checkBulletHitBoss(b: Bullet): boolean {
    const boss = this.boss!;
    return resolveBulletHitBoss(boss, b, this.ipoActiveTimer > 0, {
      simRand: () => this.simRng.next(),
      spawnImpactSparks: (x, y, color, count) => this.spawnImpactSparks(x, y, color, count),
      playSfx: (id) => this.audio.playSfx(id),
      setMinShakeMag: (mag) => {
        this.shakeMag = Math.max(this.shakeMag, mag);
      },
      setHitstop: (timer) => {
        this.hitstopTimer = timer;
      },
      spawnExplosion: (x, y, color, count, comicFireball) =>
        this.spawnExplosion(x, y, color, count, comicFireball),
      spawnPickup: (kind, x, y, value) => this.spawnPickup(kind, x, y, value),
      addTurretDownPopup: (x, y) => {
        this.addPopup(
          x,
          y,
          getDict(this.lang).popups.turretDown,
          PALETTE.ink,
          PALETTE.archYellow,
          1.15,
          1.55,
        );
      },
      addScoreFloat: (x, y, text, color, scale) => this.addScoreFloat(x, y, text, color, scale),
      addScore: (base) => {
        this.addScore(base);
      },
      rumble: (intensity) => this.rumble(intensity),
      triggerBossDefeated: () => this.triggerBossDefeated(),
      onVenomMarked: (x, y, fresh) => {
        if (!this.attractDemo) {
          this.audio.playSfx('venom_mark');
          if (fresh) {
            this.addPopup(
              x,
              y - 18,
              getDict(this.lang).popups.venomMark,
              PALETTE.cream,
              '#3388FF',
              0.88,
            );
          }
        }
      },
    });
  }

  private triggerBossDefeated(): void {
    const b = this.boss;
    if (!b || b.defeatedTimer > 0) return;
    b.hp = 0;
    const isTlb = b.kind === 'tlb-fortress';
    if (isTlb) {
      this.tlbDefeated = true;
      b.defeatedTimer = 3.2;
      this.bossSlowmoTimer = 3.2;
    } else {
      b.defeatedTimer = 2.4;
      this.bossSlowmoTimer = 0.9;
    }
    this.screenFlash = 0.72;
    b.laserState = 'idle';
    this.hitstopTimer = 0.1;
    this.shakeMag = 15;
    this.clearEnemyBulletsToFries(b.x, b.y, 1000, true);
    const bossPts = isTlb
      ? 50000
      : b.kind === 'drive-thru-boss'
        ? 30000
        : b.stageIndex === 2
          ? 25000
          : 12000;
    this.addScore(bossPts);
    this.addScoreFloat(b.x, b.y - 30, `+${bossPts}`, PALETTE.archYellow, 1.45);
    this.enemiesListed += 1;
    this.audio.playSfx('ipo');
    this.rumble('heavy');
    this.addPopup(b.x, b.y, getDict(this.lang).popups.delisted, PALETTE.cream, PALETTE.dinerRed, 1.35, 1.7);
    this.spawnPickup('arch', b.x, b.y, 2000);
    this.spawnPickup('ice', b.x - 36, b.y + 12, 500);
    this.spawnPickup('soda', b.x + 36, b.y + 12, 500);
  }

  private finishStageClear(): void {
    this.boss = null;
    this.audio.playSfx('clear');

    if (this.mode === 'boss_rush') {
      if (this.player.ice < this.player.maxIce) this.player.ice += 1;
      const encounters = this.getBossRushEncounters();
      if (this.bossRushStep >= encounters.length - 1) {
        this.enterEndState(true);
      } else {
        this.startBossRushEncounter(this.bossRushStep + 1);
      }
      return;
    }

    if (this.mode === 'caravan') {
      const timeBonus = 30000 + Math.round(this.caravanTimeLeft * 500);
      this.stageClearBonus = timeBonus;
      this.score += timeBonus;
      this.checkExtend();
      this.enterEndState(true);
      return;
    }

    if (this.mode === 'daily') {
      this.stageClearBonus = 15000;
      this.score += 15000;
      this.checkExtend();
      this.enterEndState(true);
      return;
    }

    if (this.mode === 'practice') {
      this.enterEndState(true);
      return;
    }

    if (this.stageNoMiss) {
      this.checkTrophies({ stageNoMissClear: true, stageIndexCleared: this.stageIndex });
    }

    const stageBonus = 5000;
    const archBonus = this.stageArches * (this.currentLoop === 2 ? LOOP2_ARCH_TALLY_BONUS : 1000);
    const iceBonus = this.player.ice * 1500;
    const noMissBonus = this.stageNoMiss ? 10000 : 0;
    const totalBonus = stageBonus + archBonus + iceBonus + noMissBonus;
    this.stageClearBonus = totalBonus;
    this.score += totalBonus;
    this.checkExtend();

    const grade: TallyBreakdown['grade'] = computeStageGrade({
      stageHits: this.stageHits,
      continuesUsedInStage: this.stageContinuesUsed,
      stageArches: this.stageArches,
      stageScore: Math.max(0, this.score - this.stageStartScore),
    });
    this.tally = {
      stageBonus,
      archBonus,
      iceBonus,
      noMissBonus,
      totalBonus,
      shownRatio: 0,
      grade,
      stamped: false,
    };

    if (this.stageIndex === 0) this.speak('s1_clear', 4.0);
    else if (this.stageIndex === 1) this.speak('s2_clear', 4.0);
    this.state = 'stage_clear';
    this.clearElapsed = 0;
    this.clearTimer = STAGE_CLEAR_TALLY_TIME;
    this.emitHud();
  }

  private advanceAfterStageClear(): void {
    this.tally = null;
    if (this.mode === 'campaign') {
      if (this.currentLoop === 1) {
        if (this.stageIndex >= 2) {
          if (
            qualifiesForLoop2({
              mode: this.mode,
              difficulty: this.dip.difficulty,
              continuesUsed: this.continuesUsed,
              arches: this.arches,
              policy: this.loop2Policy,
            })
          ) {
            this.currentLoop = 2;
            this.loopReached = 2;
            this.loop2ContinuesUsed = 0;
            this.loop2IntroBanner = true;
            this.beginReturnStage(0);
          } else {
            this.enterEndState(true);
          }
          return;
        }
        this.beginStage(this.stageIndex + 1);
        return;
      }

      // Loop 2 Return Cruise progression
      if (this.returnStageIndex < 2) {
        this.beginReturnStage((this.returnStageIndex + 1) as 0 | 1 | 2);
        return;
      }
      if (this.returnStageIndex === 2) {
        if (
          qualifiesForTlb({
            loop2ContinuesUsed: this.loop2ContinuesUsed,
            arches: this.arches,
            policy: this.loop2Policy,
          })
        ) {
          this.beginReturnStage(3);
        } else {
          this.tlbDefeated = false;
          this.enterEndState(true);
        }
        return;
      }
      this.enterEndState(true);
      return;
    }

    const nextIdx = (this.stageIndex + 1) % STAGES.length;
    if (nextIdx === 0) this.endlessLoop += 1;
    this.beginStage(nextIdx);
  }

  private executeIpoBlast(): void {
    const dict = getDict(this.lang);
    this.rumble('heavy');
    this.showSkillBanner(dict.hud.skillSuperBanner, '', PALETTE.archYellow, IPO_ACTIVE_TIME);
    this.clearEnemyBulletsToFries(this.player.x, this.player.y, 1000, true);
    this.compactBullets();
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.shieldHp = 0;
      e.hp -= 260;
      e.hitFlash = 0.25;
      if (e.hp <= 0) this.killEnemy(i, true);
    }
    if (this.boss && !this.boss.entering && this.boss.defeatedTimer <= 0 && this.boss.phaseShiftTimer <= 0) {
      const isEmperor = this.boss.kind === 'emperor-boss';
      const isTlb = this.boss.kind === 'tlb-fortress';
      const isDriveThru = this.boss.kind === 'drive-thru-boss';
      if (isEmperor || isTlb || isDriveThru) {
        for (const pt of this.boss.parts) {
          if (!pt.alive) continue;
          pt.hitFlash = 0.28;
          pt.hp -= 450;
          if (pt.hp <= 0) {
            pt.alive = false;
            this.spawnExplosion(this.boss.x + pt.offsetX, this.boss.y + pt.offsetY, PALETTE.archYellow, 18, true);
            this.addPopup(this.boss.x + pt.offsetX, this.boss.y + pt.offsetY, dict.popups.turretDown, PALETTE.ink, PALETTE.archYellow, 1.15, 1.55);
          }
        }
      }
      const burst = isTlb
        ? 700
        : isEmperor || isDriveThru
          ? 650
          : this.boss.kind === 'burger-boss'
            ? 550
            : 450;
      const floor = nextBossPhaseFloor(this.boss);
      this.boss.hp = Math.max(floor, this.boss.hp - burst);
      this.boss.hitFlash = 0.28;
      this.boss.laserState = 'idle';
      this.addPopup(this.boss.x, this.boss.y, dict.popups.listed, PALETTE.cream, PALETTE.dinerRed, 1.3, 1.55);
      if (this.boss.hp <= 0) this.triggerBossDefeated();
    }
  }

  private applyIpoDamageTick(dt: number): void {
    if (this.boss && !this.boss.entering && this.boss.defeatedTimer <= 0 && this.boss.phaseShiftTimer <= 0) {
      const dps =
        this.boss.kind === 'tlb-fortress'
          ? 200
          : this.boss.kind === 'emperor-boss' || this.boss.kind === 'drive-thru-boss'
            ? 180
            : this.boss.kind === 'burger-boss'
              ? 120
              : 100;
      const floor = nextBossPhaseFloor(this.boss);
      this.boss.hp = Math.max(floor, this.boss.hp - dps * dt);
      if (this.boss.hp <= 0) this.triggerBossDefeated();
    }
  }

  private onGraze(bx: number, by: number): void {
    const ch = getChassisSpec(this.player.chassis);
    const expressMult =
      this.stageIndex === 3 &&
      this.laneSignal.phase === 'active' &&
      this.laneSignal.kind === 'express' &&
      isInsideLane(this.player.x, this.laneSignal.lane)
        ? 1.25
        : 1;
    const modMult =
      (this.hasDailyMod('solar_flare') ? 1.5 : 1) *
      (this.hasDailyMod('turbo_fizz') ? 1.5 : 1) *
      expressMult;
    this.player.fizz = clamp(this.player.fizz + FIZZ_GRAZE_GAIN * ch.grazeFizzMult * modMult, 0, FIZZ_MAX);
    if (this.player.fizz >= FIZZ_MAX) {
      if (!this.player.overfizzActive) {
        this.player.overfizzActive = true;
        this.addPopup(this.player.x, this.player.y - 30, getDict(this.lang).v15.overfizzBanner, PALETTE.ink, PALETTE.archYellow, 1.08);
      }
      this.player.overfizz = clamp(this.player.overfizz + 0.055, 0, 1);
      this.overfizzIdleTimer = 0;
      this.multiplier = this.calcMultiplier(this.combo);
      if (this.player.overfizz >= 0.99) this.checkTrophies();
    }
    this.player.wobble = Math.min(1, this.player.wobble + 0.35);
    this.addScore(150);
    if (!this.attractDemo) this.audio.playSfx('graze');
    this.spawnBubble((this.player.x + bx) / 2, (this.player.y + by) / 2, 2, PALETTE.iceCyan);
    if (this.player.fizz >= FIZZ_MAX && !this.spokeHighGraze) {
      this.spokeHighGraze = true;
      this.speak('graze_high', 3.4);
    }
  }

  private hurtPlayer(fromHeat: boolean): void {
    const p = this.player;
    const ch = getChassisSpec(p.chassis);
    if (this.attractDemo || (p.iframeTimer > 0 && !fromHeat)) return;

    if (
      !fromHeat &&
      this.dip.autoDash &&
      p.fizz >= ch.dashCost &&
      p.dashCooldown <= 0 &&
      p.dashTimer <= 0
    ) {
      this.tryFizzDash(true);
      return;
    }

    if (p.overfizzActive) {
      p.fizz = 0;
      p.overfizz = 0;
      p.overfizzActive = false;
      this.overfizzIdleTimer = 0;
      this.addPopup(p.x, p.y - 30, getDict(this.lang).v15.fizzVented, PALETTE.cream, PALETTE.dinerRed, 1.05);
    }

    p.ice -= 1;
    this.rankLevel = Math.max(0, this.rankLevel - 0.25);
    this.stageNoMiss = false;
    this.stageHits += 1;
    this.medalStep = 0;
    p.iframeTimer = PLAYER_IFRAMES;
    p.wobble = 1;
    this.combo = Math.floor(this.combo * 0.5);
    this.multiplier = this.calcMultiplier(this.combo);
    this.hitstopTimer = 0.08;
    this.shakeMag = 12;
    this.screenFlash = 0.45;
    this.audio.playSfx('hurt');
    this.rumble('medium');
    this.spawnExplosion(p.x, p.y, PALETTE.iceCyan, 16, true);
    this.clearEnemyBulletsToFries(p.x, p.y, ch.hurtClearR, false);
    this.speak('hurt_ice', 3.2);

    if (p.ice <= 0) {
      p.ice = 0;
      if (this.continuesLeft > 0) {
        this.state = 'continue';
        this.continueTimer = CONTINUE_SECONDS;
      } else {
        this.enterEndState(false);
      }
    }
    this.emitHud();
  }

  private clearEnemyBulletsToFries(cx: number, cy: number, radius: number, convertToFries: boolean): void {
    const r2 = radius * radius;
    let converted = 0;
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (b.dead || b.owner !== 'enemy') continue;
      if (distSq(b.x, b.y, cx, cy) <= r2) {
        if (convertToFries) {
          this.spawnPickup('fries', b.x, b.y, 100, true);
          converted += 1;
        } else {
          this.spawnBubble(b.x, b.y, 2, PALETTE.icePale);
        }
        b.dead = true;
      }
    }
    if (convertToFries && this.ipoActiveTimer > 0 && converted > 0) {
      this.ipoConvertCount += converted;
      if (this.ipoConvertCount > this.maxIpoConvert) {
        this.maxIpoConvert = this.ipoConvertCount;
        if (this.maxIpoConvert >= 35) this.checkTrophies();
      }
    }
  }

  private spawnPickup(kind: PickupKind, x: number, y: number, value: number, magnet = false): void {
    this.pickups.push({
      kind,
      x,
      y,
      vx: (this.simRng.next() - 0.5) * 44,
      vy: -65 - this.simRng.next() * 35,
      r: kind === 'fries' ? 10 : 16,
      age: 0,
      magnetized: magnet,
      value,
    });
  }

  private updatePickups(dt: number, globalMagnet: boolean): void {
    const p = this.player;
    const expressFryMagnet =
      this.stageIndex === 3 &&
      this.laneSignal.phase === 'active' &&
      this.laneSignal.kind === 'express' &&
      isInsideLane(p.x, this.laneSignal.lane);
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.age += dt;
      const d2 = distSq(pk.x, pk.y, p.x, p.y);
      const magnetR = pk.kind === 'fries' && expressFryMagnet ? 190 : BASE_MAGNET_R;
      if (globalMagnet || d2 < magnetR * magnetR) pk.magnetized = true;

      if (pk.magnetized) {
        const dx = p.x - pk.x;
        const dy = p.y - pk.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const spd = 560;
        pk.vx = (dx / d) * spd;
        pk.vy = (dy / d) * spd;
      } else {
        pk.vx *= 0.96;
        pk.vy = Math.min(142, pk.vy + 220 * dt);
      }
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;

      if (d2 < (pk.r + 24) ** 2) {
        this.collectPickup(pk);
        this.pickups.splice(i, 1);
        continue;
      }
      if (pk.y > GAME_H + 40) {
        if (pk.kind === 'fries') {
          this.medalStep = 0; // Classic medal chain resets when a fry is dropped!
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(pk: Pickup): void {
    const p = this.player;
    const dict = getDict(this.lang);

    if (pk.kind === 'fries') {
      const medalVal = MEDAL_VALUES[this.medalStep] ?? 5000;
      const isMax = this.medalStep === MEDAL_VALUES.length - 1;
      this.score += medalVal;
      this.checkExtend();
      if (!this.attractDemo) {
        this.audio.playMedal(this.medalStep);
        this.addScoreFloat(
          pk.x,
          pk.y - 10,
          isMax ? `${medalVal} ${dict.arcade.medalMax}` : `${medalVal}`,
          isMax ? PALETTE.iceCyan : PALETTE.archYellow,
          isMax ? 1.15 : 0.92,
        );
      }
      this.medalStep = Math.min(MEDAL_VALUES.length - 1, this.medalStep + 1);
      if (this.medalStep === 5) this.checkTrophies();
      p.fizz = clamp(p.fizz + 0.9, 0, FIZZ_MAX);
      return;
    }

    this.addScore(pk.value);

    if (pk.kind === 'arch') {
      this.arches += 1;
      this.stageArches += 1;
      if (!this.attractDemo) this.audio.playSfx('arch');
      this.addPopup(p.x, p.y - 24, dict.popups.arch, PALETTE.ink, PALETTE.archYellow, 1.0, 1.45);
      if (this.arches === 1) this.speak('pickup_arch', 3.6);
    } else if (pk.kind === 'ice') {
      p.ice = Math.min(p.maxIce, p.ice + 1);
      p.heat = 0;
      if (!this.attractDemo) this.audio.playSfx('powerup');
      this.addPopup(p.x, p.y - 24, dict.popups.ice, PALETTE.ink, PALETTE.iceCyan, 1.05, 1.45);
    } else if (pk.kind === 'soda') {
      p.fizz = clamp(p.fizz + FIZZ_SODA_GAIN, 0, FIZZ_MAX);
      p.heat = Math.max(0, p.heat - 20);
      if (!this.attractDemo) this.audio.playSfx('powerup');
      this.addPopup(p.x, p.y - 24, dict.popups.cool, PALETTE.ink, PALETTE.colaLight, 0.95, 1.25);
    } else if (pk.kind === 'power') {
      if (!this.attractDemo) this.audio.playSfx('powerup');
      if (p.weaponLv < MAX_WEAPON_LV) {
        p.weaponLv += 1;
        this.showSkillBanner(`${dict.hud.skillLevelUp} LV.${p.weaponLv}`, '', PALETTE.archYellow, 1.6);
      } else {
        this.addScore(2500);
        p.fizz = clamp(p.fizz + 15, 0, FIZZ_MAX);
      }
    } else if (pk.kind === 'crate') {
      if (!this.attractDemo) this.audio.playSfx('powerup');
      const nextCrew = buildActiveCrewOrder(this.crewLoadout).find((c) => !p.crew.includes(c));
      if (nextCrew) {
        p.crew.push(nextCrew);
        this.checkTrophies();
        if (nextCrew === 'jellyfish') this.speak('recruit_jellyfish', 4.4);
        else if (nextCrew === 'pufferfish') this.speak('recruit_pufferfish', 4.4);
        else if (nextCrew === 'mantis') this.speak('recruit_mantis', 4.4);
        else if (nextCrew === 'heron') this.speak('recruit_heron', 4.4);
        else if (nextCrew === 'octopus') this.speak('recruit_octopus', 4.4);
        this.showSkillBanner(
          `${dict.crew[nextCrew].name} ${dict.hud.skillRecruitSuffix}`,
          dict.crew[nextCrew].weapon,
          PALETTE.gaugeMint,
          2.0,
        );
      } else if (p.weaponLv < MAX_WEAPON_LV) {
        p.weaponLv += 1;
        this.showSkillBanner(`${dict.hud.skillLevelUp} LV.${p.weaponLv}`, '', PALETTE.archYellow, 1.6);
      } else {
        this.addScore(3500);
        p.fizz = clamp(p.fizz + 25, 0, FIZZ_MAX);
      }
    }
  }

  private registerCombo(): void {
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = 3.2;
    this.multiplier = this.calcMultiplier(this.combo);
  }

  private calcMultiplier(combo: number): number {
    const base = Math.min(8.0, 1 + Math.floor(combo / 3) * 0.5);
    const overMult = this.player.overfizzActive ? 1 + 0.15 + this.player.overfizz * 0.85 : 1;
    return Number((base * overMult).toFixed(1));
  }

  private addScore(base: number): number {
    const pts = Math.round(base * this.multiplier * this.getEffectiveTuning().scoreMult);
    this.score += pts;
    this.checkExtend();
    return pts;
  }

  private checkExtend(): void {
    if (this.attractDemo) return;
    while (
      this.nextExtendIdx < EXTEND_THRESHOLDS.length &&
      this.score >= EXTEND_THRESHOLDS[this.nextExtendIdx]
    ) {
      this.nextExtendIdx += 1;
      if (this.player.ice < this.player.maxIce) {
        this.player.ice += 1;
      } else {
        this.score += 10000;
      }
      this.extendBannerTimer = 2.6;
      this.screenFlash = 0.35;
      this.audio.playSfx('extend');
      this.rumble('medium');
    }
  }

  private spawnBubble(x: number, y: number, count: number, color: string): void {
    if (this.particles.length >= MAX_PARTICLES) return;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      this.particles.push({
        x: x + (this.fxRng.next() - 0.5) * 14,
        y: y + (this.fxRng.next() - 0.5) * 14,
        vx: (this.fxRng.next() - 0.5) * 80,
        vy: -30 - this.fxRng.next() * 80,
        size: 3 + this.fxRng.next() * 4,
        color,
        stroke: true,
        life: 0.4 + this.fxRng.next() * 0.25,
        maxLife: 0.65,
        kind: 'bubble',
        rot: 0,
        vrot: 0,
      });
    }
  }

  private spawnImpactSparks(x: number, y: number, color: string, count: number): void {
    if (this.particles.length >= MAX_PARTICLES) return;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      const a = this.fxRng.next() * Math.PI * 2;
      const spd = 90 + this.fxRng.next() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3.5 + this.fxRng.next() * 2.5,
        color,
        stroke: false,
        life: 0.14 + this.fxRng.next() * 0.08,
        maxLife: 0.22,
        kind: 'spark',
        rot: a,
        vrot: 0,
      });
    }
  }

  private spawnExplosion(x: number, y: number, color: string, count: number, comicFireball = false): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES + 1);
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 16,
      color,
      stroke: false,
      life: 0.34,
      maxLife: 0.34,
      kind: 'ring',
      rot: 0,
      vrot: 0,
    });
    if (comicFireball) {
      for (let f = 0; f < 4; f++) {
        if (this.particles.length >= MAX_PARTICLES) {
          this.particles.splice(0, this.particles.length - MAX_PARTICLES + 1);
        }
        const a = (f / 4) * Math.PI * 2 + this.fxRng.next() * 0.5;
        this.particles.push({
          x: x + Math.cos(a) * 10,
          y: y + Math.sin(a) * 10,
          vx: Math.cos(a) * 38,
          vy: Math.sin(a) * 38,
          size: 13 + this.fxRng.next() * 7,
          color: PALETTE.orangeHot,
          stroke: true,
          life: 0.32 + this.fxRng.next() * 0.14,
          maxLife: 0.46,
          kind: 'fireball',
          rot: 0,
          vrot: 0,
        });
      }
    }
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) break;
      const a = this.fxRng.next() * Math.PI * 2;
      const spd = 65 + this.fxRng.next() * 195;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 4 + this.fxRng.next() * 6,
        color: i % 3 === 0 ? PALETTE.cream : color,
        stroke: true,
        life: 0.35 + this.fxRng.next() * 0.25,
        maxLife: 0.6,
        kind: i % 2 === 0 ? 'shard' : 'star',
        rot: this.fxRng.next() * Math.PI,
        vrot: (this.fxRng.next() - 0.5) * 12,
      });
    }
  }

  private addScoreFloat(x: number, y: number, text: string, color: string, scale = 1): void {
    if (this.scoreFloats.length > 26) this.scoreFloats.shift();
    this.scoreFloats.push({
      x: clamp(x, 42, GAME_W - 42),
      y: clamp(y, 44, GAME_H - 44),
      vy: -42,
      text,
      color,
      scale,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  private addPopup(
    x: number,
    y: number,
    text: string,
    color: string,
    bgColor: string,
    scale = 1,
    duration = 1.25,
  ): void {
    if (this.popups.length > 14) this.popups.shift();
    let py = clamp(y, 52, GAME_H - 52);
    const px = clamp(x, 66, GAME_W - 66);
    for (let pass = 0; pass < 3; pass++) {
      const clash = this.popups.some(
        (existing) => Math.abs(existing.x - px) < 90 && Math.abs(existing.y - py) < 30,
      );
      if (!clash) break;
      py = Math.max(52, py - 28);
    }
    this.popups.push({
      x: px,
      y: py,
      vy: -34,
      text,
      color,
      bgColor,
      scale,
      life: duration,
      maxLife: duration,
      tilt: (this.fxRng.next() - 0.5) * 0.14,
    });
  }

  private updateMuzzleFlashes(dt: number): void {
    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      this.muzzleFlashes[i].life -= dt;
      if (this.muzzleFlashes[i].life <= 0) this.muzzleFlashes.splice(i, 1);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.rot += pt.vrot * dt;
    }
  }

  private updateScoreFloats(dt: number): void {
    for (let i = this.scoreFloats.length - 1; i >= 0; i--) {
      const sf = this.scoreFloats[i];
      sf.life -= dt;
      if (sf.life <= 0) {
        this.scoreFloats.splice(i, 1);
        continue;
      }
      sf.y += sf.vy * dt;
      sf.vy *= 0.94;
    }
  }

  private updatePopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.9;
    }
  }

  private computeRank(): RankGrade {
    const victory = this.state === 'victory';
    const stageReached =
      this.mode === 'endless'
        ? this.endlessLoop * STAGES.length + this.stageIndex + 1
        : this.mode === 'boss_rush'
          ? this.bossRushStep + 1
          : this.currentLoop === 2
            ? 3 + this.returnStageIndex + 1
            : this.stageIndex + 1;
    return computeFinalRank({
      mode: this.mode,
      victory,
      oneCC:
        (victory || (this.mode === 'endless' && this.endlessLoop >= 1)) &&
        isAuthenticOneCC(this.continuesUsed, this.dip),
      score: this.score,
      arches: this.arches,
      stageReached,
      endlessLoop: this.endlessLoop,
      bossRushStep: this.bossRushStep,
      ly: this.getCurrentLy(),
      continuesUsed: this.continuesUsed,
      playTimeSec: this.playTimeSec,
      loopReached: this.loopReached,
      tlbDefeated: this.tlbDefeated,
    });
  }

  private getCurrentLy(): number {
    if (this.currentLoop === 2) {
      const sector = RETURN_SECTORS[this.returnStageIndex];
      const stageProgress = clamp(this.stageTime / sector.durationSec, 0, 1);
      return computeReturnLy(this.returnStageIndex, stageProgress);
    }
    if (this.tlbActive && this.mode === 'practice') {
      const sector = RETURN_SECTORS[3];
      const stageProgress = clamp(this.stageTime / sector.durationSec, 0, 1);
      return computeReturnLy(3, stageProgress);
    }
    const cfg = STAGES[this.stageIndex];
    const encounters = this.getBossRushEncounters();
    const stageProgress =
      this.mode === 'boss_rush'
        ? clamp(this.bossRushStep / encounters.length, 0, 1)
        : this.mode === 'caravan'
          ? clamp(1 - this.caravanTimeLeft / CARAVAN_DURATION_SEC, 0, 1)
          : clamp(this.stageTime / cfg.durationSec, 0, 1);
    const loopBaseLy = this.endlessLoop * TOTAL_LY;
    return Number((loopBaseLy + cfg.startLy + (cfg.endLy - cfg.startLy) * stageProgress).toFixed(2));
  }

  private draw(): void {
    const dict = getDict(this.lang);
    const stageCopy =
      this.currentLoop === 2 || this.tlbActive
        ? dict.v20.returnStages[this.returnStageIndex]
        : dict.stages[Math.min(3, this.stageIndex)];
    const encounters = this.getBossRushEncounters();
    const sx = (this.fxRng.next() - 0.5) * this.shakeMag * 1.8;
    const sy = (this.fxRng.next() - 0.5) * this.shakeMag * 1.8;
    const showArcadeHud =
      this.state === 'playing' ||
      this.state === 'warning' ||
      this.state === 'cutin' ||
      this.state === 'paused' ||
      this.state === 'stage_clear';

    this.renderer.render(this.ctx, {
      time: this.time,
      stageIndex: this.stageIndex,
      loop: this.currentLoop,
      returnStageIndex: this.returnStageIndex,
      tlbActive: this.tlbActive,
      laneSignal: this.stageIndex === 3 ? this.laneSignal : null,
      laneExpressText: dict.v20.laneExpress,
      laneConvoyText: dict.v20.laneConvoy,
      returnBadge: dict.v20.returnBadge,
      heatwaveIntensity: this.heatwaveActive ? 0.5 + 0.5 * Math.sin(this.time * 5) : 0,
      shakeX: sx,
      shakeY: sy,
      ipoActiveTimer: this.ipoActiveTimer,
      ipoBeamAlpha: this.ipoActiveTimer > 0 ? Math.min(1, this.ipoActiveTimer / 0.45) : 0,
      screenFlash: this.screenFlash,
      highContrastBullets: this.highContrastBullets,
      reducedFlash: this.reducedFlash,
      alwaysShowHitbox: this.dip.alwaysHitbox,
      gameMode: this.mode,
      bossRushStep: this.bossRushStep,
      bossRushTotal: encounters.length,
      runElapsedMs: this.runElapsedMs,
      caravanTimeLeft: this.caravanTimeLeft,
      dailyDate: this.dailyConfig.dateKey,
      replayPlaying: this.replayPlaying,
      replayLabel: this.replayHeader
        ? `${dict.v15.replayHudTag} · ${this.replayHeader.initials}`
        : dict.v15.replayHudTag,
      recentTrophyText: this.recentTrophyId
        ? `${dict.v15.stampUnlockedPrefix}: ${dict.v15.trophies[this.recentTrophyId].name}`
        : null,
      overfizzLabel: dict.v15.overfizzBarLabel,
      showArcadeHud,
      attractDemo: this.attractDemo,
      titleBackdropOnly: isTitleBackdropOnly(this.state, this.attractDemo, this.replayPlaying),
      score: this.score,
      hiScore: this.hiScore,
      ly: this.getCurrentLy(),
      arches: this.arches,
      credits: this.credits,
      chainCount: this.combo,
      chainRatio: clamp(this.comboTimer / 3.2, 0, 1),
      medalStep: this.medalStep,
      extendBannerTimer: this.extendBannerTimer,
      extendText: dict.arcade.extendBanner,
      warningActive: this.state === 'warning',
      warningTitle:
        (this.tlbActive && this.state === 'warning') || this.pendingBossKind === 'tlb-fortress'
          ? dict.v20.trueWarningTitle
          : dict.arcade.warningTitle,
      warningSub: dict.arcade.warningSub,
      warningBossName:
        (this.tlbActive && this.state === 'warning') || this.pendingBossKind === 'tlb-fortress'
          ? dict.v20.returnStages[3].bossName
          : stageCopy.bossName,
      warningArmorLabel: dict.arcade.armorLabel,
      warningBossArmor: this.warningBossArmor,
      demoBannerText: dict.arcade.demoPlay,
      insertCoinText: dict.arcade.insertCoin,
      creditLabel: dict.arcade.credit,
      chainLabel: dict.arcade.chainLabel,
      bossLabel: dict.hud.boss,
      fizzLabel: dict.hud.fizz,
      archLabel: dict.hud.arches,
      skillBanner: this.skillBanner,
      player: this.player,
      enemies: this.enemies,
      boss: this.boss,
      bullets: this.bullets,
      pickups: this.pickups,
      foams: this.foams,
      particles: this.particles,
      muzzleFlashes: this.muzzleFlashes,
      scoreFloats: this.scoreFloats,
      popups: this.popups,
      stars: this.stars,
      bgProps: this.bgProps,
    });
  }

  private emitHud(): void {
    const cfg = STAGES[this.stageIndex];
    const dict = getDict(this.lang);
    const stageCopy =
      this.currentLoop === 2 || this.tlbActive
        ? dict.v20.returnStages[this.returnStageIndex]
        : dict.stages[this.stageIndex];
    const encounters = this.getBossRushEncounters();
    const durationSec =
      this.currentLoop === 2
        ? RETURN_SECTORS[this.returnStageIndex].durationSec
        : this.tlbActive
          ? RETURN_SECTORS[3].durationSec
          : cfg.durationSec;
    const stageProgress =
      this.mode === 'boss_rush'
        ? clamp(this.bossRushStep / encounters.length, 0, 1)
        : this.mode === 'caravan'
          ? clamp(1 - this.caravanTimeLeft / CARAVAN_DURATION_SEC, 0, 1)
          : clamp(this.stageTime / durationSec, 0, 1);
    const victory = this.state === 'victory';
    const allClearBadge: HudSnapshot['allClearBadge'] =
      victory && this.tlbDefeated
        ? '2-ALL★'
        : victory && this.loopReached === 2
          ? '2-ALL'
          : victory && this.mode === 'campaign'
            ? '1-ALL'
            : '';

    this.onHud({
      state: this.state,
      mode: this.mode,
      lang: this.lang,
      controlMode: this.controlMode,
      crt: this.crt,
      muted: this.audio.isMuted(),
      volume: this.audio.getVolume(),
      highContrastBullets: this.highContrastBullets,
      reducedFlash: this.reducedFlash,
      gamepadVibration: this.gamepadVibration,
      gamepadConnected: this.lastPadSample.connected,
      touchDetected: this.touchDetected,
      keyBindings: { ...this.keyBindings },
      playTimeSec: this.playTimeSec,
      stageReached:
        this.mode === 'boss_rush'
          ? this.bossRushStep + 1
          : this.currentLoop === 2
            ? 3 + this.returnStageIndex + 1
            : this.stageIndex + 1,
      dip: { ...this.dip },
      rankLevel: this.rankLevel,
      bossRushStep: this.bossRushStep,
      bossRushTotal: encounters.length,
      runElapsedMs: this.runElapsedMs,
      caravanTimeLeft: this.caravanTimeLeft,
      practiceConfig: { ...this.practiceConfig, crew: [...this.practiceConfig.crew] },
      currentBgm: this.audio.getCurrentTrack(),
      chassis: this.chassis,
      cabinetTheme: this.cabinetTheme,
      overfizz: this.player.overfizz,
      overfizzActive: this.player.overfizzActive,
      dailyDate: this.dailyConfig.dateKey,
      dailyModifiers: [...this.dailyConfig.modifiers],
      replayPlaying: this.replayPlaying,
      replayLabel: this.replayHeader
        ? `${dict.v15.replayHudTag} · ${this.replayHeader.initials}`
        : dict.v15.replayHudTag,
      lastReplayCode: this.lastReplayCode,
      hasSavedDemo: this.hasSavedDemo,
      recentTrophyId: this.recentTrophyId,
      trophiesUnlocked: this.unlockedTrophies.length,
      trophiesTotal: TROPHY_ORDER.length,

      stageIndex: this.stageIndex,
      endlessLoop: this.endlessLoop,
      stageProgress,
      ly: this.getCurrentLy(),
      loop: this.currentLoop,
      loopReached: this.loopReached,
      returnStageIndex: this.returnStageIndex,
      loop2Policy: this.loop2Policy,
      tlbActive: this.tlbActive,
      tlbDefeated: this.tlbDefeated,
      bossRushEx: this.bossRushEx,
      allClearBadge,
      laneSignal: this.stageIndex === 3 ? { ...this.laneSignal } : null,
      loop2IntroBanner: this.loop2IntroBanner,

      score: this.score,
      hiScore: this.hiScore,
      combo: this.combo,
      multiplier: this.multiplier,
      comboHistory: this.comboHistory.slice(),

      ice: this.player.ice,
      maxIce: this.player.maxIce,
      heat: this.player.heat,
      fizz: this.player.fizz,
      weaponLv: this.player.weaponLv,
      arches: this.arches,
      credits: this.credits,
      attractDemo: this.attractDemo,
      continuesLeft: this.continuesLeft,
      continuesUsed: this.continuesUsed,
      continueTimer: Math.max(0, Math.ceil(this.continueTimer)),
      formation: this.player.formation,
      crew: this.player.crew.slice(),
      crewLoadout: [...this.crewLoadout],
      heatwaveActive: this.heatwaveActive,

      medalStep: this.medalStep,
      chainCount: this.combo,
      chainRatio: clamp(this.comboTimer / 3.2, 0, 1),
      warningActive: this.state === 'warning',
      warningBossArmor: this.warningBossArmor,
      extendBannerTimer: this.extendBannerTimer,
      tally: this.tally ? { ...this.tally } : null,
      stageNoMiss: this.stageNoMiss,

      bossActive: Boolean(this.boss),
      bossName: stageCopy.bossName,
      bossTitle: stageCopy.bossTitle,
      bossHpRatio: this.boss ? clamp(this.boss.hp / this.boss.maxHp, 0, 1) : 0,
      bossPhase: this.boss ? this.boss.phase : 0,
      bossTotalPhases: this.boss ? this.boss.totalPhases : 0,

      dialogue: this.dialogue ? { ...this.dialogue } : null,
      ipoActive: this.ipoActiveTimer > 0,
      rank: this.computeRank(),
      oneCC: this.state === 'victory' && isAuthenticOneCC(this.continuesUsed, this.dip),
      enemiesListed: this.enemiesListed,
      maxCombo: this.maxCombo,
      stageClearBonus: this.stageClearBonus,
    });
  }
}
