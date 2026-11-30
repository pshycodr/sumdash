import { frac } from "../math";
import type { Rng } from "../rng";
import type { Problem } from "../types";

export type BodmasStage = {
  loOps: number;
  hiOps: number;
  lo: number;
  hi: number;
  sq: boolean;
};

export const BODMAS_STAGES: readonly BodmasStage[] = [
  { loOps: 3, hiOps: 4, lo: 2, hi: 20, sq: false },
  { loOps: 4, hiOps: 5, lo: 2, hi: 30, sq: true },
  { loOps: 5, hiOps: 7, lo: 2, hi: 40, sq: true },
  { loOps: 7, hiOps: 9, lo: 2, hi: 50, sq: true },
];

type OpKind = "+" | "-" | "*" | "/" | "^" | "n";

type ExprNode =
  | { kind: "n"; val: number }
  | { kind: "^"; child: ExprNode; val: number }
  | { kind: "+" | "-" | "*" | "/"; left: ExprNode; right: ExprNode; val: number };

const PREC: Record<OpKind, number> = {
  "+": 1,
  "-": 1,
  "*": 2,
  "/": 2,
  "^": 3,
  n: 4,
};

const BR = ["(", "[", "{"] as const;
const CL = [")", "]", "}"] as const;

class GenFail extends Error {}

function genTree(rng: Rng, n: number, lo: number, hi: number, sq: boolean): ExprNode {
  if (n === 0) {
    const v = rng.int(lo, hi);
    return { kind: "n", val: v };
  }
  const ops: Array<"+" | "-" | "*" | "/" | "^"> = sq
    ? ["+", "-", "*", "/", "^"]
    : ["+", "-", "*", "/"];
  const op = rng.pick(ops);

  if (op === "^") {
    const ch = genTree(rng, n - 1, 2, 12, sq);
    if (ch.val > 14 || ch.val < 2) throw new GenFail();
    return { kind: "^", child: ch, val: ch.val * ch.val };
  }

  const k = rng.int(0, n - 1);
  const a = genTree(rng, k, lo, hi, sq);
  const nb = n - 1 - k;

  if (op === "/") {
    const va = a.val;
    let b: ExprNode;
    if (nb === 0) {
      const ds: number[] = [];
      for (let d = 2; d <= 15; d++) {
        if (va % d === 0 && d < va) ds.push(d);
      }
      if (ds.length === 0) throw new GenFail();
      b = { kind: "n", val: rng.pick(ds) };
    } else {
      b = genTree(rng, nb, lo, Math.min(hi, 20), sq);
      if (b.val < 2 || b.val >= va || va % b.val !== 0) throw new GenFail();
    }
    return { kind: "/", left: a, right: b, val: Math.trunc(va / b.val) };
  }

  const b = genTree(rng, nb, lo, hi, sq);
  const va = a.val;
  const vb = b.val;

  if (op === "+") {
    return { kind: "+", left: a, right: b, val: va + vb };
  }
  if (op === "-") {
    if (va === vb) throw new GenFail();
    const [left, right] = va < vb ? [b, a] : [a, b];
    return { kind: "-", left, right, val: left.val - right.val };
  }
  return { kind: "*", left: a, right: b, val: va * vb };
}

function renderTree(node: ExprNode): { str: string; depth: number } {
  if (node.kind === "n") {
    return { str: String(node.val), depth: 0 };
  }
  if (node.kind === "^") {
    const inner = renderTree(node.child);
    if (node.child.kind !== "n") {
      const b = Math.min(inner.depth, 2);
      return {
        str: `${BR[b]}${inner.str}${CL[b]}²`,
        depth: inner.depth + 1,
      };
    }
    return { str: `${inner.str}²`, depth: inner.depth };
  }

  const left = renderTree(node.left);
  const right = renderTree(node.right);
  const p = PREC[node.kind];

  const needLeft = PREC[node.left.kind] < p;
  const needRight =
    PREC[node.right.kind] < p ||
    (PREC[node.right.kind] === p && (node.kind === "-" || node.kind === "/")) ||
    (node.kind === "*" && node.right.kind === "/");

  let sa = left.str;
  let da = left.depth;
  if (needLeft) {
    const i = Math.min(da, 2);
    sa = `${BR[i]}${sa}${CL[i]}`;
    da += 1;
  }

  let sb = right.str;
  let db = right.depth;
  if (needRight) {
    const i = Math.min(db, 2);
    sb = `${BR[i]}${sb}${CL[i]}`;
    db += 1;
  }

  const sym = node.kind === "+" ? "+" : node.kind === "-" ? "−" : node.kind === "*" ? "×" : "÷";

  return {
    str: `${sa} ${sym} ${sb}`,
    depth: Math.max(da, db),
  };
}

export function generateBodmasProblem(rng: Rng, level: number, seed = 0): Problem {
  const stage = BODMAS_STAGES[level - 1];
  if (!stage) {
    throw new Error(`Invalid BODMAS level: ${level}`);
  }

  while (true) {
    const nops = rng.int(stage.loOps, stage.hiOps);
    let tree: ExprNode;
    try {
      tree = genTree(rng, nops, stage.lo, stage.hi, stage.sq);
    } catch (err) {
      if (err instanceof GenFail) continue;
      throw err;
    }

    if (tree.val < 2 || tree.val > 20000) continue;
    const { str, depth } = renderTree(tree);
    if (str.length > 58) continue;
    if (depth === 0) continue;

    return {
      id: `bodmas:${level}:bodmas:${seed}`,
      category: "bodmas",
      level,
      problemType: str.includes("²") ? "bodmas-powers" : "bodmas-brackets",
      prompt: str,
      answer: { kind: "number", value: frac(tree.val) },
    };
  }
}
