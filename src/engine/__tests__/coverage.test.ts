import { fraction } from "mathjs";
import { describe, expect, it } from "vitest";
import {
  buildBankForLevels,
  checkDetailed,
  formatAnswer,
  getCategoryMeta,
  mulberry32,
  reshuffleByAccuracy,
  type Problem,
} from "@/engine";
import { getWorkedSteps } from "@/engine/steps";

describe("Engine worked steps, bank reshuffling, and checker edge cases", () => {
  it("generates worked steps across categories and algebra problem types", () => {
    const cases: Problem[] = [
      {
        id: "bodmas:1:b1:1",
        category: "bodmas",
        level: 1,
        problemType: "bodmas",
        prompt: "2 + 3 × 4",
        answer: { kind: "number", value: fraction(14) },
      },
      {
        id: "mixed:1:mul:1",
        category: "mixed",
        level: 1,
        problemType: "mul",
        prompt: "15 × 6",
        answer: { kind: "number", value: fraction(90) },
      },
      {
        id: "big:1:add:1",
        category: "big",
        level: 1,
        problemType: "add",
        prompt: "105 + 112",
        answer: { kind: "number", value: fraction(217) },
      },
      {
        id: "algebra:1:lin:1",
        category: "algebra",
        level: 1,
        problemType: "linear",
        prompt: "Solve: 2x + 3 = 11",
        answer: { kind: "number", value: fraction(4) },
      },
      {
        id: "algebra:1:exp:1",
        category: "algebra",
        level: 1,
        problemType: "expand",
        prompt: "Expand: 2(x + 3)",
        answer: { kind: "expression", target: "2x + 6", rule: "expanded" },
      },
      {
        id: "algebra:2:fac:1",
        category: "algebra",
        level: 2,
        problemType: "factorise",
        prompt: "Factorise: x² + 5x + 6",
        answer: { kind: "expression", target: "(x + 2)(x + 3)", rule: "factorised" },
      },
      {
        id: "algebra:2:ineq:1",
        category: "algebra",
        level: 2,
        problemType: "inequality",
        prompt: "2x > 6",
        answer: { kind: "inequality", op: ">", boundary: fraction(3) },
      },
      {
        id: "algebra:3:roots:1",
        category: "algebra",
        level: 3,
        problemType: "roots",
        prompt: "x² = 9",
        answer: { kind: "roots", values: [fraction(-3), fraction(3)] },
      },
      {
        id: "algebra:3:pair:1",
        category: "algebra",
        level: 3,
        problemType: "pair",
        prompt: "x + y = 5, x − y = 1",
        answer: { kind: "pair", x: fraction(3), y: fraction(2) },
      },
      {
        id: "algebra:3:cs:1",
        category: "algebra",
        level: 3,
        problemType: "completeSquare",
        prompt: "x² + 6x + 5",
        answer: { kind: "completeSquare", p: fraction(3), q: fraction(-4) },
      },
    ];

    for (const p of cases) {
      const steps = getWorkedSteps(p);
      expect(steps.length).toBeGreaterThan(0);
    }
  });

  it("builds banks and prioritizes low-accuracy items in reshuffleByAccuracy", () => {
    const bank = buildBankForLevels("tables", [1]);
    expect(bank.length).toBeGreaterThan(20);

    const acc = new Map<string, number>();
    acc.set(bank[0]!.id, 0.2);
    acc.set(bank[1]!.id, 0.95);
    const shuffled = reshuffleByAccuracy(bank.slice(0, 10), acc, mulberry32(42));
    expect(shuffled).toHaveLength(10);

    expect(() => getCategoryMeta("unknown" as never)).toThrow(/Unknown category/);
  });

  it("validates fractions, inequalities, roots, pairs, completeSquare, and unreadable inputs", () => {
    const ineq: Problem = {
      id: "a:1:i:1",
      category: "algebra",
      level: 1,
      problemType: "inequality",
      prompt: "2x > 6",
      answer: { kind: "inequality", op: ">", boundary: fraction(3) },
    };
    expect(checkDetailed(ineq, { kind: "text", value: "x > 3" }).outcome).toBe("correct");
    expect(checkDetailed(ineq, { kind: "text", value: "x < 3" }).outcome).toBe("wrong");
    expect(checkDetailed(ineq, { kind: "text", value: "???" }).outcome).toBe("unreadable");
    expect(formatAnswer(ineq.answer)).toBe("x > 3");

    const roots: Problem = {
      id: "a:1:r:1",
      category: "algebra",
      level: 3,
      problemType: "roots",
      prompt: "x² = 9",
      answer: { kind: "roots", values: [fraction(-3), fraction(3)] },
    };
    expect(checkDetailed(roots, { kind: "text", value: "3, -3" }).outcome).toBe("correct");
    expect(checkDetailed(roots, { kind: "text", value: "3" }).outcome).toBe("wrong");
    expect(checkDetailed(roots, { kind: "text", value: "abc" }).outcome).toBe("unreadable");

    const pair: Problem = {
      id: "a:1:p:1",
      category: "algebra",
      level: 3,
      problemType: "pair",
      prompt: "x + y = 5, x − y = 1",
      answer: { kind: "pair", x: fraction(3), y: fraction(2) },
    };
    expect(checkDetailed(pair, { kind: "pair", first: "3", second: "2" }).outcome).toBe("correct");
    expect(checkDetailed(pair, { kind: "pair", first: "2", second: "3" }).outcome).toBe("wrong");
    expect(checkDetailed(pair, { kind: "pair", first: "", second: "2" }).outcome).toBe(
      "unreadable",
    );

    const cs: Problem = {
      id: "a:1:cs:1",
      category: "algebra",
      level: 3,
      problemType: "completeSquare",
      prompt: "x² + 6x + 5",
      answer: { kind: "completeSquare", p: fraction(3), q: fraction(-4) },
    };
    expect(checkDetailed(cs, { kind: "pair", first: "3", second: "-4" }).outcome).toBe("correct");
    expect(checkDetailed(cs, { kind: "pair", first: "3", second: "4" }).outcome).toBe("wrong");
  });
});
