export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  float(min: number, max: number, precision?: number): number;
  bool(probability?: number): boolean;
  pick<T>(items: readonly T[]): T;
  digits(length: number): string;
  uuid(): string;
}

/**
 * FNV-1a 32-bit hash to turn string or number seeds into a deterministic uint32.
 */
export function hashSeed(seed: string | number): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.imul(Math.floor(seed), 0x9e3779b1) ^ 0x85ebca6b) >>> 0;
  }
  const str = String(seed);
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic Mulberry32 PRNG.
 */
export function createRng(seed: string | number = 1337): Rng {
  let state = hashSeed(seed);
  if (state === 0) {
    state = 0x6d2b79f5;
  }

  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    return Math.floor(next() * (hi - lo + 1)) + lo;
  };

  const float = (min: number, max: number, precision = 2): number => {
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    const raw = lo + next() * (hi - lo);
    const factor = 10 ** Math.max(0, Math.min(10, precision));
    return Math.round(raw * factor) / factor;
  };

  const bool = (probability = 0.5): boolean => next() < probability;

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty array.');
    }
    const idx = Math.floor(next() * items.length);
    return items[idx]!;
  };

  const digits = (length: number): string => {
    let out = '';
    for (let i = 0; i < length; i++) {
      out += String(Math.floor(next() * 10));
    }
    return out;
  };

  const uuid = (): string => {
    const bytes = new Uint8Array(16);
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(next() * 256);
    }
    // RFC 4122 v4 bits
    bytes[6] = (bytes[6]! & 0x0f) | 0x40;
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;
    const hex: string[] = [];
    for (let i = 0; i < 16; i++) {
      hex.push(bytes[i]!.toString(16).padStart(2, '0'));
    }
    return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
  };

  return { next, int, float, bool, pick, digits, uuid };
}
