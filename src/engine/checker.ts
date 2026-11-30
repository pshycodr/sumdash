import {
  type Fraction,
  type MathNode,
  isConstantNode,
  isOperatorNode,
  isParenthesisNode,
  isSymbolNode,
} from "mathjs";
import {
  collectSymbols,
  evalFraction,
  formatFraction,
  frac,
  fracEquals,
  math,
  normalizeInput,
  parseNumericFraction,
  tryParse,
  unwrapParens,
} from "./math";
import type { Answer, CheckOutcome, CheckResult, Problem, ProblemInput } from "./types";

const TEST_X_VALUES: Fraction[] = [
  frac(2),
  frac(3),
  frac(-2),
  frac(5),
  frac(-3),
  frac(7, 2),
  frac(-5, 2),
  frac(11, 3),
  frac(-7, 3),
  frac(13, 5),
  frac(-11, 5),
  frac(17, 7),
];

const TEST_Y_VALUES: Fraction[] = [
  frac(3),
  frac(-5),
  frac(7),
  frac(-2),
  frac(11, 2),
  frac(-3, 2),
  frac(5, 3),
  frac(-13, 3),
  frac(19, 5),
  frac(-17, 5),
  frac(23, 7),
  frac(-19, 7),
];

function dedupeFractions(values: Fraction[]): Fraction[] {
  const unique: Fraction[] = [];
  for (const v of values) {
    if (!unique.some((u) => fracEquals(u, v))) {
      unique.push(v);
    }
  }
  return unique;
}

function sameFractionSet(a: Fraction[], b: Fraction[]): boolean {
  const ua = dedupeFractions(a);
  const ub = dedupeFractions(b);
  if (ua.length !== ub.length) return false;
  return ua.every((va) => ub.some((vb) => fracEquals(va, vb)));
}

function checkNumber(expected: Fraction, raw: string): CheckResult {
  const parsed = parseNumericFraction(raw);
  if (!parsed) return { outcome: "unreadable" };
  return { outcome: fracEquals(parsed, expected) ? "correct" : "wrong" };
}

function checkPair(expectedX: Fraction, expectedY: Fraction, input: ProblemInput): CheckResult {
  let first = "";
  let second = "";
  if (input.kind === "pair") {
    first = input.first;
    second = input.second;
  } else {
    const parts = input.value.split(",");
    if (parts.length !== 2) return { outcome: "unreadable" };
    first = parts[0] ?? "";
    second = parts[1] ?? "";
  }
  const px = parseNumericFraction(first);
  const py = parseNumericFraction(second);
  if (!px || !py) return { outcome: "unreadable" };
  return {
    outcome: fracEquals(px, expectedX) && fracEquals(py, expectedY) ? "correct" : "wrong",
  };
}

function checkRoots(expectedValues: Fraction[], raw: string): CheckResult {
  const normalized = normalizeInput(raw).replace(/or/gi, ",").replaceAll(";", ",");
  if (!normalized) return { outcome: "unreadable" };

  const parts = normalized.split(",").filter((p) => p.length > 0);
  if (parts.length === 0) return { outcome: "unreadable" };

  const parsed: Fraction[] = [];
  for (let part of parts) {
    if (part.startsWith("x=")) {
      part = part.slice(2);
    }
    if (part.startsWith("±") || part.startsWith("+/-") || part.startsWith("+-")) {
      const rest = part.startsWith("±")
        ? part.slice(1)
        : part.startsWith("+/-")
          ? part.slice(3)
          : part.slice(2);
      const val = parseNumericFraction(rest);
      if (!val) return { outcome: "unreadable" };
      parsed.push(val, math.multiply(val, -1) as Fraction);
    } else {
      const val = parseNumericFraction(part);
      if (!val) return { outcome: "unreadable" };
      parsed.push(val);
    }
  }

  return {
    outcome: sameFractionSet(parsed, expectedValues) ? "correct" : "wrong",
  };
}

type IneqOp = "<" | ">" | "<=" | ">=";

function flipIneq(op: IneqOp): IneqOp {
  switch (op) {
    case "<":
      return ">";
    case ">":
      return "<";
    case "<=":
      return ">=";
    case ">=":
      return "<=";
  }
}

function checkInequality(expectedOp: IneqOp, expectedBoundary: Fraction, raw: string): CheckResult {
  const norm = normalizeInput(raw);
  if (!norm) return { outcome: "unreadable" };

  const leftMatch = norm.match(/^x(<=|>=|<|>)(.+)$/);
  if (leftMatch) {
    const op = leftMatch[1] as IneqOp;
    const val = parseNumericFraction(leftMatch[2]!);
    if (!val) return { outcome: "unreadable" };
    return {
      outcome: op === expectedOp && fracEquals(val, expectedBoundary) ? "correct" : "wrong",
    };
  }

  const rightMatch = norm.match(/^(.+?)(<=|>=|<|>)x$/);
  if (rightMatch) {
    const op = flipIneq(rightMatch[2] as IneqOp);
    const val = parseNumericFraction(rightMatch[1]!);
    if (!val) return { outcome: "unreadable" };
    return {
      outcome: op === expectedOp && fracEquals(val, expectedBoundary) ? "correct" : "wrong",
    };
  }

  return { outcome: "unreadable" };
}

function containsAddSub(node: MathNode): boolean {
  let found = false;
  node.traverse((n) => {
    if (isOperatorNode(n) && (n.op === "+" || n.op === "-") && n.args.length === 2) {
      found = true;
    }
  });
  return found;
}

function hasUnexpandedBrackets(node: MathNode, parentOp?: string): boolean {
  if (isParenthesisNode(node)) {
    if (parentOp !== "/" && containsAddSub(node.content)) {
      return true;
    }
    return hasUnexpandedBrackets(node.content, parentOp);
  }
  if (isOperatorNode(node)) {
    if (node.op === "*") {
      if (node.args.some((arg) => containsAddSub(arg))) {
        return true;
      }
    }
    if (node.op === "^" && node.args[0] && containsAddSub(node.args[0])) {
      return true;
    }
    if (node.op === "/") {
      const denom = node.args[1];
      if (denom && containsAddSub(denom)) {
        return true;
      }
      return node.args.some((arg) => hasUnexpandedBrackets(arg, "/"));
    }
    return node.args.some((arg) => hasUnexpandedBrackets(arg, node.op));
  }
  return false;
}

function extractMonomialKey(node: MathNode): { key: string; zeroCoeff: boolean } {
  const powers = new Map<string, number>();
  let zeroCoeff = false;

  const visitFactor = (n: MathNode, expSign = 1): void => {
    const inner = unwrapParens(n);
    if (isConstantNode(inner)) {
      if (Number(inner.value) === 0 && expSign > 0) {
        zeroCoeff = true;
      }
      return;
    }
    if (isSymbolNode(inner)) {
      powers.set(inner.name, (powers.get(inner.name) ?? 0) + expSign);
      return;
    }
    if (isOperatorNode(inner)) {
      if (inner.op === "-" && inner.args.length === 1) {
        visitFactor(inner.args[0]!, expSign);
        return;
      }
      if (inner.op === "*") {
        for (const arg of inner.args) visitFactor(arg, expSign);
        return;
      }
      if (inner.op === "/") {
        if (inner.args[0]) visitFactor(inner.args[0], expSign);
        if (inner.args[1]) visitFactor(inner.args[1], -expSign);
        return;
      }
      if (inner.op === "^" && inner.args[0] && inner.args[1]) {
        const base = unwrapParens(inner.args[0]);
        const expNode = unwrapParens(inner.args[1]);
        const expVal = isConstantNode(expNode) ? Number(expNode.value) : 1;
        if (isSymbolNode(base)) {
          powers.set(base.name, (powers.get(base.name) ?? 0) + expSign * expVal);
        }
      }
    }
  };

  visitFactor(node);
  const entries = Array.from(powers.entries())
    .filter(([, exp]) => exp !== 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, exp]) => (exp === 1 ? name : `${name}^${exp}`));

  return { key: entries.join("*"), zeroCoeff };
}

function flattenAdditiveTerms(node: MathNode): MathNode[] {
  const inner = unwrapParens(node);
  if (isOperatorNode(inner) && (inner.op === "+" || inner.op === "-") && inner.args.length === 2) {
    return [...flattenAdditiveTerms(inner.args[0]!), ...flattenAdditiveTerms(inner.args[1]!)];
  }
  return [inner];
}

function isSimplified(node: MathNode): { ok: boolean; reason?: string } {
  if (hasUnexpandedBrackets(node)) {
    return { ok: false, reason: "Expand the brackets" };
  }
  const terms = flattenAdditiveTerms(node);
  const seenKeys = new Set<string>();
  for (const term of terms) {
    const { key, zeroCoeff } = extractMonomialKey(term);
    if (terms.length > 1 && zeroCoeff) {
      return { ok: false, reason: "Simplify completely" };
    }
    if (seenKeys.has(key)) {
      return { ok: false, reason: "Combine like terms" };
    }
    seenKeys.add(key);
  }
  return { ok: true };
}

function countNonConstantFactors(node: MathNode): number {
  const inner = unwrapParens(node);
  if (isOperatorNode(inner)) {
    if (inner.op === "*") {
      return inner.args.reduce((sum, arg) => sum + countNonConstantFactors(arg), 0);
    }
    if (inner.op === "^" && inner.args[0] && inner.args[1]) {
      const baseCount = countNonConstantFactors(inner.args[0]);
      const expNode = unwrapParens(inner.args[1]);
      const exp = isConstantNode(expNode) ? Number(expNode.value) : 1;
      return baseCount * (Number.isInteger(exp) && exp > 0 ? exp : 1);
    }
    if (inner.op === "-" && inner.args.length === 1 && inner.args[0]) {
      return countNonConstantFactors(inner.args[0]);
    }
  }
  return collectSymbols(inner).size > 0 ? 1 : 0;
}

function isFactorised(node: MathNode): boolean {
  const inner = unwrapParens(node);
  if (isOperatorNode(inner) && (inner.op === "*" || inner.op === "^")) {
    return countNonConstantFactors(inner) >= 2;
  }
  if (isOperatorNode(inner) && inner.op === "-" && inner.args.length === 1 && inner.args[0]) {
    return isFactorised(inner.args[0]);
  }
  return false;
}

function checkExpression(
  target: string,
  rule: "expanded" | "simplified" | "factorised",
  raw: string,
): CheckResult {
  const targetNode = tryParse(target);
  const inputNode = tryParse(raw);
  if (!targetNode || !inputNode) return { outcome: "unreadable" };

  // Reject comparison or assignment operators in expressions
  let hasInvalidOp = false;
  inputNode.traverse((n) => {
    if (isOperatorNode(n) && !["+", "-", "*", "/", "^"].includes(n.op)) {
      hasInvalidOp = true;
    }
  });
  if (hasInvalidOp) return { outcome: "unreadable" };

  const targetVars = collectSymbols(targetNode);
  const inputVars = collectSymbols(inputNode);
  for (const v of inputVars) {
    if (!targetVars.has(v)) {
      return { outcome: "wrong" };
    }
  }

  const varList = Array.from(targetVars).sort();
  let validPoints = 0;
  for (let i = 0; i < TEST_X_VALUES.length; i++) {
    const scope: Record<string, Fraction> = {};
    if (varList[0]) scope[varList[0]] = TEST_X_VALUES[i]!;
    if (varList[1]) scope[varList[1]] = TEST_Y_VALUES[i]!;
    if (varList[2]) scope[varList[2]] = TEST_X_VALUES[(i + 3) % TEST_X_VALUES.length]!;

    const expectedVal = evalFraction(targetNode, scope);
    const actualVal = evalFraction(inputNode, scope);
    if (!expectedVal || !actualVal) continue;

    validPoints++;
    if (!fracEquals(expectedVal, actualVal)) {
      return { outcome: "wrong" };
    }
  }

  if (validPoints < 7) {
    return { outcome: "wrong" };
  }

  if (rule === "expanded") {
    if (hasUnexpandedBrackets(inputNode)) {
      return { outcome: "wrong", reason: "Expand the brackets" };
    }
    return { outcome: "correct" };
  }

  if (rule === "simplified") {
    const sim = isSimplified(inputNode);
    return sim.ok ? { outcome: "correct" } : { outcome: "wrong", reason: sim.reason };
  }

  if (!isFactorised(inputNode)) {
    return { outcome: "wrong", reason: "Factorise completely" };
  }
  return { outcome: "correct" };
}

export function checkDetailed(problem: Problem, input: string | ProblemInput): CheckResult {
  const normalizedInput: ProblemInput =
    typeof input === "string" ? { kind: "text", value: input } : input;
  const text = normalizedInput.kind === "text" ? normalizedInput.value : "";

  switch (problem.answer.kind) {
    case "number":
      return checkNumber(problem.answer.value, text);
    case "pair":
      return checkPair(problem.answer.x, problem.answer.y, normalizedInput);
    case "roots":
      return checkRoots(problem.answer.values, text);
    case "inequality":
      return checkInequality(problem.answer.op, problem.answer.boundary, text);
    case "expression":
      return checkExpression(problem.answer.target, problem.answer.rule, text);
    case "completeSquare":
      return checkPair(problem.answer.p, problem.answer.q, normalizedInput);
  }
}

export function check(problem: Problem, input: string | ProblemInput): CheckOutcome {
  return checkDetailed(problem, input).outcome;
}

export function formatAnswer(answer: Answer): string {
  switch (answer.kind) {
    case "number":
      return formatFraction(answer.value);
    case "pair":
      return `x = ${formatFraction(answer.x)}, y = ${formatFraction(answer.y)}`;
    case "roots":
      return answer.values.map(formatFraction).join(", ");
    case "inequality": {
      const sym = answer.op === "<=" ? "≤" : answer.op === ">=" ? "≥" : answer.op;
      return `x ${sym} ${formatFraction(answer.boundary)}`;
    }
    case "expression":
      return answer.target;
    case "completeSquare":
      return `p = ${formatFraction(answer.p)}, q = ${formatFraction(answer.q)}`;
  }
}
