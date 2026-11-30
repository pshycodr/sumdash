import type { Fraction } from "mathjs";

export type CategoryId = "tables" | "mixed" | "big" | "bodmas" | "algebra";

export type Answer =
  | { kind: "number"; value: Fraction }
  | { kind: "pair"; x: Fraction; y: Fraction }
  | { kind: "roots"; values: Fraction[] }
  | { kind: "inequality"; op: "<" | ">" | "<=" | ">="; boundary: Fraction }
  | {
      kind: "expression";
      target: string;
      rule: "expanded" | "simplified" | "factorised";
    }
  | { kind: "completeSquare"; p: Fraction; q: Fraction };

export type Problem = {
  id: string; // category:level:generatorId:seed
  category: CategoryId;
  level: number;
  problemType: string;
  prompt: string;
  answer: Answer;
};

export type CheckOutcome = "correct" | "wrong" | "unreadable";

export type CheckResult = {
  outcome: CheckOutcome;
  reason?: string;
};

export type ProblemInput =
  | { kind: "text"; value: string }
  | { kind: "pair"; first: string; second: string };
