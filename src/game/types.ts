import type { CrewId, DialogueKey, Lang, RankGrade, SpeakerId } from '../i18n/types.ts';
import type { ControlMode, KeyAction, KeyBindings } from './storage.ts';
import type { ChassisId } from './systems/chassis.ts';
import type { CompanionCrewId, CrewPresetId } from './systems/crew.ts';
import type { DailyModifierId } from './systems/daily.ts';
import type { Difficulty, DipSettings, VisualFilter } from './systems/dip.ts';
import type { PracticeConfig } from './systems/modes.ts';
import type { LaneSignalState, Loop2Policy } from './systems/returnLoop.ts';
import type { CabinetThemeId, TrophyId } from './systems/trophies.ts';

export type {
  CrewId,
  DialogueKey,
  Lang,
  RankGrade,
  SpeakerId,
  ControlMode,
  KeyAction,
  KeyBindings,
  Difficulty,
  DipSettings,
  VisualFilter,
  PracticeConfig,
  Loop2Policy,
  LaneSignalState,
  ChassisId,
  CompanionCrewId,
  CrewPresetId,
  DailyModifierId,
  CabinetThemeId,
  TrophyId,
};

export type GameMode = 'campaign' | 'endless' | 'boss_rush' | 'caravan' | 'daily' | 'practice';
export type Formation = 'wide' | 'focus';

export type GameState =
  | 'title'
  | 'stage_intro'
  | 'playing'
  | 'warning'
  | 'cutin'
  | 'paused'
  | 'continue'
  | 'stage_clear'
  | 'victory'
  | 'gameover';

export type EnemyKind =
  | 'hauler'
  | 'ketchup'
  | 'snail'
  | 'fryer'
  | 'cheese-guard'
  | 'cone'
  | 'elite-slug'
  | 'flare-mirror'
  | 'order-drone'
  | 'delivery-van'
  | 'toll-barrier';

export type FormationMotion =
  | 'straight'
  | 'sine'
  | 'swoop-l'
  | 'swoop-r'
  | 'flank-l'
  | 'flank-r'
  | 'midboss';

export type BossKind =
  | 'hauler-boss'
  | 'burger-boss'
  | 'emperor-boss'
  | 'drive-thru-boss'
  | 'tlb-fortress';

export type PickupKind = 'ice' | 'soda' | 'crate' | 'fries' | 'arch' | 'power';

export type BulletOwner = 'player' | 'enemy';

export type BulletStyle =
  | 'salt'
  | 'feather'
  | 'jelly-arc'
  | 'puffer-spine'
  | 'mantis-orb'
  | 'heron-wave'
  | 'octopus-beam'
  | 'orb-red'
  | 'orb-orange'
  | 'arch-boom'
  | 'ketchup'
  | 'cheese-ring'
  | 'cone-shot';

export interface PlayerState {
  playerIndex: 0 | 1;
  alive: boolean;
  downTimer: number;
  rescueProgress: number;
  personalScore: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ice: number;
  maxIce: number;
  fizz: number;
  overfizz: number;
  overfizzActive: boolean;
  chassis: ChassisId;
  heat: number;
  weaponLv: number;
  crew: CrewId[];
  formation: Formation;
  focusing: boolean;
  iframeTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  fireCooldown: number;
  pigeonCooldown: number;
  jellyCooldown: number;
  pufferCooldown: number;
  pufferPuffTimer: number;
  mantisCooldown: number;
  mantisPunchTimer: number;
  heronCooldown: number;
  heronStrikeTimer: number;
  octopusCooldown: number;
  octopusPulseTimer: number;
  bank: number;
  wobble: number;
  crackSeed: number;
}

export interface Bullet {
  owner: BulletOwner;
  style: BulletStyle;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  damage: number;
  age: number;
  maxAge: number;
  pierce: number;
  bulletCancels?: number;
  appliesVenom?: boolean;
  homing: boolean;
  slowOnHit: boolean;
  armorBreak: boolean;
  grazed: boolean;
  spin: number;
  dead: boolean;
  ownerIdx?: 0 | 1;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  startX: number;
  vx: number;
  vy: number;
  r: number;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  age: number;
  fireTimer: number;
  paramA: number;
  paramB: number;
  hitFlash: number;
  slowTimer: number;
  venomTimer: number;
  score: number;
  dropsArch: boolean;
  dropsCrate: boolean;
  dropsPower: boolean;
  dropsSoda: boolean;
  dropsIce: boolean;
  laserWarn: number;
  laserFire: number;
  laserAngle: number;
  formationId?: number;
  motion: FormationMotion;
  isMidBoss: boolean;
  knockbackY: number;
  tollGroupId?: number;
  tollDashed?: boolean;
  lane?: 0 | 1 | 2;
}

export interface BossPart {
  id: string;
  offsetX: number;
  offsetY: number;
  r: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hitFlash: number;
  fireTimer: number;
  venomTimer: number;
}

export interface BossState {
  kind: BossKind;
  stageIndex: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  r: number;
  hp: number;
  maxHp: number;
  phase: number;
  totalPhases: number;
  age: number;
  patternTimer: number;
  burstIndex: number;
  hitFlash: number;
  venomTimer: number;
  entering: boolean;
  defeatedTimer: number;
  phaseShiftTimer: number;
  parts: BossPart[];
  laserState: 'idle' | 'warn' | 'fire';
  laserTimer: number;
  laserX: number;
}

export interface Pickup {
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  magnetized: boolean;
  value: number;
}

export interface FoamZone {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  stroke: boolean;
  life: number;
  maxLife: number;
  kind: 'bubble' | 'shard' | 'spark' | 'smoke' | 'ring' | 'star' | 'fry-burst' | 'fireball';
  rot: number;
  vrot: number;
}

export interface MuzzleFlash {
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ScoreFloat {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface TallyBreakdown {
  stageBonus: number;
  archBonus: number;
  iceBonus: number;
  noMissBonus: number;
  totalBonus: number;
  shownRatio: number; // 0..1 ticking animation
  grade: 'S' | 'A' | 'B' | 'C';
  stamped: boolean;
}

export interface SkillBanner {
  text: string;
  sub: string;
  accent: string;
  life: number;
  maxLife: number;
}

export interface ComicPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  bgColor: string;
  scale: number;
  life: number;
  maxLife: number;
  tilt: number;
}

export interface DialogueEvent {
  id: number;
  speaker: SpeakerId;
  text: string;
  timer: number;
}

export interface StarSpec {
  x: number;
  y: number;
  size: number;
  speed: number;
  layer: 0 | 1 | 2;
  color: string;
  twinkle: number;
}

export interface BgProp {
  x: number;
  y: number;
  speed: number;
  scale: number;
  rot: number;
  vrot: number;
  kind: 'arch-beacon' | 'fry' | 'burger-sat' | 'lamp' | 'arch-tower';
  destructible: boolean;
  hp: number;
  maxHp: number;
  hitFlash: number;
  secretKind?: 'crown' | 'arch';
}

export interface WaveEvent {
  time: number;
  triggered: boolean;
  spawn: (stageCtx: { endlessLoop: number }) => EnemySpec[];
}

export interface EnemySpec {
  kind: EnemyKind;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  hpMult?: number;
  paramA?: number;
  paramB?: number;
  dropsArch?: boolean;
  dropsCrate?: boolean;
  dropsPower?: boolean;
  dropsSoda?: boolean;
  dropsIce?: boolean;
  formationId?: number;
  motion?: FormationMotion;
  isMidBoss?: boolean;
  tollGroupId?: number;
  lane?: 0 | 1 | 2;
}

export interface PlayerHudSummary {
  alive: boolean;
  ice: number;
  maxIce: number;
  heat: number;
  fizz: number;
  overfizz: number;
  overfizzActive: boolean;
  weaponLv: number;
  chassis: ChassisId;
  formation: Formation;
  crew: CrewId[];
  downTimer: number;
  rescueProgress: number;
  score: number;
}

export interface HudSnapshot {
  state: GameState;
  mode: GameMode;
  lang: Lang;
  controlMode: ControlMode;
  controlModeLocked: boolean;
  crt: boolean;
  muted: boolean;
  volume: number;
  highContrastBullets: boolean;
  reducedFlash: boolean;
  gamepadVibration: boolean;
  gamepadConnected: boolean;
  touchDetected: boolean;
  keyBindings: KeyBindings;
  playTimeSec: number;
  stageReached: number;
  dip: DipSettings;
  rankLevel: number;
  bossRushStep: number;
  bossRushTotal: number;
  runElapsedMs: number;
  caravanTimeLeft: number;
  practiceConfig: PracticeConfig;
  currentBgm: string;
  chassis: ChassisId;
  cabinetTheme: CabinetThemeId;
  overfizz: number;
  overfizzActive: boolean;
  dailyDate: string;
  dailyModifiers: DailyModifierId[];
  replayPlaying: boolean;
  replayLabel: string;
  lastReplayCode: string | null;
  hasSavedDemo: boolean;
  recentTrophyId: TrophyId | null;
  trophiesUnlocked: number;
  trophiesTotal: number;

  stageIndex: number;
  endlessLoop: number;
  stageProgress: number;
  ly: number;
  loop: 1 | 2;
  loopReached: 1 | 2;
  returnStageIndex: 0 | 1 | 2 | 3;
  loop2Policy: Loop2Policy;
  tlbActive: boolean;
  tlbDefeated: boolean;
  bossRushEx: boolean;
  allClearBadge: '1-ALL' | '2-ALL' | '2-ALL★' | '';
  laneSignal: LaneSignalState | null;
  loop2IntroBanner: boolean;

  score: number;
  hiScore: number;
  combo: number;
  multiplier: number;
  comboHistory: number[];

  ice: number;
  maxIce: number;
  heat: number;
  fizz: number;
  weaponLv: number;
  arches: number;
  credits: number;
  attractDemo: boolean;
  continuesLeft: number;
  continuesUsed: number;
  continueTimer: number;
  formation: Formation;
  crew: CrewId[];
  crewLoadout: [CrewId, CrewId, CrewId, CrewId];
  heatwaveActive: boolean;

  medalStep: number;
  chainCount: number;
  chainRatio: number;
  warningActive: boolean;
  warningBossArmor: number;
  extendBannerTimer: number;
  tally: TallyBreakdown | null;
  stageNoMiss: boolean;

  bossActive: boolean;
  bossName: string;
  bossTitle: string;
  bossHpRatio: number;
  bossPhase: number;
  bossTotalPhases: number;

  dialogue: DialogueEvent | null;
  ipoActive: boolean;
  rank: RankGrade;
  oneCC: boolean;
  enemiesListed: number;
  maxCombo: number;
  stageClearBonus: number;

  coopActive: boolean;
  playersCount: 1 | 2;
  preferredPlayers: 1 | 2;
  p1Alive: boolean;
  p1DownTimer: number;
  p1RescueProgress: number;
  p1Score: number;
  p2Score: number;
  p2: PlayerHudSummary | null;
  tetherActive: boolean;
  tagSuperActive: boolean;
  tagSuperReady: boolean;
  p2KeyBindings: KeyBindings;
  p2Chassis: ChassisId;
}
