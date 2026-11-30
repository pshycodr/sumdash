import { generateAlgebraProblem } from "./generators/algebra";
import { generateBigProblem } from "./generators/big";
import { generateBodmasProblem } from "./generators/bodmas";
import { generateMixedProblem } from "./generators/mixed";
import { buildTablesBank, generateTablesProblem } from "./generators/tables";
import { mulberry32, type Rng } from "./rng";
import type { CategoryId, Problem } from "./types";

export const DEFAULT_BANK_SIZE = 300;

const CATEGORY_SEED_OFFSET: Record<CategoryId, number> = {
  tables: 1000,
  mixed: 20000,
  big: 40000,
  bodmas: 60000,
  algebra: 80000,
};

export function generateProblem(category: CategoryId, level: number, seed: number): Problem {
  const rng = mulberry32(seed);
  switch (category) {
    case "tables":
      return generateTablesProblem(rng, level, seed);
    case "mixed":
      return generateMixedProblem(rng, level, seed);
    case "big":
      return generateBigProblem(rng, level, seed);
    case "bodmas":
      return generateBodmasProblem(rng, level, seed);
    case "algebra":
      return generateAlgebraProblem(rng, level, seed);
  }
}

export function buildBank(
  category: CategoryId,
  level: number,
  size = DEFAULT_BANK_SIZE,
): Problem[] {
  if (category === "tables") {
    const rng = mulberry32(CATEGORY_SEED_OFFSET.tables + level * 97);
    return rng.shuffle(buildTablesBank(level));
  }

  const baseSeed = CATEGORY_SEED_OFFSET[category] + level * 1000;
  const problems: Problem[] = [];
  const seenPrompts = new Set<string>();
  let offset = 1;

  while (problems.length < size && offset < size * 20) {
    const seed = baseSeed + offset;
    offset++;
    const p = generateProblem(category, level, seed);
    if (seenPrompts.has(p.prompt)) continue;
    seenPrompts.add(p.prompt);
    problems.push(p);
  }

  return problems;
}

export function buildBankForLevels(category: CategoryId, levels: number[]): Problem[] {
  const all: Problem[] = [];
  for (const lvl of levels) {
    all.push(...buildBank(category, lvl));
  }
  return all;
}

/**
 * Reshuffles a bank when exhausted, preferring problems with lower recent accuracy.
 */
export function reshuffleByAccuracy(
  bank: readonly Problem[],
  accuracyById: ReadonlyMap<string, number>,
  rng: Rng,
): Problem[] {
  const shuffled = rng.shuffle(bank);
  return shuffled.sort((a, b) => {
    const accA = accuracyById.get(a.id) ?? 0.5;
    const accB = accuracyById.get(b.id) ?? 0.5;
    return accA - accB;
  });
}
