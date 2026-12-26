export const GAME_W = 540;
export const GAME_H = 760;
export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const PLAYER_SPEED = 345;
export const PLAYER_FOCUS_SPEED = 178;
export const PLAYER_HITBOX_R = 10;
export const PLAYER_GRAZE_R = 40;
export const PLAYER_START_ICE = 3;
export const PLAYER_MAX_ICE = 4;
export const PLAYER_IFRAMES = 1.35;
export const PLAYER_HURT_CLEAR_R = 95;
export const PLAYER_START_X = GAME_W / 2;
export const PLAYER_START_Y = GAME_H - 124;

export const AUTO_COLLECT_Y = GAME_H * 0.28;
export const BASE_MAGNET_R = 96;

export const FIZZ_MAX = 100;
export const FIZZ_DASH_COST = 30;
export const FIZZ_DASH_DURATION = 0.28;
export const FIZZ_DASH_SPEED = 700;
export const FOAM_WAKE_LIFE = 0.6;
export const FOAM_WAKE_R = 28;
export const FIZZ_GRAZE_GAIN = 3.2;
export const FIZZ_SODA_GAIN = 20;

export const IPO_CUTIN_TIME = 1.15;
export const IPO_ACTIVE_TIME = 1.85;

export const MAX_CONTINUES = 3;
export const UNLIMITED_CONTINUES = -1;
export const CONTINUE_SECONDS = 9;
export const MAX_WEAPON_LV = 5;
export const TOTAL_LY = 4.24;

export const EXTEND_THRESHOLDS: readonly number[] = [300000, 900000];
export const MEDAL_VALUES: readonly number[] = [100, 200, 500, 1000, 2000, 5000];
export const BOSS_WARNING_TIME = 2.2;
export const STAGE_CLEAR_TALLY_TIME = 4.4;
export const ATTRACT_IDLE_DELAY = 12.0;
export const MIN_SAVED_DEMO_TICKS = 180;
export const POINT_BLANK_R = 170;

export const PALETTE = {
  space: '#120E24',
  nebula: '#1E173A',
  ink: '#130D24',
  cream: '#F4ECD8',
  cabGray: '#232030',
  gaugeMint: '#32E6B7',

  colaDark: '#B84E16',
  colaMid: '#D96B27',
  colaLight: '#F5A642',
  iceCyan: '#63F2FF',
  icePale: '#C9FAFF',

  slugBlue: '#3388FF',
  slugBlueDark: '#1F56BA',
  slugCoral: '#FF66A6',
  slugYellow: '#FFE359',

  pigeonGray: '#9AA8BA',
  pigeonLight: '#EDF2F7',
  pigeonTeal: '#2BB39E',

  jellyLavender: '#C4A1FF',
  jellyCyan: '#7FF6FF',

  pufferCream: '#FFE8A3',
  pufferAmber: '#F59E3B',

  mantisEmerald: '#2ED8A3',
  mantisCoral: '#FF6E54',

  landSlug: '#82A63C',
  landSlugDark: '#5A7826',

  archYellow: '#FFC928',
  archGoldDark: '#D99414',
  dinerRed: '#E8353E',
  dinerRedDark: '#A81C24',

  proximaRed: '#FF4D3D',
  proximaMagenta: '#C4246A',
  white: '#FFFFFF',
  orangeHot: '#FF7D2E',
  cheese: '#FFCA3A',
} as const;
