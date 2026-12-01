import type { Problem } from "./types";

function splitTensOnesStep(a: number, b: number): string[] {
  const signA = a < 0 ? -1 : 1;
  const signB = b < 0 ? -1 : 1;
  const absA = Math.abs(a);
  const absB = Math.abs(b);
  const tens = Math.floor(absA / 10) * 10;
  const ones = absA % 10;
  const lines: string[] = [];

  if (tens > 0 && ones > 0) {
    lines.push(`${tens}×${absB} + ${ones}×${absB} = ${tens * absB} + ${ones * absB}`);
  } else {
    lines.push(`${absA} × ${absB} = ${absA * absB}`);
  }

  if (signA * signB < 0) {
    lines.push(`Opposite signs → −${absA * absB}`);
  }
  return lines;
}

export function getWorkedSteps(problem: Problem): string[] {
  const clean = problem.prompt.replaceAll("−", "-");

  if (problem.category === "tables") {
    const match = clean.match(/^(-?\d+)\s*[×x*]\s*(-?\d+)$/);
    if (match) {
      const a = Number(match[1]);
      const b = Number(match[2]);
      if (Number.isFinite(a) && Number.isFinite(b)) {
        return splitTensOnesStep(a, b);
      }
    }
  }

  if (problem.category === "mixed" || problem.category === "big") {
    const mulMatch = clean.match(/^(-?\d+)\s*[×x*]\s*(-?\d+)$/);
    if (mulMatch) {
      return splitTensOnesStep(Number(mulMatch[1]), Number(mulMatch[2]));
    }
    const addMatch = clean.match(/^(-?\d+)\s*\+\s*(-?\d+)$/);
    if (addMatch) {
      const a = Number(addMatch[1]);
      const b = Number(addMatch[2]);
      return [`Add tens then ones: ${a} + ${b} = ${a + b}`];
    }
    const subMatch = clean.match(/^(-?\d+)\s*-\s*(-?\d+)$/);
    if (subMatch) {
      const a = Number(subMatch[1]);
      const b = Number(subMatch[2]);
      return [`Subtract ${b} from ${a} → ${a - b}`];
    }
  }

  if (problem.category === "bodmas") {
    return ["Brackets & powers first", "Then × ÷ left-to-right before + −"];
  }

  if (problem.category === "algebra") {
    if (problem.answer.kind === "completeSquare") {
      return ["Halve the x coefficient for p", "q = c − p²"];
    }
    if (problem.answer.kind === "roots") {
      return ["Factorise or use quadratic formula", "Check both signs"];
    }
    if (problem.answer.kind === "pair") {
      return ["Eliminate one variable first", "Substitute back for the second"];
    }
    if (problem.answer.kind === "inequality") {
      return ["Isolate x like an equation", "Flip sign if dividing by negative"];
    }
    if (problem.answer.kind === "expression") {
      return ["Multiply each term carefully", "Collect like terms"];
    }
    return ["Isolate the unknown step by step"];
  }

  return [];
}
