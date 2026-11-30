import { frac } from "../math";
import type { Rng } from "../rng";
import type { Problem } from "../types";

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

function nz(rng: Rng, lo: number, hi: number): number {
  while (true) {
    const n = rng.int(lo, hi);
    if (n !== 0) return n;
  }
}

function co(a: number, v = "x"): string {
  if (a === 1) return v;
  if (a === -1) return `−${v}`;
  if (a < 0) return `−${-a}${v}`;
  return `${a}${v}`;
}

function lin(a: number, b: number, v = "x"): string {
  let s = co(a, v);
  if (b > 0) s += ` + ${b}`;
  else if (b < 0) s += ` − ${-b}`;
  return s;
}

function linAscii(a: number, b: number, v = "x"): string {
  let s = a === 1 ? v : a === -1 ? `-${v}` : `${a}*${v}`;
  if (b > 0) s += ` + ${b}`;
  else if (b < 0) s += ` - ${-b}`;
  return s;
}

function linXY(a: number, b: number): string {
  let s = co(a, "x");
  if (b === 1) s += " + y";
  else if (b === -1) s += " − y";
  else if (b > 0) s += ` + ${b}y`;
  else if (b < 0) s += ` − ${-b}y`;
  return s;
}

function linXYAscii(a: number, b: number): string {
  if (a === 0 && b === 0) return "0";
  if (a === 0) return b === 1 ? "y" : b === -1 ? "-y" : `${b}*y`;
  let s = a === 1 ? "x" : a === -1 ? "-x" : `${a}*x`;
  if (b === 1) s += " + y";
  else if (b === -1) s += " - y";
  else if (b > 0) s += ` + ${b}*y`;
  else if (b < 0) s += ` - ${-b}*y`;
  return s;
}

function tw(p: number, q: number, v = "x"): string {
  let s = `${v}²`;
  if (p > 0) s += p !== 1 ? ` + ${co(p, v)}` : ` + ${v}`;
  else if (p < 0) s += p !== -1 ? ` − ${co(-p, v)}` : ` − ${v}`;
  if (q > 0) s += ` + ${q}`;
  else if (q < 0) s += ` − ${-q}`;
  return s;
}

function qd(a: number, b: number, c: number, v = "x"): string {
  let s = a !== 1 ? `${a}${v}²` : `${v}²`;
  if (b > 0) s += ` + ${co(b, v)}`;
  else if (b < 0) s += ` − ${co(-b, v)}`;
  if (c > 0) s += ` + ${c}`;
  else if (c < 0) s += ` − ${-c}`;
  return s;
}

function qdAscii(a: number, b: number, c: number, v = "x"): string {
  const terms: string[] = [];
  if (a !== 0) {
    terms.push(a === 1 ? `${v}^2` : a === -1 ? `-${v}^2` : `${a}*${v}^2`);
  }
  if (b !== 0) {
    if (terms.length === 0) {
      terms.push(b === 1 ? v : b === -1 ? `-${v}` : `${b}*${v}`);
    } else if (b > 0) {
      terms.push(b === 1 ? `+ ${v}` : `+ ${b}*${v}`);
    } else {
      terms.push(b === -1 ? `- ${v}` : `- ${-b}*${v}`);
    }
  }
  if (c !== 0) {
    if (terms.length === 0) terms.push(`${c}`);
    else if (c > 0) terms.push(`+ ${c}`);
    else terms.push(`- ${-c}`);
  }
  return terms.length > 0 ? terms.join(" ") : "0";
}

type AlgGen = (rng: Rng, seed: number) => Problem;

// Simple (Level 1)
const SIMPLE_GENS: readonly AlgGen[] = [
  (rng, seed) => {
    const x = rng.int(1, 15);
    const a = rng.int(2, 20);
    return {
      id: `algebra:1:s1:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "linear-equation",
      prompt: `Solve: x + ${a} = ${x + a}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const x = rng.int(5, 30);
    const a = rng.int(2, 15);
    return {
      id: `algebra:1:s2:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "linear-equation",
      prompt: `Solve: x − ${a} = ${x - a}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const x = rng.int(2, 15);
    const a = rng.int(2, 12);
    return {
      id: `algebra:1:s3:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "linear-equation",
      prompt: `Solve: ${a}x = ${a * x}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const x = rng.int(1, 12);
    const a = rng.int(2, 9);
    const b = rng.int(1, 20);
    return {
      id: `algebra:1:s4:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "linear-equation",
      prompt: `Solve: ${a}x + ${b} = ${a * x + b}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const x = rng.int(2, 12);
    const a = rng.int(2, 9);
    const b = rng.int(1, 20);
    return {
      id: `algebra:1:s5:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "linear-equation",
      prompt: `Solve: ${a}x − ${b} = ${a * x - b}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const k = rng.int(2, 12);
    const a = rng.int(2, 9);
    return {
      id: `algebra:1:s6:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "linear-equation",
      prompt: `Solve: x/${a} = ${k}`,
      answer: { kind: "number", value: frac(a * k) },
    };
  },
  (rng, seed) => {
    const k = rng.int(2, 9);
    const a = rng.int(2, 9);
    const b = rng.int(1, 15);
    return {
      id: `algebra:1:s7:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "substitution",
      prompt: `If x = ${k}, find ${a}x + ${b}`,
      answer: { kind: "number", value: frac(a * k + b) },
    };
  },
  (rng, seed) => {
    const a = rng.int(5, 12);
    const b = rng.int(3, 12);
    const c = rng.int(2, 8);
    const coeff = a + b - c;
    return {
      id: `algebra:1:s8:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "simplify",
      prompt: `Simplify: ${a}x + ${b}x − ${c}x`,
      answer: {
        kind: "expression",
        target: coeff === 1 ? "x" : `${coeff}*x`,
        rule: "simplified",
      },
    };
  },
  (rng, seed) => {
    const a = rng.int(5, 9);
    const b = rng.int(2, 9);
    const c = rng.int(2, 4);
    const d = rng.int(2, 8);
    return {
      id: `algebra:1:s9:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "simplify",
      prompt: `Simplify: ${a}x + ${b}y − ${c}x + ${d}y`,
      answer: {
        kind: "expression",
        target: linXYAscii(a - c, b + d),
        rule: "simplified",
      },
    };
  },
  (rng, seed) => {
    const a = rng.int(2, 9);
    const b = rng.int(2, 12);
    const plus = rng.bool();
    const signedB = plus ? b : -b;
    return {
      id: `algebra:1:s10:${seed}`,
      category: "algebra",
      level: 1,
      problemType: "expand",
      prompt: `Expand: ${a}(x ${plus ? "+" : "−"} ${b})`,
      answer: {
        kind: "expression",
        target: linAscii(a, a * signedB),
        rule: "expanded",
      },
    };
  },
];

// Medium (Level 2)
const MEDIUM_GENS: readonly AlgGen[] = [
  (rng, seed) => {
    let a = 0;
    let c = 0;
    while (a <= c) {
      a = rng.int(3, 12);
      c = rng.int(1, 9);
    }
    const x = nz(rng, -10, 12);
    const b = rng.int(-15, 15);
    const d = b + (a - c) * x;
    return {
      id: `algebra:2:m1:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "linear-equation",
      prompt: `Solve: ${lin(a, b)} = ${lin(c, d)}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const x = nz(rng, -9, 12);
    const a = rng.int(2, 9);
    const b = nz(rng, -9, 9);
    return {
      id: `algebra:2:m2:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "linear-equation",
      prompt: `Solve: ${a}(x ${b > 0 ? "+" : "−"} ${Math.abs(b)}) = ${a * (x + b)}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const x = rng.int(-5, 12);
    const a = rng.int(2, 8);
    const b = nz(rng, -8, 8);
    const c = nz(rng, -12, 12);
    const d = a * (x - b) + c;
    return {
      id: `algebra:2:m3:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "linear-equation",
      prompt: `Solve: ${a}(x ${-b > 0 ? "+" : "−"} ${Math.abs(b)}) ${c > 0 ? "+" : "−"} ${Math.abs(c)} = ${d}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const k = rng.int(2, 12);
    const a = rng.int(2, 9);
    const b = rng.int(1, 12);
    return {
      id: `algebra:2:m4:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "linear-equation",
      prompt: `Solve: x/${a} + ${b} = ${k + b}`,
      answer: { kind: "number", value: frac(a * k) },
    };
  },
  (rng, seed) => {
    const b = rng.int(2, 9);
    const c = rng.int(2, 9);
    const a = rng.int(1, 12);
    const x = b * c - a;
    return {
      id: `algebra:2:m5b:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "linear-equation",
      prompt: `Solve: (x + ${a})/${b} = ${c}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const a = nz(rng, -9, 9);
    const b = nz(rng, -9, 9);
    return {
      id: `algebra:2:m6:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "expand",
      prompt: `Expand: (x ${a > 0 ? "+" : "−"} ${Math.abs(a)})(x ${b > 0 ? "+" : "−"} ${Math.abs(b)})`,
      answer: {
        kind: "expression",
        target: qdAscii(1, a + b, a * b),
        rule: "expanded",
      },
    };
  },
  (rng, seed) => {
    const r = nz(rng, -9, 9);
    const s = nz(rng, -9, 9);
    const f1 = r > 0 ? `(x + ${r})` : `(x - ${-r})`;
    const f2 = s > 0 ? `(x + ${s})` : `(x - ${-s})`;
    return {
      id: `algebra:2:m7:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "factorising",
      prompt: `Factorise: ${tw(r + s, r * s)}`,
      answer: {
        kind: "expression",
        target: `${f1}*${f2}`,
        rule: "factorised",
      },
    };
  },
  (rng, seed) => {
    const x = rng.int(1, 15);
    const y = rng.int(-5, 10);
    return {
      id: `algebra:2:m8:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "simultaneous",
      prompt: `Solve: x + y = ${x + y} and x − y = ${x - y}`,
      answer: { kind: "pair", x: frac(x), y: frac(y) },
    };
  },
  (rng, seed) => {
    const a = rng.int(2, 8);
    const x = rng.int(-5, 10);
    const b = nz(rng, -12, 12);
    const c = a * x + b;
    const ops = [">", "<", ">=", "<="] as const;
    const op = rng.pick(ops);
    const dispOp = op === ">=" ? "≥" : op === "<=" ? "≤" : op;
    return {
      id: `algebra:2:m9:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "inequality",
      prompt: `Solve: ${lin(a, b)} ${dispOp} ${c}`,
      answer: { kind: "inequality", op, boundary: frac(x) },
    };
  },
  (rng, seed) => {
    const k = rng.int(2, 6);
    const m = rng.int(-5, -1);
    const a = rng.int(2, 5);
    const b = rng.int(1, 4);
    return {
      id: `algebra:2:m10:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "substitution",
      prompt: `If x = ${k} and y = ${m}, find ${a}x² − ${co(b, "xy")} + y²`,
      answer: {
        kind: "number",
        value: frac(a * k * k - b * k * m + m * m),
      },
    };
  },
  (rng, seed) => {
    const a = rng.int(2, 6);
    const b = rng.int(1, 8);
    const c = rng.int(2, 6);
    const d = rng.int(1, 8);
    return {
      id: `algebra:2:m11:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "expand-simplify",
      prompt: `Expand and simplify: ${a}(x + ${b}) + ${c}(x − ${d})`,
      answer: {
        kind: "expression",
        target: linAscii(a + c, a * b - c * d),
        rule: "simplified",
      },
    };
  },
  (rng, seed) => {
    const r = rng.int(4, 15);
    return {
      id: `algebra:2:m12:${seed}`,
      category: "algebra",
      level: 2,
      problemType: "quadratic-roots",
      prompt: `Solve: x² = ${r * r}`,
      answer: { kind: "roots", values: [frac(r), frac(-r)] },
    };
  },
];

// Tough (Level 3)
const TOUGH_GENS: readonly AlgGen[] = [
  (rng, seed) => {
    const r = nz(rng, -12, 12);
    const s = nz(rng, -12, 12);
    const roots = r === s ? [frac(r)] : [frac(r), frac(s)];
    return {
      id: `algebra:3:t1:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "quadratic-equation",
      prompt: `Solve: ${tw(-(r + s), r * s)} = 0`,
      answer: { kind: "roots", values: roots },
    };
  },
  (rng, seed) => {
    let p = 2;
    let q = 1;
    let r = 1;
    let s = 1;
    while (true) {
      p = rng.int(2, 4);
      q = nz(rng, -6, 6);
      r = rng.int(1, 4);
      s = nz(rng, -6, 6);
      if (gcd(p, q) === 1 && gcd(r, s) === 1) break;
    }
    const a = p * r;
    const b = p * s + q * r;
    const c = q * s;
    const r1 = frac(-q, p);
    const r2 = frac(-s, r);
    const values = r1.equals(r2) ? [r1] : [r1, r2];
    return {
      id: `algebra:3:t2:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "quadratic-equation",
      prompt: `Solve: ${qd(a, b, c)} = 0`,
      answer: { kind: "roots", values },
    };
  },
  (rng, seed) => {
    let p = 2;
    let q = 1;
    let r = 1;
    let s = 1;
    while (true) {
      p = rng.int(2, 5);
      q = nz(rng, -7, 7);
      r = rng.int(1, 5);
      s = nz(rng, -7, 7);
      if (gcd(p, q) === 1 && gcd(r, s) === 1 && p * s + q * r !== 0) break;
    }
    return {
      id: `algebra:3:t3:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "factorising",
      prompt: `Factorise: ${qd(p * r, p * s + q * r, q * s)}`,
      answer: {
        kind: "expression",
        target: `(${linAscii(p, q)})*(${linAscii(r, s)})`,
        rule: "factorised",
      },
    };
  },
  (rng, seed) => {
    const a = rng.int(2, 5);
    const b = nz(rng, -8, 8);
    const c = rng.int(2, 5);
    const d = nz(rng, -8, 8);
    return {
      id: `algebra:3:t4:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "expand",
      prompt: `Expand: (${lin(a, b)})(${lin(c, d)})`,
      answer: {
        kind: "expression",
        target: qdAscii(a * c, a * d + b * c, b * d),
        rule: "expanded",
      },
    };
  },
  (rng, seed) => {
    let x = 0;
    let y = 0;
    let a = 1;
    let b = 1;
    let d = 2;
    let e = 1;
    while (true) {
      x = nz(rng, -8, 10);
      y = nz(rng, -8, 10);
      a = rng.int(1, 6);
      b = nz(rng, -6, 6);
      d = rng.int(1, 6);
      e = nz(rng, -6, 6);
      if (a * e - b * d !== 0 && a !== d) break;
    }
    return {
      id: `algebra:3:t5:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "simultaneous",
      prompt: `Solve: ${linXY(a, b)} = ${a * x + b * y} and ${linXY(d, e)} = ${d * x + e * y}`,
      answer: { kind: "pair", x: frac(x), y: frac(y) },
    };
  },
  (rng, seed) => {
    while (true) {
      const a = nz(rng, -5, 6);
      const c = rng.int(2, 6);
      const d = nz(rng, -5, 6);
      const f = rng.int(2, 6);
      const sol = nz(rng, -8, 10);
      const b = nz(rng, -9, 9);
      const num = f * (a * sol + b);
      if (num % c !== 0) continue;
      const e = Math.trunc(num / c) - d * sol;
      if (Math.abs(e) > 12 || a * f === d * c || c === f || e === 0) continue;
      return {
        id: `algebra:3:t6:${seed}`,
        category: "algebra",
        level: 3,
        problemType: "linear-equation",
        prompt: `Solve: (${lin(a, b)})/${c} = (${lin(d, e)})/${f}`,
        answer: { kind: "number", value: frac(sol) },
      };
    }
  },
  (rng, seed) => {
    const c = rng.int(2, 6);
    const k = rng.int(2, 9);
    const b = nz(rng, -6, 9);
    const x = k - b;
    return {
      id: `algebra:3:t7:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "rational-equation",
      prompt: `Solve: ${c * k}/(x ${b > 0 ? "+" : "−"} ${Math.abs(b)}) = ${c}`,
      answer: { kind: "number", value: frac(x) },
    };
  },
  (rng, seed) => {
    const r = nz(rng, -9, 9);
    const s = nz(rng, -9, 9);
    return {
      id: `algebra:3:t8:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "simplify",
      prompt: `Simplify: (${tw(r + s, r * s)})/(x ${r > 0 ? "+" : "−"} ${Math.abs(r)})`,
      answer: {
        kind: "expression",
        target: linAscii(1, s),
        rule: "simplified",
      },
    };
  },
  (rng, seed) => {
    // Dropped the y = ax^2 + b variant (needs square root) per spec section 5
    const a = rng.int(2, 7);
    const b = nz(rng, -9, 9);
    const c = rng.int(2, 5);
    const withDiv = rng.bool();
    if (!withDiv) {
      const target = b > 0 ? `(y - ${b})/${a}` : `(y + ${-b})/${a}`;
      return {
        id: `algebra:3:t9:${seed}`,
        category: "algebra",
        level: 3,
        problemType: "rearrange",
        prompt: `Make x the subject: y = ${lin(a, b)}`,
        answer: { kind: "expression", target, rule: "simplified" },
      };
    }
    const target = b > 0 ? `(${c}*y - ${b})/${a}` : `(${c}*y + ${-b})/${a}`;
    return {
      id: `algebra:3:t9b:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "rearrange",
      prompt: `Make x the subject: y = (${lin(a, b)})/${c}`,
      answer: { kind: "expression", target, rule: "simplified" },
    };
  },
  (rng, seed) => {
    const k = rng.int(2, 5);
    const b = rng.int(-4, -1);
    const p = rng.int(2, 4);
    const q = rng.int(1, 4);
    const r = rng.int(1, 3);
    return {
      id: `algebra:3:t10:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "substitution",
      prompt: `If a = ${k} and b = ${b}, find ${p}a² − ${co(q, "ab")} + ${co(r, "b")}²`,
      answer: {
        kind: "number",
        value: frac(p * k * k - q * k * b + r * b * b),
      },
    };
  },
  (rng, seed) => {
    const k = rng.int(2, 12);
    if (rng.bool()) {
      return {
        id: `algebra:3:t11:${seed}`,
        category: "algebra",
        level: 3,
        problemType: "factorising",
        prompt: `Factorise: x² − ${k * k}`,
        answer: {
          kind: "expression",
          target: `(x - ${k})*(x + ${k})`,
          rule: "factorised",
        },
      };
    }
    const m = rng.int(2, 5);
    return {
      id: `algebra:3:t11b:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "factorising",
      prompt: `Factorise: ${m * m}x² − ${k * k}`,
      answer: {
        kind: "expression",
        target: `(${m}*x - ${k})*(${m}*x + ${k})`,
        rule: "factorised",
      },
    };
  },
  (rng, seed) => {
    const half = rng.int(1, 6);
    const p = 2 * half;
    const q = rng.int(-6, 12);
    return {
      id: `algebra:3:t12:${seed}`,
      category: "algebra",
      level: 3,
      problemType: "complete-square",
      prompt: `Write ${tw(p, q)} in the form (x + p)² + q`,
      answer: {
        kind: "completeSquare",
        p: frac(half),
        q: frac(q - half * half),
      },
    };
  },
];

export const ALGEBRA_LEVEL_GENS = [SIMPLE_GENS, MEDIUM_GENS, TOUGH_GENS] as const;

export function generateAlgebraProblem(rng: Rng, level: number, seed = 0): Problem {
  const gens = ALGEBRA_LEVEL_GENS[level - 1];
  if (!gens) {
    throw new Error(`Invalid algebra level: ${level}`);
  }
  const gen = rng.pick(gens);
  return gen(rng, seed);
}
