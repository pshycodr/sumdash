import { frac } from "../math";
import type { Rng } from "../rng";
import type { Problem } from "../types";

export const TABLES_LEVEL_COUNT = 9;

export function getTablesNumbersForLevel(level: number): number[] {
  if (level < 1 || level > TABLES_LEVEL_COUNT) {
    throw new Error(`Invalid tables level: ${level}`);
  }
  if (level === 1) {
    return Array.from({ length: 9 }, (_, i) => 11 + i);
  }
  return Array.from({ length: 9 }, (_, i) => level * 10 + 1 + i);
}

export function generateTablesProblem(rng: Rng, level: number, seed = 0): Problem {
  const nums = getTablesNumbersForLevel(level);
  const a = rng.pick(nums);
  const b = rng.int(2, 10);
  return {
    id: `tables:${level}:tables-${a}x${b}:${seed}`,
    category: "tables",
    level,
    problemType: "tables",
    prompt: `${a} × ${b}`,
    answer: { kind: "number", value: frac(a * b) },
  };
}

export function buildTablesBank(level: number): Problem[] {
  const nums = getTablesNumbersForLevel(level);
  const problems: Problem[] = [];
  for (const a of nums) {
    for (let b = 2; b <= 10; b++) {
      problems.push({
        id: `tables:${level}:tables-${a}x${b}:0`,
        category: "tables",
        level,
        problemType: "tables",
        prompt: `${a} × ${b}`,
        answer: { kind: "number", value: frac(a * b) },
      });
    }
  }
  return problems;
}
