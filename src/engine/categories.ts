import type { CategoryId } from "./types";

export type CategoryMeta = {
  id: CategoryId;
  name: string;
  description: string;
  levels: readonly { level: number; label: string }[];
};

export const CATEGORIES: readonly CategoryMeta[] = [
  {
    id: "tables",
    name: "Tables",
    description: "Two-digit × single-digit multiplication by decade",
    levels: [
      { level: 1, label: "11–19" },
      { level: 2, label: "21–29" },
      { level: 3, label: "31–39" },
      { level: 4, label: "41–49" },
      { level: 5, label: "51–59" },
      { level: 6, label: "61–69" },
      { level: 7, label: "71–79" },
      { level: 8, label: "81–89" },
      { level: 9, label: "91–99" },
    ],
  },
  {
    id: "mixed",
    name: "Mixed Arithmetic",
    description: "Products, squares, division, and missing factors",
    levels: [
      { level: 1, label: "Up to 19" },
      { level: 2, label: "Up to 29" },
      { level: 3, label: "Up to 49" },
      { level: 4, label: "Up to 99" },
    ],
  },
  {
    id: "big",
    name: "Big Numbers",
    description: "Mental math with numbers from 101 to 150",
    levels: [
      { level: 1, label: "101–129" },
      { level: 2, label: "101–150" },
    ],
  },
  {
    id: "bodmas",
    name: "BODMAS",
    description: "Nested brackets, order of operations, and powers",
    levels: [
      { level: 1, label: "Stage 1" },
      { level: 2, label: "Stage 2" },
      { level: 3, label: "Stage 3" },
      { level: 4, label: "Stage 4" },
    ],
  },
  {
    id: "algebra",
    name: "Algebra",
    description: "Equations, expanding, factorising, and quadratics",
    levels: [
      { level: 1, label: "Simple" },
      { level: 2, label: "Medium" },
      { level: 3, label: "Tough" },
    ],
  },
];

export function getCategoryMeta(id: CategoryId): CategoryMeta {
  const found = CATEGORIES.find((c) => c.id === id);
  if (!found) {
    throw new Error(`Unknown category: ${id}`);
  }
  return found;
}
