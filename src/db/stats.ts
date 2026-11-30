import type { CategoryId } from "@/engine";
import { addDaysToLocalDate, type AttemptRecord, type SessionRecord } from "./index";

export type TypeBreakdownItem = {
  problemType: string;
  total: number;
  correct: number;
  accuracy: number;
  avgTimeMs: number;
};

export type SessionReport = {
  totalPresented: number;
  totalAnswered: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number;
  avgTimeMs: number;
  medianTimeMs: number;
  fastestTimeMs: number;
  slowestTimeMs: number;
  avgCorrectTimeMs: number | null;
  avgWrongTimeMs: number | null;
  durationMs: number;
  perQuestion: Array<{
    index: number;
    timeMs: number;
    result: AttemptRecord["result"];
    isWrong: boolean;
  }>;
  typeBreakdown: TypeBreakdownItem[];
  wrongAttempts: AttemptRecord[];
};

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((s, v) => s + v, 0) / values.length);
}

export function computeSessionReport(
  session: SessionRecord | undefined,
  attempts: AttemptRecord[],
): SessionReport {
  const totalPresented = attempts.length;
  const correctAttempts = attempts.filter((a) => a.result === "correct");
  const wrongAttempts = attempts.filter((a) => a.result === "wrong" || a.result === "timeout");
  const skippedAttempts = attempts.filter((a) => a.result === "skipped");

  const correct = correctAttempts.length;
  const wrong = wrongAttempts.length;
  const skipped = skippedAttempts.length;
  const totalAnswered = correct + wrong;
  const accuracy = totalPresented > 0 ? correct / totalPresented : 0;

  const times = attempts.map((a) => a.timeMs);
  const avgTimeMs = average(times);
  const medianTimeMs = median(times);
  const fastestTimeMs = times.length > 0 ? Math.min(...times) : 0;
  const slowestTimeMs = times.length > 0 ? Math.max(...times) : 0;

  const avgCorrectTimeMs =
    correctAttempts.length > 0 ? average(correctAttempts.map((a) => a.timeMs)) : null;
  const avgWrongTimeMs =
    wrongAttempts.length > 0 ? average(wrongAttempts.map((a) => a.timeMs)) : null;

  const durationMs =
    session?.endedAt && session.startedAt
      ? Math.max(0, session.endedAt - session.startedAt)
      : times.reduce((s, t) => s + t, 0);

  const perQuestion = attempts.map((a, idx) => ({
    index: idx + 1,
    timeMs: a.timeMs,
    result: a.result,
    isWrong: a.result === "wrong" || a.result === "timeout",
  }));

  const byType = new Map<string, AttemptRecord[]>();
  for (const a of attempts) {
    const list = byType.get(a.problemType) ?? [];
    list.push(a);
    byType.set(a.problemType, list);
  }

  const typeBreakdown: TypeBreakdownItem[] = Array.from(byType.entries()).map(
    ([problemType, list]) => {
      const c = list.filter((a) => a.result === "correct").length;
      return {
        problemType,
        total: list.length,
        correct: c,
        accuracy: list.length > 0 ? c / list.length : 0,
        avgTimeMs: average(list.map((a) => a.timeMs)),
      };
    },
  );

  return {
    totalPresented,
    totalAnswered,
    correct,
    wrong,
    skipped,
    accuracy,
    avgTimeMs,
    medianTimeMs,
    fastestTimeMs,
    slowestTimeMs,
    avgCorrectTimeMs,
    avgWrongTimeMs,
    durationMs,
    perQuestion,
    typeBreakdown,
    wrongAttempts,
  };
}

export function groupAnsweredByDate(attempts: readonly AttemptRecord[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const a of attempts) {
    if (a.result === "skipped") continue;
    counts.set(a.localDate, (counts.get(a.localDate) ?? 0) + 1);
  }
  return counts;
}

export function computeStreaks(
  attempts: readonly AttemptRecord[],
  dailyGoal: number,
  todayLocalDate: string,
): {
  currentStreak: number;
  longestStreak: number;
  todayAnswered: number;
  todayQualified: boolean;
} {
  const counts = groupAnsweredByDate(attempts);
  const todayAnswered = counts.get(todayLocalDate) ?? 0;
  const todayQualified = todayAnswered >= dailyGoal;

  // Current streak: start from today if qualified, otherwise from yesterday
  let currentStreak = 0;
  let cursor = todayQualified ? todayLocalDate : addDaysToLocalDate(todayLocalDate, -1);

  while ((counts.get(cursor) ?? 0) >= dailyGoal) {
    currentStreak++;
    cursor = addDaysToLocalDate(cursor, -1);
  }

  // Longest streak across all qualifying dates
  const qualifyingDates = Array.from(counts.entries())
    .filter(([, count]) => count >= dailyGoal)
    .map(([date]) => date)
    .sort();

  let longestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  for (const date of qualifyingDates) {
    if (prevDate && addDaysToLocalDate(prevDate, 1) === date) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = date;
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    todayAnswered,
    todayQualified,
  };
}

export type HeatmapDay = {
  localDate: string;
  answered: number;
  correct: number;
  accuracy: number;
  avgTimeMs: number;
  qualifies: boolean;
  attempts: AttemptRecord[];
};

export function buildHeatmap(
  attempts: readonly AttemptRecord[],
  dailyGoal: number,
  todayLocalDate: string,
  days = 84,
): HeatmapDay[] {
  const byDate = new Map<string, AttemptRecord[]>();
  for (const a of attempts) {
    const list = byDate.get(a.localDate) ?? [];
    list.push(a);
    byDate.set(a.localDate, list);
  }

  const result: HeatmapDay[] = [];
  for (let offset = -(days - 1); offset <= 0; offset++) {
    const localDate = addDaysToLocalDate(todayLocalDate, offset);
    const dayAttempts = byDate.get(localDate) ?? [];
    const answered = dayAttempts.filter((a) => a.result !== "skipped").length;
    const correct = dayAttempts.filter((a) => a.result === "correct").length;
    const total = dayAttempts.length;
    result.push({
      localDate,
      answered,
      correct,
      accuracy: total > 0 ? correct / total : 0,
      avgTimeMs: average(dayAttempts.map((a) => a.timeMs)),
      qualifies: answered >= dailyGoal,
      attempts: dayAttempts,
    });
  }
  return result;
}

export type CategoryLevelStat = {
  category: CategoryId;
  level: number;
  total: number;
  correct: number;
  accuracy: number;
  medianTimeMs: number;
  bestSessionAccuracy: number | null;
};

export function computeCategoryLevelStats(
  sessions: readonly SessionRecord[],
  attempts: readonly AttemptRecord[],
): CategoryLevelStat[] {
  const sessionMap = new Map(sessions.map((s) => [s.id, s]));
  const grouped = new Map<string, AttemptRecord[]>();
  const sessionAccuracies = new Map<string, number[]>();

  const attemptsBySession = new Map<string, AttemptRecord[]>();
  for (const a of attempts) {
    const list = attemptsBySession.get(a.sessionId) ?? [];
    list.push(a);
    attemptsBySession.set(a.sessionId, list);

    // Parse category:level from problemId ("category:level:generatorId:seed")
    const [cat, lvlStr] = a.problemId.split(":");
    const lvl = Number(lvlStr);
    if (!cat || !Number.isFinite(lvl)) continue;
    const key = `${cat}:${lvl}`;
    const gList = grouped.get(key) ?? [];
    gList.push(a);
    grouped.set(key, gList);
  }

  for (const [sid, list] of attemptsBySession) {
    const sess = sessionMap.get(sid);
    if (!sess || sess.status !== "completed" || list.length === 0) continue;
    const acc = list.filter((a) => a.result === "correct").length / list.length;
    for (const lvl of sess.levels) {
      const key = `${sess.category}:${lvl}`;
      const arr = sessionAccuracies.get(key) ?? [];
      arr.push(acc);
      sessionAccuracies.set(key, arr);
    }
  }

  const stats: CategoryLevelStat[] = [];
  for (const [key, list] of grouped) {
    const [cat, lvlStr] = key.split(":");
    const level = Number(lvlStr);
    const correct = list.filter((a) => a.result === "correct").length;
    const bests = sessionAccuracies.get(key);
    stats.push({
      category: cat as CategoryId,
      level,
      total: list.length,
      correct,
      accuracy: list.length > 0 ? correct / list.length : 0,
      medianTimeMs: median(list.map((a) => a.timeMs)),
      bestSessionAccuracy: bests && bests.length > 0 ? Math.max(...bests) : null,
    });
  }

  return stats.sort((a, b) =>
    a.category === b.category ? a.level - b.level : a.category.localeCompare(b.category),
  );
}
