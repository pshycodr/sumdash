import { describe, expect, it } from "vitest";
import {
  buildBank,
  CATEGORIES,
  check,
  checkDetailed,
  formatAnswer,
  frac,
  generateProblem,
  mulberry32,
} from "../index";
import { formatFraction, math, normalizeInput } from "../math";
import type { Answer, CategoryId, Problem, ProblemInput } from "../types";

function toCorrectInput(answer: Answer): string | ProblemInput {
  switch (answer.kind) {
    case "number":
      return formatFraction(answer.value);
    case "pair":
      return {
        kind: "pair",
        first: formatFraction(answer.x),
        second: formatFraction(answer.y),
      };
    case "roots":
      return answer.values.map(formatFraction).join(", ");
    case "inequality":
      return `x ${answer.op} ${formatFraction(answer.boundary)}`;
    case "expression":
      return answer.target;
    case "completeSquare":
      return {
        kind: "pair",
        first: formatFraction(answer.p),
        second: formatFraction(answer.q),
      };
  }
}

function toMutatedWrongInput(answer: Answer): string | ProblemInput {
  switch (answer.kind) {
    case "number":
      return formatFraction(answer.value.add(1));
    case "pair":
      return {
        kind: "pair",
        first: formatFraction(answer.x.add(1)),
        second: formatFraction(answer.y),
      };
    case "roots": {
      const first = answer.values[0]!;
      const mutated = first.add(100);
      return [mutated, ...answer.values.slice(1)].map(formatFraction).join(", ");
    }
    case "inequality": {
      const flippedOp =
        answer.op === "<" ? ">" : answer.op === ">" ? "<" : answer.op === "<=" ? ">=" : "<=";
      return `x ${flippedOp} ${formatFraction(answer.boundary)}`;
    }
    case "expression":
      return `${answer.target} + 1`;
    case "completeSquare":
      return {
        kind: "pair",
        first: formatFraction(answer.p.mul(-1)),
        second: formatFraction(answer.q.add(1)),
      };
  }
}

function evaluateArithmeticPrompt(prompt: string): number {
  const missingMatch = prompt.match(/^\?\s*×\s*(\d+)\s*=\s*(\d+)$/);
  if (missingMatch) {
    const s = Number(missingMatch[1]);
    const rhs = Number(missingMatch[2]);
    return rhs / s;
  }
  const normalized = normalizeInput(prompt);
  const val: unknown = math.evaluate(normalized);
  return Number(val);
}

describe("Problem engine property tests", () => {
  const SEEDS = 5000;

  for (const cat of CATEGORIES) {
    for (const lvl of cat.levels) {
      it(`${cat.id} level ${lvl.level} passes ${SEEDS} seeds, mutation, and 58-char limit`, () => {
        for (let seed = 1; seed <= SEEDS; seed++) {
          const problem: Problem = generateProblem(cat.id as CategoryId, lvl.level, seed);

          expect(problem.prompt.length).toBeLessThanOrEqual(58);
          expect(problem.id).toContain(`${cat.id}:${lvl.level}:`);

          const correctInput = toCorrectInput(problem.answer);
          const res = checkDetailed(problem, correctInput);
          expect(
            res.outcome,
            `Failed on ${problem.id} prompt="${problem.prompt}" expected="${formatAnswer(problem.answer)}"`,
          ).toBe("correct");

          const wrongInput = toMutatedWrongInput(problem.answer);
          expect(check(problem, wrongInput), `Mutation not rejected on ${problem.id}`).toBe(
            "wrong",
          );

          if (cat.id !== "algebra" && problem.answer.kind === "number") {
            const evalVal = evaluateArithmeticPrompt(problem.prompt);
            expect(evalVal).toBe(Number(problem.answer.value));
          }
        }
      });
    }
  }
});

describe("Bank builder", () => {
  it("builds all 81 unique problems for each tables level", () => {
    for (let lvl = 1; lvl <= 9; lvl++) {
      const bank = buildBank("tables", lvl);
      expect(bank).toHaveLength(81);
      const uniquePrompts = new Set(bank.map((p) => p.prompt));
      expect(uniquePrompts.size).toBe(81);
    }
  });

  it("builds at least 300 deterministic problems for other categories", () => {
    const nonTables: Array<[CategoryId, number]> = [
      ["mixed", 1],
      ["big", 1],
      ["bodmas", 1],
      ["algebra", 1],
      ["algebra", 3],
    ];
    for (const [cat, lvl] of nonTables) {
      const bankA = buildBank(cat, lvl);
      const bankB = buildBank(cat, lvl);
      expect(bankA.length).toBeGreaterThanOrEqual(300);
      expect(bankA.map((p) => p.id)).toEqual(bankB.map((p) => p.id));
    }
  });
});

describe("Answer checker formats & structural rules", () => {
  it("accepts integers, decimals, and equivalent fractions for numbers", () => {
    const p: Problem = {
      id: "test:1:num:1",
      category: "algebra",
      level: 3,
      problemType: "linear-equation",
      prompt: "Solve: 2x = 3",
      answer: { kind: "number", value: frac(3, 2) },
    };
    expect(check(p, "3/2")).toBe("correct");
    expect(check(p, "1.5")).toBe("correct");
    expect(check(p, " 6 / 4 ")).toBe("correct");
    expect(check(p, "2")).toBe("wrong");
    expect(check(p, "abc")).toBe("unreadable");
    expect(check(p, "")).toBe("unreadable");
  });

  it("accepts multiple root formats including ± and order-independence", () => {
    const p1: Problem = {
      id: "test:2:roots:1",
      category: "algebra",
      level: 2,
      problemType: "quadratic-roots",
      prompt: "Solve: x² = 16",
      answer: { kind: "roots", values: [frac(4), frac(-4)] },
    };
    expect(check(p1, "±4")).toBe("correct");
    expect(check(p1, "-4, 4")).toBe("correct");
    expect(check(p1, "x = 4 or x = -4")).toBe("correct");
    expect(check(p1, "4")).toBe("wrong");
    expect(check(p1, "4, 5")).toBe("wrong");
  });

  it("accepts flipped inequality formats", () => {
    const p: Problem = {
      id: "test:2:ineq:1",
      category: "algebra",
      level: 2,
      problemType: "inequality",
      prompt: "Solve: 2x + 1 > 11",
      answer: { kind: "inequality", op: ">", boundary: frac(5) },
    };
    expect(check(p, "x > 5")).toBe("correct");
    expect(check(p, "5 < x")).toBe("correct");
    expect(check(p, "x >= 5")).toBe("wrong");
    expect(check(p, "5 > x")).toBe("wrong");
  });

  it("enforces expanded, simplified, and factorised structural rules", () => {
    const expandP: Problem = {
      id: "test:1:exp:1",
      category: "algebra",
      level: 1,
      problemType: "expand",
      prompt: "Expand: 2(x + 3)",
      answer: { kind: "expression", target: "2*x + 6", rule: "expanded" },
    };
    expect(check(expandP, "2x + 6")).toBe("correct");
    expect(check(expandP, "6 + 2x")).toBe("correct");
    const unexpanded = checkDetailed(expandP, "2(x + 3)");
    expect(unexpanded.outcome).toBe("wrong");
    expect(unexpanded.reason).toBe("Expand the brackets");

    const simpP: Problem = {
      id: "test:1:simp:1",
      category: "algebra",
      level: 1,
      problemType: "simplify",
      prompt: "Simplify: 3x + 2x",
      answer: { kind: "expression", target: "5*x", rule: "simplified" },
    };
    expect(check(simpP, "5x")).toBe("correct");
    expect(checkDetailed(simpP, "3x + 2x").outcome).toBe("wrong");

    const subjP: Problem = {
      id: "test:3:subj:1",
      category: "algebra",
      level: 3,
      problemType: "rearrange",
      prompt: "Make x the subject: y = 2x + 3",
      answer: {
        kind: "expression",
        target: "(y - 3)/2",
        rule: "simplified",
      },
    };
    expect(check(subjP, "(y - 3)/2")).toBe("correct");
    expect(check(subjP, "y/2 - 3/2")).toBe("correct");

    const factP: Problem = {
      id: "test:2:fact:1",
      category: "algebra",
      level: 2,
      problemType: "factorising",
      prompt: "Factorise: x² + 5x + 6",
      answer: {
        kind: "expression",
        target: "(x + 2)*(x + 3)",
        rule: "factorised",
      },
    };
    expect(check(factP, "(x + 2)(x + 3)")).toBe("correct");
    expect(check(factP, "(x + 3)(x + 2)")).toBe("correct");
    expect(check(factP, "x^2 + 5x + 6")).toBe("wrong");
  });

  it("seed determinism holds with mulberry32", () => {
    const r1 = mulberry32(42);
    const r2 = mulberry32(42);
    expect([r1.int(1, 100), r1.int(1, 100)]).toEqual([r2.int(1, 100), r2.int(1, 100)]);
  });
});
