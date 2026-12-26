import { type ChassisId, sanitizeChassisId } from './chassis.ts';
import { type DipSettings, type Difficulty, type VisualFilter, sanitizeDipSettings } from './dip.ts';
import { ALL_CREW_V2, sanitizeCrewLoadout } from './crew.ts';
import { LOOP2_POLICY_LIST, type Loop2Policy, sanitizeLoop2Policy } from './returnLoop.ts';
import type { CrewId, RankGrade } from '../../i18n/types.ts';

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
  v: 1 | 3;
  mode: ReplayGameMode;
  seed: number;
  chassis: ChassisId;
  dip: DipSettings;
  dailyDate?: string;
  score: number;
  rank: RankGrade;
  initials: string;
  totalTicks: number;
  playerCount?: 1 | 2;
  p2Chassis?: ChassisId;
  crewLoadout?: [CrewId, CrewId, CrewId, CrewId];
  loop2Policy?: Loop2Policy;
  bossRushEx?: boolean;
}

export interface ReplayTickInput {
  mask: number;
  pointer?: { x: number; y: number };
  p2Mask?: number;
}

export interface DecodedReplay {
  header: ReplayHeader;
  ticks: ReplayTickInput[];
}

const PREFIX_V1 = 'UGT1-';
const PREFIX_V2 = 'UGT2-';
export const PREFIX_V3 = 'UGT3-';
const MAX_STREAM_BYTES = 12000;
export const MAX_STREAM_BYTES_V3 = 18000;
const MAX_TICKS = 24000;

const MODES: readonly ReplayGameMode[] = ['campaign', 'endless', 'boss_rush', 'caravan', 'daily'];
const CHASSIS: readonly ChassisId[] = ['classic', 'zero', 'lemon'];
const RANKS: readonly RankGrade[] = ['D', 'C', 'B', 'A', 'S', 'SSS'];
const DIFFS: readonly Difficulty[] = ['novice', 'arcade', 'maniac'];
const START_ICES: readonly (2 | 3 | 4)[] = [2, 3, 4];
const FILTERS: readonly VisualFilter[] = ['clean', 'crt', 'gameboy', 'halftone'];

const VALID_MODES = new Set<string>(MODES);
const VALID_RANKS = new Set<string>(RANKS);

const DAILY_EPOCH_MS = Date.UTC(2020, 0, 1);
const MS_PER_DAY = 86400000;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function sanitizeInitials(raw: unknown): string {
  if (typeof raw !== 'string') return 'UMI';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'UMI';
}

function sanitizeDailyDate(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || raw.length < 8) return undefined;
  const s = raw.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined;
}

function packInitials(initials: string): number {
  const codeOf = (ch: string | undefined): number => {
    if (!ch) return 0;
    const c = ch.charCodeAt(0);
    if (c >= 65 && c <= 90) return c - 64; // A..Z -> 1..26
    if (c >= 48 && c <= 57) return c - 21; // 0..9 -> 27..36
    return 0;
  };
  return codeOf(initials[0]) * 1369 + codeOf(initials[1]) * 37 + codeOf(initials[2]);
}

function unpackInitials(packed: number): string | null {
  if (packed < 0 || packed > 50652) return null;
  const charOf = (idx: number): string => {
    if (idx === 0) return '';
    if (idx <= 26) return String.fromCharCode(64 + idx);
    return String.fromCharCode(21 + idx);
  };
  const c2 = packed % 37;
  const rem = (packed - c2) / 37;
  const c1 = rem % 37;
  const c0 = (rem - c1) / 37;
  return charOf(c0) + charOf(c1) + charOf(c2) || 'UMI';
}

function packDailyDate(dateStr: string | undefined): number | null {
  if (!dateStr) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return null;
  const days = Math.floor(
    (Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - DAILY_EPOCH_MS) / MS_PER_DAY,
  );
  if (days < 0 || days > 65535) return null;
  return days;
}

function unpackDailyDate(days: number): string {
  return new Date(DAILY_EPOCH_MS + days * MS_PER_DAY).toISOString().slice(0, 10);
}

function writeVarint(out: number[], value: number): void {
  let v = Math.max(0, Math.floor(value));
  while (v >= 0x80) {
    out.push((v % 128) | 0x80);
    v = Math.floor(v / 128);
  }
  out.push(v);
}

function readVarint(bytes: Uint8Array, offset: number): { value: number; next: number } | null {
  let value = 0;
  let mul = 1;
  for (let i = 0; i < 5; i++) {
    const pos = offset + i;
    if (pos >= bytes.length) return null;
    const b = bytes[pos];
    value += (b & 0x7f) * mul;
    if (value > 0xffffffff) return null;
    if ((b & 0x80) === 0) return { value, next: pos + 1 };
    mul *= 128;
  }
  return null;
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
    if (!text || !/^[A-Za-z0-9\-_]+$/.test(text) || text.length % 4 === 1) return null;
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

// ---------- 28-bit Pure-Integer Adaptive Arithmetic Codec (zero dependencies) ----------

const AC_TOP = 0x10000000;
const AC_HALF = 0x08000000;
const AC_QTR = 0x04000000;

class ArithEncoder {
  private low = 0;
  private high = AC_TOP - 1;
  private pending = 0;
  private cur = 0;
  private bits = 0;
  public readonly bytes: number[] = [];

  private putBit(b: number): void {
    this.cur = (this.cur << 1) | b;
    if (++this.bits === 8) {
      this.bytes.push(this.cur);
      this.cur = 0;
      this.bits = 0;
    }
  }

  private emit(b: number): void {
    this.putBit(b);
    while (this.pending > 0) {
      this.putBit(b ^ 1);
      this.pending--;
    }
  }

  public encodeSymbol(cumLo: number, cumHi: number, total: number): void {
    const range = this.high - this.low + 1;
    this.high = this.low + Math.floor((range * cumHi) / total) - 1;
    this.low = this.low + Math.floor((range * cumLo) / total);
    for (;;) {
      if (this.high < AC_HALF) {
        this.emit(0);
      } else if (this.low >= AC_HALF) {
        this.emit(1);
        this.low -= AC_HALF;
        this.high -= AC_HALF;
      } else if (this.low >= AC_QTR && this.high < AC_HALF + AC_QTR) {
        this.pending++;
        this.low -= AC_QTR;
        this.high -= AC_QTR;
      } else {
        break;
      }
      this.low = this.low << 1;
      this.high = (this.high << 1) | 1;
    }
  }

  public encodeBits(val: number, n: number): void {
    for (let i = n - 1; i >= 0; i--) {
      const b = (val >>> i) & 1;
      this.encodeSymbol(b, b + 1, 2);
    }
  }

  public finish(): Uint8Array {
    this.pending++;
    if (this.low < AC_QTR) this.emit(0);
    else this.emit(1);
    if (this.bits > 0) this.bytes.push(this.cur << (8 - this.bits));
    return Uint8Array.from(this.bytes);
  }
}

class ArithDecoder {
  private readonly bytes: Uint8Array;
  private bytePos = 0;
  private bitPos = 0;
  private low = 0;
  private high = AC_TOP - 1;
  private value = 0;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    for (let i = 0; i < 28; i++) {
      this.value = (this.value << 1) | this.getBit();
    }
  }

  private getBit(): number {
    if (this.bytePos >= this.bytes.length) return 0;
    const b = (this.bytes[this.bytePos] >>> (7 - this.bitPos)) & 1;
    if (++this.bitPos === 8) {
      this.bitPos = 0;
      this.bytePos++;
    }
    return b;
  }

  public decodeSymbol(weights: readonly number[], total: number): number {
    const range = this.high - this.low + 1;
    const target = Math.floor(((this.value - this.low + 1) * total - 1) / range);
    let lo = 0;
    let sym = 0;
    while (sym < weights.length - 1 && lo + weights[sym] <= target) {
      lo += weights[sym];
      sym++;
    }
    const hi = lo + weights[sym];
    this.high = this.low + Math.floor((range * hi) / total) - 1;
    this.low = this.low + Math.floor((range * lo) / total);
    for (;;) {
      if (this.high < AC_HALF) {
        // Shift below midpoint
      } else if (this.low >= AC_HALF) {
        this.low -= AC_HALF;
        this.high -= AC_HALF;
        this.value -= AC_HALF;
      } else if (this.low >= AC_QTR && this.high < AC_HALF + AC_QTR) {
        this.low -= AC_QTR;
        this.high -= AC_QTR;
        this.value -= AC_QTR;
      } else {
        break;
      }
      this.low = this.low << 1;
      this.high = (this.high << 1) | 1;
      this.value = (this.value << 1) | this.getBit();
    }
    return sym;
  }

  public decodeBits(n: number): number {
    let v = 0;
    for (let i = 0; i < n; i++) {
      v = (v << 1) | this.decodeSymbol([1, 1], 2);
    }
    return v;
  }
}

class AdaptiveModel {
  private readonly w: number[];
  private total: number;

  constructor(weights: readonly number[]) {
    this.w = weights.slice();
    this.total = this.w.reduce((sum, v) => sum + v, 0);
  }

  private bump(sym: number, step: number): void {
    this.w[sym] += step;
    this.total += step;
    if (this.total > 4096) {
      this.total = 0;
      for (let i = 0; i < this.w.length; i++) {
        if (this.w[i] > 0) this.w[i] = Math.max(1, this.w[i] >> 1);
        this.total += this.w[i];
      }
    }
  }

  public encode(enc: ArithEncoder, sym: number, step = 4): void {
    let lo = 0;
    for (let i = 0; i < sym; i++) lo += this.w[i];
    enc.encodeSymbol(lo, lo + this.w[sym], this.total);
    this.bump(sym, step);
  }

  public decode(dec: ArithDecoder, step = 4): number {
    const sym = dec.decodeSymbol(this.w, this.total);
    this.bump(sym, step);
    return sym;
  }
}

const DIR_MASKS: readonly number[] = [0, 1, 2, 4, 5, 6, 8, 9, 10];
const DIR_IDX = new Map<number, number>(DIR_MASKS.map((m, i) => [m, i]));
const DIR_CLASS: readonly number[] = [0, 1, 1, 1, 2, 2, 1, 2, 2]; // 0=idle, 1=cardinal, 2=diagonal
// Single-key-edge neighbor priors for 0:IDLE, 1:U, 2:D, 3:L, 4:UL, 5:DL, 6:R, 7:UR, 8:DR
const DIR_EDGES: readonly (readonly number[])[] = [
  [3, 6, 1, 2],
  [4, 7, 0],
  [8, 5, 0],
  [0, 5, 4],
  [3, 1],
  [2, 3],
  [0, 7, 8],
  [1, 6],
  [6, 2],
];

// 21 log buckets covering run offsets 0..33023 (max single run up to 33,024 ticks)
const RUN_BUCKETS: readonly (readonly [number, number])[] = [
  [0, 0],
  [1, 0],
  [2, 0],
  [3, 0],
  [4, 0],
  [5, 0],
  [6, 0],
  [7, 0],
  [8, 1],
  [10, 1],
  [12, 2],
  [16, 2],
  [20, 2],
  [24, 3],
  [32, 3],
  [40, 3],
  [48, 4],
  [64, 5],
  [96, 5],
  [128, 7],
  [256, 15],
];

function findRunBucket(offset: number): [number, number, number] {
  for (let i = RUN_BUCKETS.length - 1; i >= 0; i--) {
    const base = RUN_BUCKETS[i][0];
    if (offset >= base) return [i, offset - base, RUN_BUCKETS[i][1]];
  }
  return [0, 0, 0];
}

function makeCodecModels() {
  // 10 contexts: 0..8 = prevDir (impossible self-transition weighted 0), 9 = start / after pointer
  const dirModels = Array.from({ length: 10 }, (_, prev) => {
    const w = Array<number>(11).fill(1);
    if (prev < 9) {
      w[prev] = 0;
      for (const nxt of DIR_EDGES[prev]) w[nxt] = 8;
    } else {
      for (let k = 0; k < 9; k++) w[k] = 4;
    }
    return new AdaptiveModel(w);
  });
  const runModels = [0, 1, 2].map(
    () => new AdaptiveModel(Array<number>(RUN_BUCKETS.length).fill(1)),
  );
  // Pointer ops: 0=const-vel run, 1..8=small ddx/ddy, 9=med ddx/ddy, 10=anchor, 11=exit pointer
  const ptrOpModel = new AdaptiveModel([12, 6, 6, 6, 6, 6, 6, 6, 6, 2, 1, 1]);
  const ptrZeroModel = new AdaptiveModel(Array<number>(12).fill(1));
  return { dirModels, runModels, ptrOpModel, ptrZeroModel };
}

type CodecModels = ReturnType<typeof makeCodecModels>;

function quantizePtr(t: ReplayTickInput): { qx: number; qy: number } | null {
  if (!t.pointer) return null;
  return {
    qx: clamp(Math.round(t.pointer.x / 2.2), 0, 255),
    qy: clamp(Math.round(t.pointer.y / 3.0), 0, 255),
  };
}

function encodeDigitalRun(
  enc: ArithEncoder,
  models: CodecModels,
  mask: number,
  run: number,
  prevDir: number,
): number {
  const act = (mask >> 4) & 0x0f;
  const d = DIR_IDX.get(mask & 15);
  if (act === 0 && d !== undefined && d !== prevDir) {
    models.dirModels[prevDir].encode(enc, d, 4);
    const [b, rem, eb] = findRunBucket(run - 1);
    models.runModels[DIR_CLASS[d]].encode(enc, b, 4);
    if (eb > 0) enc.encodeBits(rem, eb);
    return d;
  }
  models.dirModels[prevDir].encode(enc, 9, 4);
  enc.encodeBits(mask, 8);
  const [b, rem, eb] = findRunBucket(run - 1);
  models.runModels[1].encode(enc, b, 4);
  if (eb > 0) enc.encodeBits(rem, eb);
  return d !== undefined ? d : 9;
}

function encodeChannel1(
  enc: ArithEncoder,
  models: CodecModels,
  ticks: readonly ReplayTickInput[],
  limit: number,
  maxBytes: number,
): number {
  let i = 0;
  let prevDir = 9;
  let inPtr = false;
  let px = 0;
  let py = 0;
  let vx = 0;
  let vy = 0;

  while (i < limit && enc.bytes.length < maxBytes) {
    const cur = ticks[i];
    const ptr = quantizePtr(cur);
    if (ptr) {
      const act = (cur.mask >> 4) & 0x0f;
      if (!inPtr) {
        models.dirModels[prevDir].encode(enc, 10, 4);
        enc.encodeBits(act, 4);
        enc.encodeBits(ptr.qx, 8);
        enc.encodeBits(ptr.qy, 8);
        px = ptr.qx;
        py = ptr.qy;
        vx = 0;
        vy = 0;
        inPtr = true;
        i++;
        continue;
      }

      let zeroRun = 0;
      let tx = px;
      let ty = py;
      while (i + zeroRun < limit) {
        const nxt = ticks[i + zeroRun];
        const np = quantizePtr(nxt);
        if (!np || (nxt.mask & 0xf0) !== 0) break;
        if (np.qx === tx + vx && np.qy === ty + vy) {
          tx += vx;
          ty += vy;
          zeroRun++;
        } else {
          break;
        }
      }
      if (zeroRun > 0) {
        models.ptrOpModel.encode(enc, 0, 4);
        const [b, rem, eb] = findRunBucket(zeroRun - 1);
        if (b >= 11) {
          models.ptrZeroModel.encode(enc, 11, 4);
          enc.encodeBits(zeroRun - 1, 15);
        } else {
          models.ptrZeroModel.encode(enc, b, 4);
          if (eb > 0) enc.encodeBits(rem, eb);
        }
        px = tx;
        py = ty;
        i += zeroRun;
        continue;
      }

      const dx = ptr.qx - px;
      const dy = ptr.qy - py;
      const ddx = dx - vx;
      const ddy = dy - vy;
      if (act === 0 && Math.abs(ddx) <= 1 && Math.abs(ddy) <= 1) {
        const idx9 = (ddx + 1) * 3 + (ddy + 1);
        models.ptrOpModel.encode(enc, 1 + (idx9 > 4 ? idx9 - 1 : idx9), 4);
        vx = dx;
        vy = dy;
        px = ptr.qx;
        py = ptr.qy;
      } else if (act === 0 && Math.abs(ddx) <= 7 && Math.abs(ddy) <= 7) {
        models.ptrOpModel.encode(enc, 9, 4);
        enc.encodeBits((ddx + 7) & 15, 4);
        enc.encodeBits((ddy + 7) & 15, 4);
        vx = dx;
        vy = dy;
        px = ptr.qx;
        py = ptr.qy;
      } else {
        models.ptrOpModel.encode(enc, 10, 4);
        enc.encodeBits(act, 4);
        enc.encodeBits(ptr.qx, 8);
        enc.encodeBits(ptr.qy, 8);
        vx = 0;
        vy = 0;
        px = ptr.qx;
        py = ptr.qy;
      }
      i++;
      continue;
    }

    if (inPtr) {
      models.ptrOpModel.encode(enc, 11, 4);
      inPtr = false;
      prevDir = 9;
    }

    const mask = cur.mask & 0xff;
    let run = 1;
    while (i + run < limit && !ticks[i + run].pointer && (ticks[i + run].mask & 0xff) === mask) {
      run++;
    }
    prevDir = encodeDigitalRun(enc, models, mask, run, prevDir);
    i += run;
  }

  return i;
}

function encodeChannel2(
  enc: ArithEncoder,
  models: CodecModels,
  ticks: readonly ReplayTickInput[],
  limit: number,
  maxBytes: number,
): number {
  let i = 0;
  let prevDir = 9;
  while (i < limit && enc.bytes.length < maxBytes) {
    const mask = (ticks[i].p2Mask ?? 0) & 0xff;
    let run = 1;
    while (i + run < limit && ((ticks[i + run].p2Mask ?? 0) & 0xff) === mask) {
      run++;
    }
    prevDir = encodeDigitalRun(enc, models, mask, run, prevDir);
    i += run;
  }
  return i;
}

function decodeDigitalRun(
  dec: ArithDecoder,
  models: CodecModels,
  sym: number,
): { mask: number; run: number; nextDir: number } {
  let mask: number;
  let runCls: number;
  let nextDir: number;
  if (sym === 9) {
    mask = dec.decodeBits(8);
    runCls = 1;
    const d = DIR_IDX.get(mask & 15);
    nextDir = d !== undefined ? d : 9;
  } else {
    mask = DIR_MASKS[sym];
    runCls = DIR_CLASS[sym];
    nextDir = sym;
  }
  const b = models.runModels[runCls].decode(dec, 4);
  const [base, eb] = RUN_BUCKETS[b];
  const run = base + (eb > 0 ? dec.decodeBits(eb) : 0) + 1;
  return { mask, run, nextDir };
}

function decodeChannel1(
  dec: ArithDecoder,
  models: CodecModels,
  totalTicks: number,
): ReplayTickInput[] | null {
  const ticks: ReplayTickInput[] = [];
  let prevDir = 9;
  let inPtr = false;
  let px = 0;
  let py = 0;
  let vx = 0;
  let vy = 0;
  let ops = 0;
  const maxOps = totalTicks * 4 + 64;

  while (ticks.length < totalTicks) {
    if (++ops > maxOps) return null;
    if (inPtr) {
      const op = models.ptrOpModel.decode(dec, 4);
      if (op === 11) {
        inPtr = false;
        prevDir = 9;
        continue;
      }
      if (op === 0) {
        const b = models.ptrZeroModel.decode(dec, 4);
        let run: number;
        if (b >= 11) {
          run = dec.decodeBits(15) + 1;
        } else {
          const [base, eb] = RUN_BUCKETS[b];
          run = base + (eb > 0 ? dec.decodeBits(eb) : 0) + 1;
        }
        for (let r = 0; r < run && ticks.length < totalTicks; r++) {
          px += vx;
          py += vy;
          if (px < 0 || px > 255 || py < 0 || py > 255) return null;
          ticks.push({ mask: 0, pointer: { x: px * 2.2, y: py * 3.0 } });
        }
      } else if (op >= 1 && op <= 8) {
        const idx8 = op - 1;
        const idx9 = idx8 >= 4 ? idx8 + 1 : idx8;
        const ddx = Math.floor(idx9 / 3) - 1;
        const ddy = (idx9 % 3) - 1;
        vx += ddx;
        vy += ddy;
        px += vx;
        py += vy;
        if (px < 0 || px > 255 || py < 0 || py > 255) return null;
        ticks.push({ mask: 0, pointer: { x: px * 2.2, y: py * 3.0 } });
      } else if (op === 9) {
        const ddx = dec.decodeBits(4) - 7;
        const ddy = dec.decodeBits(4) - 7;
        vx += ddx;
        vy += ddy;
        px += vx;
        py += vy;
        if (px < 0 || px > 255 || py < 0 || py > 255) return null;
        ticks.push({ mask: 0, pointer: { x: px * 2.2, y: py * 3.0 } });
      } else {
        const act = dec.decodeBits(4);
        px = dec.decodeBits(8);
        py = dec.decodeBits(8);
        vx = 0;
        vy = 0;
        ticks.push({ mask: act << 4, pointer: { x: px * 2.2, y: py * 3.0 } });
      }
      continue;
    }

    const sym = models.dirModels[prevDir].decode(dec, 4);
    if (sym === 10) {
      const act = dec.decodeBits(4);
      px = dec.decodeBits(8);
      py = dec.decodeBits(8);
      vx = 0;
      vy = 0;
      inPtr = true;
      ticks.push({ mask: act << 4, pointer: { x: px * 2.2, y: py * 3.0 } });
      continue;
    }

    const { mask, run, nextDir } = decodeDigitalRun(dec, models, sym);
    prevDir = nextDir;
    for (let r = 0; r < run && ticks.length < totalTicks; r++) {
      ticks.push({ mask });
    }
  }

  return ticks.length === 0 ? null : ticks;
}

function decodeChannel2(
  dec: ArithDecoder,
  models: CodecModels,
  ticks: ReplayTickInput[],
  totalTicks: number,
): boolean {
  let k = 0;
  let prevDir = 9;
  let ops = 0;
  const maxOps = totalTicks * 4 + 64;

  while (k < totalTicks) {
    if (++ops > maxOps) return false;
    const sym = models.dirModels[prevDir].decode(dec, 4);
    if (sym === 10) return false;
    const { mask, run, nextDir } = decodeDigitalRun(dec, models, sym);
    prevDir = nextDir;
    for (let r = 0; r < run && k < totalTicks; r++) {
      ticks[k].p2Mask = mask;
      k++;
    }
  }

  return true;
}

/**
 * Lossless `UGT3-` v2.0 dual-channel encoder: compact packed binary header
 * (1P/2P, P2 chassis, 4-slot crew loadout, Loop 2 policy, Boss Rush EX)
 * plus arithmetic-coded P1 and optional P2 input streams.
 */
export function encodeReplayV3(header: ReplayHeader, ticks: readonly ReplayTickInput[]): string {
  const safeDip = sanitizeDipSettings(header.dip);
  const safeMode: ReplayGameMode = VALID_MODES.has(header.mode) ? header.mode : 'campaign';
  const safeP1Chassis = sanitizeChassisId(header.chassis);
  const safeP2Chassis = sanitizeChassisId(header.p2Chassis);
  const safeRank: RankGrade = VALID_RANKS.has(header.rank) ? header.rank : 'C';
  const safeInitials = sanitizeInitials(header.initials);
  const dailyDays = packDailyDate(sanitizeDailyDate(header.dailyDate));
  const safeSeed = (header.seed >>> 0) || 19940819;
  const safeScore = Math.max(0, Math.floor(header.score));
  const safeCrew = sanitizeCrewLoadout(header.crewLoadout);
  const safeLoop2Policy = sanitizeLoop2Policy(header.loop2Policy);
  const isTwoPlayer =
    header.playerCount === 2 ||
    (header.playerCount === undefined && ticks.some((t) => t.p2Mask !== undefined));
  const bossRushEx = header.bossRushEx === true;

  const limit = Math.min(ticks.length, MAX_TICKS);
  const maxBytes = MAX_STREAM_BYTES_V3 - 8;

  let enc = new ArithEncoder();
  let encodedTickCount = encodeChannel1(enc, makeCodecModels(), ticks, limit, maxBytes);

  if (isTwoPlayer && encodedTickCount > 0) {
    const p2Done = encodeChannel2(enc, makeCodecModels(), ticks, encodedTickCount, maxBytes);
    if (p2Done < encodedTickCount) {
      let lo = 1;
      let hi = encodedTickCount - 1;
      let bestCount = 0;
      let bestEnc = enc;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const candidate = new ArithEncoder();
        const c1 = encodeChannel1(candidate, makeCodecModels(), ticks, mid, maxBytes);
        const c2 =
          c1 === mid
            ? encodeChannel2(candidate, makeCodecModels(), ticks, mid, maxBytes)
            : 0;
        if (c1 === mid && c2 === mid) {
          bestCount = mid;
          bestEnc = candidate;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      if (bestCount === 0) {
        enc = new ArithEncoder();
        encodedTickCount = 0;
      } else {
        enc = bestEnc;
        encodedTickCount = bestCount;
      }
    }
  }

  const streamBytes = enc.finish();
  const modeIdx = MODES.indexOf(safeMode);
  const p1ChassisIdx = CHASSIS.indexOf(safeP1Chassis);
  const p2ChassisIdx = CHASSIS.indexOf(safeP2Chassis);
  const rankIdx = RANKS.indexOf(safeRank);
  const diffIdx = DIFFS.indexOf(safeDip.difficulty);
  const startIceIdx = START_ICES.indexOf(safeDip.startIce);
  const filterIdx = FILTERS.indexOf(safeDip.visualFilter);
  const loop2PolicyIdx = LOOP2_POLICY_LIST.indexOf(safeLoop2Policy);
  const c0 = ALL_CREW_V2.indexOf(safeCrew[0]);
  const c1 = ALL_CREW_V2.indexOf(safeCrew[1]);
  const c2 = ALL_CREW_V2.indexOf(safeCrew[2]);
  const c3 = ALL_CREW_V2.indexOf(safeCrew[3]);
  const packedCrew = ((c0 * 6 + c1) * 6 + c2) * 6 + c3;
  const initPacked = packInitials(safeInitials);

  const hdr: number[] = [];
  hdr.push(((modeIdx * 3 + p1ChassisIdx) * 6 + rankIdx) | (dailyDays !== null ? 0x80 : 0));
  hdr.push(
    ((diffIdx * 3 + startIceIdx) * 4 + filterIdx) |
      (safeDip.autoDash ? 0x40 : 0) |
      (safeDip.dynamicRank ? 0x80 : 0),
  );
  hdr.push(
    (p2ChassisIdx & 0x03) |
      ((loop2PolicyIdx & 0x03) << 2) |
      (isTwoPlayer ? 0x10 : 0) |
      (bossRushEx ? 0x20 : 0) |
      (safeDip.alwaysHitbox ? 0x40 : 0),
  );
  hdr.push((packedCrew >> 8) & 0xff, packedCrew & 0xff);
  hdr.push((safeSeed >>> 24) & 0xff, (safeSeed >>> 16) & 0xff, (safeSeed >>> 8) & 0xff, safeSeed & 0xff);
  hdr.push((initPacked >> 8) & 0xff, initPacked & 0xff);
  writeVarint(hdr, safeScore);
  writeVarint(hdr, encodedTickCount);
  if (dailyDays !== null) {
    hdr.push((dailyDays >> 8) & 0xff, dailyDays & 0xff);
  }

  const payload = new Uint8Array(hdr.length + streamBytes.length);
  payload.set(hdr, 0);
  payload.set(streamBytes, hdr.length);
  return PREFIX_V3 + bytesToBase64Url(payload);
}

/**
 * Lossless `UGT2-` encoder (delegating to `UGT3-` when v2.0 fields are present):
 * packed 12–15 byte binary header + 28-bit adaptive arithmetic coder with
 * Order-1 Markov keyboard priors and 2nd-order pointer deltas.
 */
export function encodeReplay(header: ReplayHeader, ticks: readonly ReplayTickInput[]): string {
  const isV3 =
    header.v === 3 ||
    header.playerCount === 2 ||
    header.p2Chassis !== undefined ||
    header.crewLoadout !== undefined ||
    header.loop2Policy !== undefined ||
    header.bossRushEx === true ||
    ticks.some((t) => t.p2Mask !== undefined);
  if (isV3) {
    return encodeReplayV3(header, ticks);
  }

  const safeDip = sanitizeDipSettings(header.dip);
  const safeMode: ReplayGameMode = VALID_MODES.has(header.mode) ? header.mode : 'campaign';
  const safeChassis = sanitizeChassisId(header.chassis);
  const safeRank: RankGrade = VALID_RANKS.has(header.rank) ? header.rank : 'C';
  const safeInitials = sanitizeInitials(header.initials);
  const dailyDays = packDailyDate(sanitizeDailyDate(header.dailyDate));
  const safeSeed = (header.seed >>> 0) || 19940819;
  const safeScore = Math.max(0, Math.floor(header.score));

  const limit = Math.min(ticks.length, MAX_TICKS);
  const enc = new ArithEncoder();
  const models = makeCodecModels();

  // Store `alwaysHitbox` as the very first bit of the arithmetic stream
  enc.encodeBits(safeDip.alwaysHitbox ? 1 : 0, 1);

  const encodedTickCount = encodeChannel1(enc, models, ticks, limit, MAX_STREAM_BYTES - 8);

  const streamBytes = enc.finish();
  const modeIdx = MODES.indexOf(safeMode);
  const chassisIdx = CHASSIS.indexOf(safeChassis);
  const rankIdx = RANKS.indexOf(safeRank);
  const diffIdx = DIFFS.indexOf(safeDip.difficulty);
  const startIceIdx = START_ICES.indexOf(safeDip.startIce);
  const filterIdx = FILTERS.indexOf(safeDip.visualFilter);
  const initPacked = packInitials(safeInitials);

  const hdr: number[] = [];
  hdr.push(((modeIdx * 3 + chassisIdx) * 6 + rankIdx) | (dailyDays !== null ? 0x80 : 0));
  hdr.push(
    ((diffIdx * 3 + startIceIdx) * 4 + filterIdx) |
      (safeDip.autoDash ? 0x40 : 0) |
      (safeDip.dynamicRank ? 0x80 : 0),
  );
  hdr.push((safeSeed >>> 24) & 0xff, (safeSeed >>> 16) & 0xff, (safeSeed >>> 8) & 0xff, safeSeed & 0xff);
  hdr.push((initPacked >> 8) & 0xff, initPacked & 0xff);
  writeVarint(hdr, safeScore);
  writeVarint(hdr, encodedTickCount);
  if (dailyDays !== null) {
    hdr.push((dailyDays >> 8) & 0xff, dailyDays & 0xff);
  }

  const payload = new Uint8Array(hdr.length + streamBytes.length);
  payload.set(hdr, 0);
  payload.set(streamBytes, hdr.length);
  return PREFIX_V2 + bytesToBase64Url(payload);
}

function decodeReplayV3(encoded: string): DecodedReplay | null {
  const payload = base64UrlToBytes(encoded);
  if (!payload || payload.length < 14 || payload.length > MAX_STREAM_BYTES_V3 + 256) return null;

  const b0 = payload[0];
  const hasDailyDate = (b0 & 0x80) !== 0;
  const packed0 = b0 & 0x7f;
  if (packed0 >= 90) return null;
  const rankIdx = packed0 % 6;
  const rem0 = (packed0 - rankIdx) / 6;
  const p1ChassisIdx = rem0 % 3;
  const modeIdx = (rem0 - p1ChassisIdx) / 3;

  const b1 = payload[1];
  const dynamicRank = (b1 & 0x80) !== 0;
  const autoDash = (b1 & 0x40) !== 0;
  const packed1 = b1 & 0x3f;
  if (packed1 >= 36) return null;
  const filterIdx = packed1 % 4;
  const rem1 = (packed1 - filterIdx) / 4;
  const startIceIdx = rem1 % 3;
  const diffIdx = (rem1 - startIceIdx) / 3;

  const b2 = payload[2];
  const p2ChassisIdx = b2 & 0x03;
  if (p2ChassisIdx >= 3) return null;
  const loop2PolicyIdx = (b2 >> 2) & 0x03;
  if (loop2PolicyIdx >= 3) return null;
  const playerCount: 1 | 2 = (b2 & 0x10) !== 0 ? 2 : 1;
  const bossRushEx = (b2 & 0x20) !== 0;
  const alwaysHitbox = (b2 & 0x40) !== 0;

  const packedCrew = (payload[3] << 8) | payload[4];
  if (packedCrew >= 1296) return null;
  const c3 = packedCrew % 6;
  const remC3 = (packedCrew - c3) / 6;
  const c2 = remC3 % 6;
  const remC2 = (remC3 - c2) / 6;
  const c1 = remC2 % 6;
  const c0 = (remC2 - c1) / 6;
  if (new Set([c0, c1, c2, c3]).size !== 4) return null;
  const crewLoadout: [CrewId, CrewId, CrewId, CrewId] = [
    ALL_CREW_V2[c0],
    ALL_CREW_V2[c1],
    ALL_CREW_V2[c2],
    ALL_CREW_V2[c3],
  ];

  const seed =
    (((payload[5] << 24) | (payload[6] << 16) | (payload[7] << 8) | payload[8]) >>> 0) ||
    19940819;
  const initials = unpackInitials((payload[9] << 8) | payload[10]);
  if (!initials) return null;

  const scoreRes = readVarint(payload, 11);
  if (!scoreRes) return null;
  const ticksRes = readVarint(payload, scoreRes.next);
  if (!ticksRes) return null;
  const totalTicks = ticksRes.value;
  if (totalTicks < 1 || totalTicks > MAX_TICKS) return null;

  let pos = ticksRes.next;
  let dailyDate: string | undefined;
  if (hasDailyDate) {
    if (pos + 2 > payload.length) return null;
    dailyDate = unpackDailyDate((payload[pos] << 8) | payload[pos + 1]);
    pos += 2;
  }
  if (pos >= payload.length) return null;

  const dec = new ArithDecoder(payload.subarray(pos));
  const ticks = decodeChannel1(dec, makeCodecModels(), totalTicks);
  if (!ticks) return null;

  if (playerCount === 2) {
    if (!decodeChannel2(dec, makeCodecModels(), ticks, totalTicks)) return null;
  }

  const header: ReplayHeader = {
    v: 3,
    mode: MODES[modeIdx],
    seed,
    chassis: CHASSIS[p1ChassisIdx],
    dip: {
      difficulty: DIFFS[diffIdx],
      startIce: START_ICES[startIceIdx],
      autoDash,
      alwaysHitbox,
      dynamicRank,
      visualFilter: FILTERS[filterIdx],
    },
    ...(dailyDate ? { dailyDate } : {}),
    score: scoreRes.value,
    rank: RANKS[rankIdx],
    initials,
    totalTicks,
    playerCount,
    p2Chassis: CHASSIS[p2ChassisIdx],
    crewLoadout,
    loop2Policy: LOOP2_POLICY_LIST[loop2PolicyIdx],
    bossRushEx,
  };
  return { header, ticks };
}

function decodeReplayV2(encoded: string): DecodedReplay | null {
  const payload = base64UrlToBytes(encoded);
  if (!payload || payload.length < 11 || payload.length > MAX_STREAM_BYTES + 256) return null;

  const b0 = payload[0];
  const hasDailyDate = (b0 & 0x80) !== 0;
  const packed0 = b0 & 0x7f;
  if (packed0 >= 90) return null;
  const rankIdx = packed0 % 6;
  const rem0 = (packed0 - rankIdx) / 6;
  const chassisIdx = rem0 % 3;
  const modeIdx = (rem0 - chassisIdx) / 3;

  const b1 = payload[1];
  const dynamicRank = (b1 & 0x80) !== 0;
  const autoDash = (b1 & 0x40) !== 0;
  const packed1 = b1 & 0x3f;
  if (packed1 >= 36) return null;
  const filterIdx = packed1 % 4;
  const rem1 = (packed1 - filterIdx) / 4;
  const startIceIdx = rem1 % 3;
  const diffIdx = (rem1 - startIceIdx) / 3;

  const seed =
    (((payload[2] << 24) | (payload[3] << 16) | (payload[4] << 8) | payload[5]) >>> 0) ||
    19940819;
  const initials = unpackInitials((payload[6] << 8) | payload[7]);
  if (!initials) return null;

  const scoreRes = readVarint(payload, 8);
  if (!scoreRes) return null;
  const ticksRes = readVarint(payload, scoreRes.next);
  if (!ticksRes) return null;
  const totalTicks = ticksRes.value;
  if (totalTicks < 1 || totalTicks > MAX_TICKS) return null;

  let pos = ticksRes.next;
  let dailyDate: string | undefined;
  if (hasDailyDate) {
    if (pos + 2 > payload.length) return null;
    dailyDate = unpackDailyDate((payload[pos] << 8) | payload[pos + 1]);
    pos += 2;
  }
  if (pos >= payload.length) return null;

  const dec = new ArithDecoder(payload.subarray(pos));
  const alwaysHitbox = dec.decodeBits(1) === 1;
  const ticks = decodeChannel1(dec, makeCodecModels(), totalTicks);
  if (!ticks) return null;
  const header: ReplayHeader = {
    v: 1,
    mode: MODES[modeIdx],
    seed,
    chassis: CHASSIS[chassisIdx],
    dip: {
      difficulty: DIFFS[diffIdx],
      startIce: START_ICES[startIceIdx],
      autoDash,
      alwaysHitbox,
      dynamicRank,
      visualFilter: FILTERS[filterIdx],
    },
    ...(dailyDate ? { dailyDate } : {}),
    score: scoreRes.value,
    rank: RANKS[rankIdx],
    initials,
    totalTicks,
  };
  return { header, ticks };
}

function decodeReplayV1(encoded: string): DecodedReplay | null {
  const payload = base64UrlToBytes(encoded);
  if (!payload || payload.length < 4) return null;

  const headerLen = (payload[0] << 8) | payload[1];
  if (headerLen <= 2 || 2 + headerLen > payload.length) return null;

  const decoder = new TextDecoder();
  const rawHeader = JSON.parse(
    decoder.decode(payload.slice(2, 2 + headerLen)),
  ) as Partial<ReplayHeader>;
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
    initials: sanitizeInitials(rawHeader.initials),
    totalTicks: Math.max(0, Math.floor(Number(rawHeader.totalTicks) || 0)),
  };

  const ticks: ReplayTickInput[] = [];
  let p = 2 + headerLen;
  while (p < payload.length && ticks.length < MAX_TICKS) {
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
      for (let r = 0; r < run && ticks.length < MAX_TICKS; r++) {
        ticks.push({ mask });
      }
    }
  }

  if (ticks.length === 0) return null;
  return { header, ticks };
}

/**
 * Safely decodes and validates a `UGT3-...`, `UGT2-...`, or legacy `UGT1-...` replay share code.
 * Never throws.
 */
export function decodeReplay(code: string): DecodedReplay | null {
  try {
    if (typeof code !== 'string') return null;
    const trimmed = code.trim();
    if (trimmed.startsWith(PREFIX_V3)) {
      return decodeReplayV3(trimmed.slice(PREFIX_V3.length));
    }
    if (trimmed.startsWith(PREFIX_V2)) {
      return decodeReplayV2(trimmed.slice(PREFIX_V2.length));
    }
    if (trimmed.startsWith(PREFIX_V1)) {
      return decodeReplayV1(trimmed.slice(PREFIX_V1.length));
    }
    return null;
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
