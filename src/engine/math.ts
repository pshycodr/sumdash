import {
  all,
  create,
  type Fraction,
  type MathNode,
  isConstantNode,
  isOperatorNode,
  isParenthesisNode,
  isSymbolNode,
} from "mathjs";

export const math = create(all, {
  number: "Fraction",
});

/**
 * Create an exact Fraction from integer numerator and denominator (default 1).
 */
export function frac(n: number, d = 1): Fraction {
  return math.fraction(n, d);
}

/**
 * Exact equality between two mathjs Fractions.
 */
export function fracEquals(a: Fraction, b: Fraction): boolean {
  return a.s === b.s && a.n === b.n && a.d === b.d;
}

/**
 * Format a Fraction for display (e.g. "3", "-5", "3/2", "-7/4").
 */
export function formatFraction(f: Fraction): string {
  const sign = f.s < 0n ? "−" : "";
  const num = f.n.toString();
  if (f.d === 1n) {
    return `${sign}${num}`;
  }
  return `${sign}${num}/${f.d.toString()}`;
}

/**
 * Normalize user or prompt math text into ASCII mathjs-compatible syntax.
 */
export function normalizeInput(raw: string): string {
  return raw
    .replaceAll("−", "-")
    .replaceAll("–", "-")
    .replaceAll("×", "*")
    .replaceAll("÷", "/")
    .replaceAll("²", "^2")
    .replaceAll("[", "(")
    .replaceAll("]", ")")
    .replaceAll("{", "(")
    .replaceAll("}", ")")
    .replaceAll("≤", "<=")
    .replaceAll("≥", ">=")
    .replace(/\s+/g, "");
}

/**
 * Parse a string into a mathjs AST, returning null if invalid or empty.
 */
export function tryParse(expr: string): MathNode | null {
  const cleaned = normalizeInput(expr);
  if (!cleaned) return null;
  try {
    return math.parse(cleaned);
  } catch {
    return null;
  }
}

/**
 * Collect all symbol names in an AST node.
 */
export function collectSymbols(node: MathNode): Set<string> {
  const symbols = new Set<string>();
  node.traverse((n) => {
    if (isSymbolNode(n)) {
      symbols.add(n.name);
    }
  });
  return symbols;
}

/**
 * Evaluate a parsed AST with a Fraction variable scope.
 * Returns null if evaluation fails (e.g. division by zero) or does not yield a Fraction.
 */
export function evalFraction(
  node: MathNode,
  scope: Record<string, Fraction> = {},
): Fraction | null {
  try {
    const result: unknown = node.evaluate(scope);
    if (math.isFraction(result)) {
      return result;
    }
    if (typeof result === "number" && Number.isFinite(result)) {
      return math.fraction(result);
    }
    if (typeof result === "bigint") {
      return math.fraction(Number(result));
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Parse a purely numeric string (integer, decimal, fraction, or arithmetic without variables)
 * into an exact Fraction.
 */
export function parseNumericFraction(raw: string): Fraction | null {
  const node = tryParse(raw);
  if (!node) return null;
  if (collectSymbols(node).size > 0) return null;
  // Reject comparison operators or assignments
  let hasInvalidNode = false;
  node.traverse((n) => {
    if (isOperatorNode(n) && !["+", "-", "*", "/", "^"].includes(n.op)) {
      hasInvalidNode = true;
    }
  });
  if (hasInvalidNode) return null;
  return evalFraction(node);
}

export function unwrapParens(node: MathNode): MathNode {
  let cur = node;
  while (isParenthesisNode(cur)) {
    cur = cur.content;
  }
  return cur;
}

export function isConstantExpr(node: MathNode): boolean {
  const inner = unwrapParens(node);
  if (isConstantNode(inner)) return true;
  if (isSymbolNode(inner)) return false;
  return collectSymbols(inner).size === 0;
}
