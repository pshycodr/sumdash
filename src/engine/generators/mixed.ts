import { frac } from "../math";
import type { Rng } from "../rng";
import type { Problem } from "../types";

export const MIXED_LEVEL_RANGES: ReadonlyArray<readonly [number, number]> = [
  [11, 19],
  [11, 29],
  [11, 49],
  [11, 99],
];

function nonZeroOnes(rng: Rng, lo: number, hi: number): number {
  while (true) {
    const n = rng.int(lo, hi);
    if (n % 10 !== 0) return n;
  }
}

export function generateMixedProblem(rng: Rng, level: number, seed = 0): Problem {
  const range = MIXED_LEVEL_RANGES[level - 1];
  if (!range) {
    throw new Error(`Invalid mixed level: ${level}`);
  }
  const [lo, hi] = range;
  const t = rng.int(0, 8);
  const a = nonZeroOnes(rng, lo, hi);
  const b = nonZeroOnes(rng, lo, hi);
  const c2 = nonZeroOnes(rng, lo, hi);
  const s = rng.int(2, 9);
  const s2 = rng.int(2, 9);

  switch (t) {
    case 0:
      return {
        id: `mixed:${level}:mixed-0:${seed}`,
        category: "mixed",
        level,
        problemType: "multiply-add",
        prompt: `${a} × ${s} + ${c2} × ${s2}`,
        answer: { kind: "number", value: frac(a * s + c2 * s2) },
      };
    case 1: {
      const x = a * s;
      const y = c2 * s2;
      const prompt = x < y ? `${c2} × ${s2} − ${a} × ${s}` : `${a} × ${s} − ${c2} × ${s2}`;
      return {
        id: `mixed:${level}:mixed-1:${seed}`,
        category: "mixed",
        level,
        problemType: "multiply-subtract",
        prompt,
        answer: { kind: "number", value: frac(Math.abs(x - y)) },
      };
    }
    case 2:
      return {
        id: `mixed:${level}:mixed-2:${seed}`,
        category: "mixed",
        level,
        problemType: "multiplication",
        prompt: `${a} × ${b}`,
        answer: { kind: "number", value: frac(a * b) },
      };
    case 3:
      return {
        id: `mixed:${level}:mixed-3:${seed}`,
        category: "mixed",
        level,
        problemType: "squares",
        prompt: `${a}²`,
        answer: { kind: "number", value: frac(a * a) },
      };
    case 4:
      return {
        id: `mixed:${level}:mixed-4:${seed}`,
        category: "mixed",
        level,
        problemType: "distribute",
        prompt: `(${a} + ${c2}) × ${s}`,
        answer: { kind: "number", value: frac((a + c2) * s) },
      };
    case 5:
      return {
        id: `mixed:${level}:mixed-5:${seed}`,
        category: "mixed",
        level,
        problemType: "triple-product",
        prompt: `${a} × ${s} × ${s2}`,
        answer: { kind: "number", value: frac(a * s * s2) },
      };
    case 6:
      return {
        id: `mixed:${level}:mixed-6:${seed}`,
        category: "mixed",
        level,
        problemType: "division",
        prompt: `${a * s} ÷ ${a}`,
        answer: { kind: "number", value: frac(s) },
      };
    case 7:
      return {
        id: `mixed:${level}:mixed-7:${seed}`,
        category: "mixed",
        level,
        problemType: "missing-factor",
        prompt: `? × ${s} = ${a * s}`,
        answer: { kind: "number", value: frac(a) },
      };
    default:
      return {
        id: `mixed:${level}:mixed-8:${seed}`,
        category: "mixed",
        level,
        problemType: "mixed-ops",
        prompt: `${a} × ${s} + ${b} × ${s2} − ${c2}`,
        answer: { kind: "number", value: frac(a * s + b * s2 - c2) },
      };
  }
}
