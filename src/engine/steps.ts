import type { Problem } from "./types";

function splitPlaceValueMul(a: number, b: number): string[] {
  const signA = a < 0 ? -1 : 1;
  const signB = b < 0 ? -1 : 1;
  const absA = Math.abs(a);
  const absB = Math.abs(b);

  const hundreds = Math.floor(absA / 100) * 100;
  const tens = Math.floor((absA % 100) / 10) * 10;
  const ones = absA % 10;
  const parts = [hundreds, tens, ones].filter((p) => p > 0);

  const lines: string[] = [];

  if (parts.length > 1) {
    for (const part of parts) {
      lines.push(`${part} × ${absB} = ${part * absB}`);
    }
    const products = parts.map((part) => part * absB);
    lines.push(`${products.join(" + ")} = ${absA * absB}`);
  } else if (absB > 10 && absB % 10 !== 0) {
    return splitPlaceValueMul(b, a);
  } else if (absA === 10) {
    lines.push(`10 × ${absB} = ${10 * absB}`);
    lines.push(`Add a 0 after ${absB} → ${10 * absB}`);
  } else if (absB > 5) {
    const rest = absB - 5;
    lines.push(`${absA} × 5 = ${absA * 5}`);
    lines.push(`${absA} × ${rest} = ${absA * rest}`);
    lines.push(`${absA * 5} + ${absA * rest} = ${absA * absB}`);
  } else if (absB > 1) {
    const prev = absA * (absB - 1);
    lines.push(`${absA} × ${absB - 1} = ${prev}`);
    lines.push(`${prev} + ${absA} = ${absA * absB}`);
  } else {
    lines.push("Any number × 1 stays the same");
    lines.push(`${absA} × 1 = ${absA}`);
  }

  if (signA * signB < 0) {
    lines.push(`Opposite signs → −${absA * absB}`);
  }
  return lines;
}

function getMixedOrBigSteps(clean: string): string[] {
  // (a + b) × m - c
  const parenMulSub = clean.match(/^\((\d+)\s*\+\s*(\d+)\)\s*[×x*]\s*(\d+)\s*-\s*(\d+)$/);
  if (parenMulSub) {
    const [, a, b, m, c] = parenMulSub.map(Number);
    const sum = a + b;
    const prod = sum * m;
    return [`${a} + ${b} = ${sum}`, `${sum} × ${m} = ${prod}`, `${prod} − ${c} = ${prod - c}`];
  }

  // a × s + b × s2 - c
  const mulAddSub = clean.match(/^(\d+)\s*[×x*]\s*(\d+)\s*\+\s*(\d+)\s*[×x*]\s*(\d+)\s*-\s*(\d+)$/);
  if (mulAddSub) {
    const [, a, s, b, s2, c] = mulAddSub.map(Number);
    const p1 = a * s;
    const p2 = b * s2;
    return [`${a} × ${s} = ${p1}`, `${b} × ${s2} = ${p2}`, `${p1} + ${p2} − ${c} = ${p1 + p2 - c}`];
  }

  // a × s + b × s2
  const mulAdd = clean.match(/^(\d+)\s*[×x*]\s*(\d+)\s*\+\s*(\d+)\s*[×x*]\s*(\d+)$/);
  if (mulAdd) {
    const [, a, s, b, s2] = mulAdd.map(Number);
    const p1 = a * s;
    const p2 = b * s2;
    return [`${a} × ${s} = ${p1}`, `${b} × ${s2} = ${p2}`, `${p1} + ${p2} = ${p1 + p2}`];
  }

  // a × s - b × s2
  const mulSub = clean.match(/^(\d+)\s*[×x*]\s*(\d+)\s*-\s*(\d+)\s*[×x*]\s*(\d+)$/);
  if (mulSub) {
    const [, a, s, b, s2] = mulSub.map(Number);
    const p1 = a * s;
    const p2 = b * s2;
    return [`${a} × ${s} = ${p1}`, `${b} × ${s2} = ${p2}`, `${p1} − ${p2} = ${p1 - p2}`];
  }

  // (a + b) × s
  const distMatch = clean.match(/^\((\d+)\s*\+\s*(\d+)\)\s*[×x*]\s*(\d+)$/);
  if (distMatch) {
    const [, a, b, s] = distMatch.map(Number);
    const sum = a + b;
    return [`${a} + ${b} = ${sum}`, `${sum} × ${s} = ${sum * s}`];
  }

  // a × s × s2
  const tripleMatch = clean.match(/^(\d+)\s*[×x*]\s*(\d+)\s*[×x*]\s*(\d+)$/);
  if (tripleMatch) {
    const [, a, s, s2] = tripleMatch.map(Number);
    const p1 = a * s;
    return [`${a} × ${s} = ${p1}`, `${p1} × ${s2} = ${p1 * s2}`];
  }

  // a²
  const sqMatch = clean.match(/^(\d+)²$/);
  if (sqMatch) {
    const a = Number(sqMatch[1]);
    return [`${a}² = ${a} × ${a}`, ...splitPlaceValueMul(a, a)];
  }

  // total ÷ a
  const divMatch = clean.match(/^(\d+)\s*÷\s*(\d+)$/);
  if (divMatch) {
    const [, total, a] = divMatch.map(Number);
    return [`Find ? where ${a} × ? = ${total}`, `${total} ÷ ${a} = ${total / a}`];
  }

  // ? × m = total
  const missingMatch = clean.match(/^\?\s*[×x*]\s*(\d+)\s*=\s*(\d+)$/);
  if (missingMatch) {
    const [, m, total] = missingMatch.map(Number);
    return [`Divide ${total} by ${m}`, `${total} ÷ ${m} = ${total / m}`];
  }

  // a × b
  const mulMatch = clean.match(/^(-?\d+)\s*[×x*]\s*(-?\d+)$/);
  if (mulMatch) {
    return splitPlaceValueMul(Number(mulMatch[1]), Number(mulMatch[2]));
  }

  // a + b
  const addMatch = clean.match(/^(-?\d+)\s*\+\s*(-?\d+)$/);
  if (addMatch) {
    const a = Number(addMatch[1]);
    const b = Number(addMatch[2]);
    if (b >= 100 && b % 100 !== 0) {
      const hundreds = Math.floor(b / 100) * 100;
      const rest = b - hundreds;
      return [`${a} + ${hundreds} = ${a + hundreds}`, `${a + hundreds} + ${rest} = ${a + b}`];
    }
    if (b >= 10 && b % 10 !== 0) {
      const tens = Math.floor(b / 10) * 10;
      const ones = b % 10;
      return [`${a} + ${tens} = ${a + tens}`, `${a + tens} + ${ones} = ${a + b}`];
    }
    return [`Add ${b} to ${a}`, `${a} + ${b} = ${a + b}`];
  }

  // a - b
  const subMatch = clean.match(/^(-?\d+)\s*-\s*(-?\d+)$/);
  if (subMatch) {
    const a = Number(subMatch[1]);
    const b = Number(subMatch[2]);
    if (b >= 10 && b % 10 !== 0) {
      const tens = Math.floor(b / 10) * 10;
      const ones = b % 10;
      return [`${a} − ${tens} = ${a - tens}`, `${a - tens} − ${ones} = ${a - b}`];
    }
    return [`Subtract ${b} from ${a}`, `${a} − ${b} = ${a - b}`];
  }

  return [];
}

function evalFlatWithSteps(expr: string, steps: string[]): number | null {
  let cur = expr.trim();

  // Powers: n²
  while (/(-?\d+)²/.test(cur)) {
    cur = cur.replace(/(-?\d+)²/, (_, nStr: string) => {
      const n = Number(nStr);
      const val = n * n;
      steps.push(`${n}² = ${val}`);
      return String(val);
    });
  }

  // Multiplication and division left-to-right
  while (/(-?\d+)\s*([×x*÷/])\s*(-?\d+)/.test(cur)) {
    cur = cur.replace(
      /(-?\d+)\s*([×x*÷/])\s*(-?\d+)/,
      (_, aStr: string, op: string, bStr: string) => {
        const a = Number(aStr);
        const b = Number(bStr);
        const isDiv = op === "÷" || op === "/";
        const val = isDiv ? a / b : a * b;
        steps.push(`${a} ${isDiv ? "÷" : "×"} ${b} = ${val}`);
        return String(val);
      },
    );
  }

  // Addition and subtraction left-to-right
  while (/(-?\d+)\s*([+-])\s*(-?\d+)/.test(cur)) {
    cur = cur.replace(/(-?\d+)\s*([+-])\s*(-?\d+)/, (_, aStr: string, op: string, bStr: string) => {
      const a = Number(aStr);
      const b = Number(bStr);
      const val = op === "+" ? a + b : a - b;
      steps.push(`${a} ${op === "+" ? "+" : "−"} ${b} = ${val}`);
      return String(val);
    });
  }

  const finalVal = Number(cur);
  return Number.isFinite(finalVal) ? finalVal : null;
}

function getBodmasSteps(clean: string): string[] {
  const steps: string[] = [];
  let cur = clean;

  // Evaluate innermost parentheses first
  while (/\(([^()]+)\)/.test(cur)) {
    cur = cur.replace(/\(([^()]+)\)/, (_, inner: string) => {
      const val = evalFlatWithSteps(inner, steps);
      return val !== null ? String(val) : inner;
    });
  }

  evalFlatWithSteps(cur, steps);

  if (steps.length >= 2) {
    return steps;
  }
  return ["Brackets & powers first", "Then × ÷ left-to-right before + −", ...steps];
}

function getAlgebraSteps(problem: Problem): string[] {
  if (problem.answer.kind === "completeSquare") {
    return [
      `Halve the x coefficient: p = ${problem.answer.p.toString()}`,
      `q = c − p² = ${problem.answer.q.toString()}`,
    ];
  }
  if (problem.answer.kind === "roots") {
    const rootsStr = problem.answer.values.map((v) => v.toString()).join(", ");
    return ["Factorise or use the quadratic formula", `Roots: x = ${rootsStr}`];
  }
  if (problem.answer.kind === "pair") {
    return [
      "Eliminate one variable first",
      `Substitute back → x = ${problem.answer.x.toString()}, y = ${problem.answer.y.toString()}`,
    ];
  }
  if (problem.answer.kind === "inequality") {
    return [
      "Isolate x like an equation (flip sign if ÷ by negative)",
      `Result: x ${problem.answer.op} ${problem.answer.boundary.toString()}`,
    ];
  }
  if (problem.answer.kind === "expression") {
    return [
      "Multiply / expand each term carefully",
      `Collect like terms → ${problem.answer.target}`,
    ];
  }
  return ["Isolate the unknown step by step", `Solve to get ${problem.answer.value.toString()}`];
}

export function getWorkedSteps(problem: Problem): string[] {
  const clean = problem.prompt.replaceAll("−", "-");

  if (problem.category === "tables") {
    const match = clean.match(/^(-?\d+)\s*[×x*]\s*(-?\d+)$/);
    if (match) {
      const a = Number(match[1]);
      const b = Number(match[2]);
      if (Number.isFinite(a) && Number.isFinite(b)) {
        return splitPlaceValueMul(a, b);
      }
    }
  }

  if (problem.category === "mixed" || problem.category === "big") {
    return getMixedOrBigSteps(clean);
  }

  if (problem.category === "bodmas") {
    return getBodmasSteps(clean);
  }

  if (problem.category === "algebra") {
    return getAlgebraSteps(problem);
  }

  return [];
}
