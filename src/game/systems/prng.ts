/**
 * Deterministic Mulberry32 PRNG and date/string seed helpers for UMIUSI GT v1.5.
 * Zero DOM dependencies so simulation and Daily GT stay 100% reproducible.
 */

export interface SeededRng {
  next(): number;
  range(lo: number, hi: number): number;
  int(lo: number, hi: number): number;
  pick<T>(items: readonly T[]): T;
  getState(): number;
}

export function createRng(seed: number): SeededRng {
  let state = (seed >>> 0) || 19940819;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    range(lo: number, hi: number): number {
      return lo + (hi - lo) * next();
    },
    int(lo: number, hi: number): number {
      const a = Math.ceil(lo);
      const b = Math.floor(hi);
      if (b <= a) return a;
      return a + Math.floor(next() * (b - a + 1));
    },
    pick<T>(items: readonly T[]): T {
      const idx = Math.floor(next() * items.length);
      return items[Math.max(0, Math.min(items.length - 1, idx))];
    },
    getState(): number {
      return state >>> 0;
    },
  };
}

/**
 * FNV-1a 32-bit hash returning an unsigned non-zero seed integer.
 */
export function hashStringToSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) || 19940819;
}

export function getUtcDateKey(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dateToSeed(dateStr: string): number {
  return hashStringToSeed(`umiusi-gt-daily:${dateStr.trim()}`);
}
