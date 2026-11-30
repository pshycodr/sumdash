import { describe, expect, it } from "vitest";
import type { AttemptRecord, SessionRecord } from "../index";
import { computeSessionReport, computeStreaks } from "../stats";

function makeAttempt(overrides: Partial<AttemptRecord> = {}): AttemptRecord {
  return {
    id: crypto.randomUUID(),
    sessionId: "s1",
    problemId: "tables:1:tables-11x2:0",
    problemType: "tables",
    prompt: "11 × 2",
    expectedDisplay: "22",
    userInput: "22",
    result: "correct",
    timeMs: 1200,
    answeredAt: 1000,
    localDate: "2026-11-30",
    ...overrides,
  };
}

describe("computeStreaks", () => {
  it("keeps streak alive if today has not qualified yet by counting from yesterday", () => {
    const attempts: AttemptRecord[] = [
      ...Array.from({ length: 20 }, () => makeAttempt({ localDate: "2026-11-29" })),
      ...Array.from({ length: 20 }, () => makeAttempt({ localDate: "2026-11-28" })),
      // Only 5 today (goal 20)
      ...Array.from({ length: 5 }, () => makeAttempt({ localDate: "2026-11-30" })),
    ];
    const res = computeStreaks(attempts, 20, "2026-11-30");
    expect(res.currentStreak).toBe(2);
    expect(res.todayQualified).toBe(false);
    expect(res.todayAnswered).toBe(5);
  });

  it("includes today when today qualifies and resets across missed days", () => {
    const attempts: AttemptRecord[] = [
      ...Array.from({ length: 20 }, () => makeAttempt({ localDate: "2026-11-26" })),
      ...Array.from({ length: 20 }, () => makeAttempt({ localDate: "2026-11-27" })),
      // 2026-11-28 missed
      ...Array.from({ length: 20 }, () => makeAttempt({ localDate: "2026-11-29" })),
      ...Array.from({ length: 22 }, () => makeAttempt({ localDate: "2026-11-30" })),
    ];
    const res = computeStreaks(attempts, 20, "2026-11-30");
    expect(res.currentStreak).toBe(2);
    expect(res.longestStreak).toBe(2);
    expect(res.todayQualified).toBe(true);
  });

  it("does not count skipped questions toward the daily goal", () => {
    const attempts: AttemptRecord[] = [
      ...Array.from({ length: 15 }, () =>
        makeAttempt({ localDate: "2026-11-30", result: "correct" }),
      ),
      ...Array.from({ length: 10 }, () =>
        makeAttempt({ localDate: "2026-11-30", result: "skipped" }),
      ),
    ];
    const res = computeStreaks(attempts, 20, "2026-11-30");
    expect(res.todayAnswered).toBe(15);
    expect(res.todayQualified).toBe(false);
  });
});

describe("computeSessionReport", () => {
  it("computes accuracy over all presented questions including skipped", () => {
    const session: SessionRecord = {
      id: "s1",
      startedAt: 1000,
      endedAt: 11000,
      category: "mixed",
      levels: [1],
      mode: "fixed",
      targetCount: 4,
      timeLimitMs: null,
      status: "completed",
    };
    const attempts: AttemptRecord[] = [
      makeAttempt({ result: "correct", timeMs: 1000 }),
      makeAttempt({ result: "correct", timeMs: 3000 }),
      makeAttempt({ result: "wrong", timeMs: 2000 }),
      makeAttempt({ result: "skipped", timeMs: 4000 }),
    ];
    const report = computeSessionReport(session, attempts);
    expect(report.totalPresented).toBe(4);
    expect(report.totalAnswered).toBe(3);
    expect(report.correct).toBe(2);
    expect(report.wrong).toBe(1);
    expect(report.skipped).toBe(1);
    expect(report.accuracy).toBe(0.5);
    expect(report.avgCorrectTimeMs).toBe(2000);
    expect(report.avgWrongTimeMs).toBe(2000);
    expect(report.fastestTimeMs).toBe(1000);
    expect(report.slowestTimeMs).toBe(4000);
    expect(report.durationMs).toBe(10000);
  });
});
