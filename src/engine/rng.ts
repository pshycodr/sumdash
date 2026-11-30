export interface Rng {
  /** Returns a float in [0, 1). */
  next: () => number;
  /** Returns an integer in [lo, hi] inclusive. */
  int: (lo: number, hi: number) => number;
  /** Picks a random element from a non-empty array. */
  pick: <T>(items: readonly T[]) => T;
  /** Returns a new shuffled copy of an array (Fisher-Yates). */
  shuffle: <T>(items: readonly T[]) => T[];
  /** Returns a boolean with the given probability (default 0.5). */
  bool: (prob?: number) => boolean;
}

/**
 * Mulberry32 deterministic 32-bit PRNG.
 */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (lo: number, hi: number): number => {
    if (lo > hi) {
      throw new Error(`Invalid int range: [${lo}, ${hi}]`);
    }
    return lo + Math.floor(next() * (hi - lo + 1));
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new Error("Cannot pick from an empty array");
    }
    return items[Math.floor(next() * items.length)]!;
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      const tmp = copy[i]!;
      copy[i] = copy[j]!;
      copy[j] = tmp;
    }
    return copy;
  };

  const bool = (prob = 0.5): boolean => next() < prob;

  return { next, int, pick, shuffle, bool };
}
