import { type ChassisId, sanitizeChassisId } from './chassis.ts';
import { type DipSettings, sanitizeDipSettings } from './dip.ts';
import type { RankGrade } from '../../i18n/types.ts';

export const INP_UP = 1;
export const INP_DOWN = 2;
export const INP_LEFT = 4;
export const INP_RIGHT = 8;
export const INP_FOCUS = 16;
export const INP_FORM = 32;
export const INP_DASH = 64;
export const INP_SUPER = 128;

export type ReplayGameMode = 'campaign' | 'endless' | 'boss_rush' | 'caravan' | 'daily';

export interface ReplayHeader {
  v: 1;
  mode: ReplayGameMode;
  seed: number;
  chassis: ChassisId;
  dip: DipSettings;
  dailyDate?: string;
  score: number;
  rank: RankGrade;
  initials: string;
  totalTicks: number;
}

export interface ReplayTickInput {
  mask: number;
  pointer?: { x: number; y: number };
}

export interface DecodedReplay {
  header: ReplayHeader;
  ticks: ReplayTickInput[];
}

const PREFIX = 'UGT1-';
const MAX_STREAM_BYTES = 12000;
const VALID_MODES = new Set<string>(['campaign', 'endless', 'boss_rush', 'caravan', 'daily']);
const VALID_RANKS = new Set<string>(['D', 'C', 'B', 'A', 'S', 'SSS']);

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function bytesToBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(triple >> 18) & 63];
    out += B64_CHARS[(triple >> 12) & 63];
    if (has1) out += B64_CHARS[(triple >> 6) & 63];
    if (has2) out += B64_CHARS[triple & 63];
  }
  return out;
}

function base64UrlToBytes(text: string): Uint8Array | null {
  try {
    if (!/^[A-Za-z0-9\-_]+$/.test(text) || text.length % 4 === 1) return null;
    const len = text.length;
    const outLen = Math.floor((len * 3) / 4);
    const out = new Uint8Array(outLen);
    let p = 0;
    for (let i = 0; i < len; i += 4) {
      const c0 = B64_CHARS.indexOf(text[i]);
      const c1 = i + 1 < len ? B64_CHARS.indexOf(text[i + 1]) : -1;
      const c2 = i + 2 < len ? B64_CHARS.indexOf(text[i + 2]) : -1;
      const c3 = i + 3 < len ? B64_CHARS.indexOf(text[i + 3]) : -1;
      if (c0 < 0 || c1 < 0) return null;
      const triple = (c0 << 18) | (c1 << 12) | ((c2 < 0 ? 0 : c2) << 6) | (c3 < 0 ? 0 : c3);
      out[p++] = (triple >> 16) & 0xff;
      if (c2 >= 0 && p < outLen) out[p++] = (triple >> 8) & 0xff;
      if (c3 >= 0 && p < outLen) out[p++] = triple & 0xff;
    }
    return out;
  } catch {
    return null;
  }
}

/**
 * Compact binary RLE encoder (`UGT1-...`) for deterministic 60Hz replay streams.
 * - Digital RLE: `tag = runLen - 1` (`0..127` => 1..128 ticks), `mask` byte
 * - Pointer tick: `tag = 0x80 | ((mask >> 4) & 0x0F)`, `qx = round(x / 2.2)`, `qy = round(y / 3.0)`
 */
export function encodeReplay(header: ReplayHeader, ticks: readonly ReplayTickInput[]): string {
  const stream: number[] = [];
  let i = 0;

  while (i < ticks.length && stream.length < MAX_STREAM_BYTES - 3) {
    const cur = ticks[i];
    if (cur.pointer) {
      const actionBits = (cur.mask >> 4) & 0x0f;
      stream.push(0x80 | actionBits);
      stream.push(clamp(Math.round(cur.pointer.x / 2.2), 0, 255));
      stream.push(clamp(Math.round(cur.pointer.y / 3.0), 0, 255));
      i += 1;
      continue;
    }

    const mask = cur.mask & 0xff;
    let run = 1;
    while (
      i + run < ticks.length &&
      run < 128 &&
      !ticks[i + run].pointer &&
      (ticks[i + run].mask & 0xff) === mask
    ) {
      run += 1;
    }
    stream.push(run - 1);
    stream.push(mask);
    i += run;
  }

  const encoder = new TextEncoder();
  const safeHeader: ReplayHeader = {
    v: 1,
    mode: VALID_MODES.has(header.mode) ? header.mode : 'campaign',
    seed: (header.seed >>> 0) || 19940819,
    chassis: sanitizeChassisId(header.chassis),
    dip: sanitizeDipSettings(header.dip),
    ...(header.dailyDate ? { dailyDate: String(header.dailyDate).slice(0, 10) } : {}),
    score: Math.max(0, Math.floor(header.score)),
    rank: VALID_RANKS.has(header.rank) ? header.rank : 'C',
    initials:
      header.initials
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 3) || 'UMI',
    totalTicks: Math.max(0, Math.floor(ticks.length)),
  };

  const headerBytes = encoder.encode(JSON.stringify(safeHeader));
  const payload = new Uint8Array(2 + headerBytes.length + stream.length);
  payload[0] = (headerBytes.length >> 8) & 0xff;
  payload[1] = headerBytes.length & 0xff;
  payload.set(headerBytes, 2);
  payload.set(stream, 2 + headerBytes.length);

  return PREFIX + bytesToBase64Url(payload);
}

/**
 * Safely decodes and validates a `UGT1-...` replay share code. Never throws.
 */
export function decodeReplay(code: string): DecodedReplay | null {
  try {
    if (typeof code !== 'string') return null;
    const trimmed = code.trim();
    if (!trimmed.startsWith(PREFIX)) return null;

    const payload = base64UrlToBytes(trimmed.slice(PREFIX.length));
    if (!payload || payload.length < 4) return null;

    const headerLen = (payload[0] << 8) | payload[1];
    if (headerLen <= 2 || 2 + headerLen > payload.length) return null;

    const decoder = new TextDecoder();
    const rawHeader = JSON.parse(decoder.decode(payload.slice(2, 2 + headerLen))) as Partial<ReplayHeader>;
    if (!rawHeader || rawHeader.v !== 1) return null;
    if (typeof rawHeader.mode !== 'string' || !VALID_MODES.has(rawHeader.mode)) return null;
    if (typeof rawHeader.seed !== 'number' || !Number.isFinite(rawHeader.seed)) return null;

    const header: ReplayHeader = {
      v: 1,
      mode: rawHeader.mode as ReplayGameMode,
      seed: (rawHeader.seed >>> 0) || 19940819,
      chassis: sanitizeChassisId(rawHeader.chassis),
      dip: sanitizeDipSettings(rawHeader.dip),
      ...(typeof rawHeader.dailyDate === 'string' && rawHeader.dailyDate.length >= 8
        ? { dailyDate: rawHeader.dailyDate.slice(0, 10) }
        : {}),
      score: Math.max(0, Math.floor(Number(rawHeader.score) || 0)),
      rank: VALID_RANKS.has(String(rawHeader.rank)) ? (rawHeader.rank as RankGrade) : 'C',
      initials:
        typeof rawHeader.initials === 'string'
          ? rawHeader.initials
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '')
              .slice(0, 3) || 'UMI'
          : 'UMI',
      totalTicks: Math.max(0, Math.floor(Number(rawHeader.totalTicks) || 0)),
    };

    const ticks: ReplayTickInput[] = [];
    let p = 2 + headerLen;
    while (p < payload.length && ticks.length < 24000) {
      const tag = payload[p++];
      if ((tag & 0x80) !== 0) {
        if (p + 1 >= payload.length) return null;
        const qx = payload[p++];
        const qy = payload[p++];
        ticks.push({
          mask: (tag & 0x0f) << 4,
          pointer: { x: qx * 2.2, y: qy * 3.0 },
        });
      } else {
        if (p >= payload.length) return null;
        const run = (tag & 0x7f) + 1;
        const mask = payload[p++];
        for (let r = 0; r < run && ticks.length < 24000; r++) {
          ticks.push({ mask });
        }
      }
    }

    if (ticks.length === 0) return null;
    return { header, ticks };
  } catch {
    return null;
  }
}

const BEST_REPLAY_KEY = 'umiusi_gt_best_replay_v1';
const memoryFallback = new Map<string, string>();

export function loadBestReplayCode(): string | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      const val = globalThis.localStorage.getItem(BEST_REPLAY_KEY);
      if (val) return val;
    }
  } catch {
    // Fallback below
  }
  return memoryFallback.get(BEST_REPLAY_KEY) ?? null;
}

export function saveBestReplayCode(code: string): void {
  const trimmed = code.trim();
  memoryFallback.set(BEST_REPLAY_KEY, trimmed);
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      globalThis.localStorage.setItem(BEST_REPLAY_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}
