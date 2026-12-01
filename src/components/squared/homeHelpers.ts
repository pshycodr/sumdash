import type { CategoryId } from "@/engine";

export const SUBJECT_TABS: readonly { id: CategoryId; label: string }[] = [
  { id: "tables", label: "Tables" },
  { id: "mixed", label: "Mixed" },
  { id: "big", label: "Big" },
  { id: "bodmas", label: "BODMAS" },
  { id: "algebra", label: "Algebra" },
];

export const TABLE_DECADES = [
  { level: 1, label: "11–19", start: 11 },
  { level: 2, label: "21–29", start: 21 },
  { level: 3, label: "31–39", start: 31 },
  { level: 4, label: "41–49", start: 41 },
  { level: 5, label: "51–59", start: 51 },
  { level: 6, label: "61–69", start: 61 },
  { level: 7, label: "71–79", start: 71 },
  { level: 8, label: "81–89", start: 81 },
  { level: 9, label: "91–99", start: 91 },
] as const;

export const TABLE_MULTIPLIERS = [2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

const LEVEL_EXAMPLES: Record<CategoryId, readonly string[]> = {
  tables: [
    "14 × 6",
    "23 × 7",
    "34 × 8",
    "46 × 5",
    "53 × 9",
    "64 × 4",
    "72 × 8",
    "85 × 6",
    "94 × 7",
  ],
  mixed: ["48 + 37", "84 − 29", "63 ÷ 7", "76 + 58"],
  big: ["124 × 6", "418 + 275", "842 − 369"],
  bodmas: ["4 + 3 × 5", "(8 + 4) × 3", "24 ÷ (6 − 2) + 5", "3² + 4 × (7 − 2)"],
  algebra: ["Expand: 3(x + 4)", "Solve: 4x − 5 = 11", "Solve: x² − 5x + 6 = 0", "x² + 6x + 5"],
};

export function getLevelExample(category: CategoryId, level: number): string {
  const list = LEVEL_EXAMPLES[category];
  return list[Math.max(0, Math.min(list.length - 1, level - 1))] ?? "";
}

export function getDecadeNumbers(decadeLevel: number): number[] {
  const start = (decadeLevel - 1) * 10 + 11;
  return Array.from({ length: 9 }, (_, i) => start + i);
}
