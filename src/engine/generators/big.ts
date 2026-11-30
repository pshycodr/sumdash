import { frac } from "../math";
import type { Rng } from "../rng";
import type { Problem } from "../types";

export const BIG_LEVEL_CONFIGS: ReadonlyArray<{
  lo: number;
  hi: number;
  hard: boolean;
}> = [
  { lo: 101, hi: 129, hard: false },
  { lo: 101, hi: 150, hard: true },
];

function nonZeroOnes(rng: Rng, lo: number, hi: number): number {
  while (true) {
    const n = rng.int(lo, hi);
    if (n % 10 !== 0) return n;
  }
}

export function generateBigProblem(rng: Rng, level: number, seed = 0): Problem {
  const cfg = BIG_LEVEL_CONFIGS[level - 1];
  if (!cfg) {
    throw new Error(`Invalid big numbers level: ${level}`);
  }
  const { lo, hi, hard } = cfg;
  const t = rng.int(0, hard ? 9 : 7);
  const a = nonZeroOnes(rng, lo, hi);
  const b = nonZeroOnes(rng, lo, hi);
  const c2 = nonZeroOnes(rng, lo, hi);
  const s = rng.int(3, 9);
  const s2 = rng.int(3, 9);
  const m = rng.int(11, 29);

  switch (t) {
    case 0:
      return {
        id: `big:${level}:big-0:${seed}`,
        category: "big",
        level,
        problemType: "multiply-add",
        prompt: `${a} × ${s} + ${b} × ${s2}`,
        answer: { kind: "number", value: frac(a * s + b * s2) },
      };
    case 1: {
      const x = a * s;
      const y = b * s2;
      const prompt = x >= y ? `${a} × ${s} − ${b} × ${s2}` : `${b} × ${s2} − ${a} × ${s}`;
      return {
        id: `big:${level}:big-1:${seed}`,
        category: "big",
        level,
        problemType: "multiply-subtract",
        prompt,
        answer: { kind: "number", value: frac(Math.abs(x - y)) },
      };
    }
    case 2:
      return {
        id: `big:${level}:big-2:${seed}`,
        category: "big",
        level,
        problemType: "multiplication",
        prompt: `${a} × ${m}`,
        answer: { kind: "number", value: frac(a * m) },
      };
    case 3:
      return {
        id: `big:${level}:big-3:${seed}`,
        category: "big",
        level,
        problemType: "squares",
        prompt: `${a}²`,
        answer: { kind: "number", value: frac(a * a) },
      };
    case 4:
      return {
        id: `big:${level}:big-4:${seed}`,
        category: "big",
        level,
        problemType: "distribute",
        prompt: `(${a} + ${b}) × ${s}`,
        answer: { kind: "number", value: frac((a + b) * s) },
      };
    case 5:
      return {
        id: `big:${level}:big-5:${seed}`,
        category: "big",
        level,
        problemType: "triple-product",
        prompt: `${a} × ${s} × ${s2}`,
        answer: { kind: "number", value: frac(a * s * s2) },
      };
    case 6:
      return {
        id: `big:${level}:big-6:${seed}`,
        category: "big",
        level,
        problemType: "division",
        prompt: `${a * m} ÷ ${a}`,
        answer: { kind: "number", value: frac(m) },
      };
    case 7:
      return {
        id: `big:${level}:big-7:${seed}`,
        category: "big",
        level,
        problemType: "missing-factor",
        prompt: `? × ${m} = ${a * m}`,
        answer: { kind: "number", value: frac(a) },
      };
    case 8:
      return {
        id: `big:${level}:big-8:${seed}`,
        category: "big",
        level,
        problemType: "large-multiplication",
        prompt: `${a} × ${b}`,
        answer: { kind: "number", value: frac(a * b) },
      };
    default:
      return {
        id: `big:${level}:big-9:${seed}`,
        category: "big",
        level,
        problemType: "mixed-ops",
        prompt: `(${a} + ${b}) × ${m} − ${c2}`,
        answer: { kind: "number", value: frac((a + b) * m - c2) },
      };
  }
}
