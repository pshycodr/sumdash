import type { FactStat } from "@/components/squared/SqTableGrid";
import { addDaysToLocalDate, type AttemptRecord } from "./index";

export type WeakFact = {
  key: string;
  a: number;
  b: number;
  medianMs: number | null;
  wrongCount: number;
  total: number;
  problemId: string;
};

export type WeeklyMedianPoint = {
  weekIndex: number;
  weekStart: string;
  medianMs: number | null;
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

export function computeTableFacts(attempts: readonly AttemptRecord[]): {
  factMap: Map<string, FactStat>;
  weakFacts: WeakFact[];
} {
  const grouped = new Map<
    string,
    { a: number; b: number; times: number[]; wrong: number; total: number; problemId: string }
  >();

  for (const a of attempts) {
    if (!a.problemId.startsWith("tables:")) continue;
    const gen = a.problemId.split(":")[2] ?? "";
    const key = gen.replace("tables-", "");
    const [aStr, bStr] = key.split("x");
    const first = Number(aStr);
    const second = Number(bStr);
    if (!Number.isFinite(first) || !Number.isFinite(second)) continue;

    const cur = grouped.get(key) ?? {
      a: first,
      b: second,
      times: [],
      wrong: 0,
      total: 0,
      problemId: a.problemId,
    };
    cur.total += 1;
    if (a.result === "correct") {
      cur.times.push(a.timeMs);
    } else if (a.result === "wrong" || a.result === "timeout") {
      cur.wrong += 1;
    }
    grouped.set(key, cur);
  }

  const factMap = new Map<string, FactStat>();
  const weakFacts: WeakFact[] = [];

  for (const [key, g] of grouped) {
    const med = median(g.times);
    const wrongRate = g.total > 0 ? g.wrong / g.total : 0;
    const isWeak = g.total >= 2 && (wrongRate >= 0.34 || (med !== null && med >= 4500));

    let level: FactStat["level"] = "none";
    if (g.total > 0) {
      if (med === null || med > 4500 || wrongRate >= 0.4) level = "1";
      else if (med > 2800) level = "2";
      else if (med > 1600) level = "3";
      else level = "4";
    }

    factMap.set(key, { level, medianMs: med, weak: isWeak });

    if (isWeak) {
      weakFacts.push({
        key,
        a: g.a,
        b: g.b,
        medianMs: med,
        wrongCount: g.wrong,
        total: g.total,
        problemId: g.problemId,
      });
    }
  }

  weakFacts.sort((x, y) => {
    const xRate = x.wrongCount / Math.max(1, x.total);
    const yRate = y.wrongCount / Math.max(1, y.total);
    if (yRate !== xRate) return yRate - xRate;
    return (y.medianMs ?? 99999) - (x.medianMs ?? 99999);
  });

  return { factMap, weakFacts: weakFacts.slice(0, 8) };
}

export function computeWeeklyMedians(
  attempts: readonly AttemptRecord[],
  todayLocalDate: string,
  weeks = 12,
): WeeklyMedianPoint[] {
  const byDate = new Map<string, number[]>();
  for (const a of attempts) {
    if (a.result === "skipped") continue;
    const list = byDate.get(a.localDate) ?? [];
    list.push(a.timeMs);
    byDate.set(a.localDate, list);
  }

  const result: WeeklyMedianPoint[] = [];
  for (let w = 0; w < weeks; w++) {
    const startOffset = -(weeks - 1 - w) * 7 - 6;
    const weekStart = addDaysToLocalDate(todayLocalDate, startOffset);
    const times: number[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDaysToLocalDate(weekStart, d);
      const dayTimes = byDate.get(date);
      if (dayTimes) times.push(...dayTimes);
    }
    result.push({
      weekIndex: w,
      weekStart,
      medianMs: median(times),
    });
  }
  return result;
}
