import { beforeEach, describe, expect, it } from "vitest";
import v1Backup from "./fixtures/v1-backup.json";
import {
  abandonSession,
  completeSessionWithAttempts,
  createSession,
  exportDatabaseBackup,
  getActiveSession,
  getAllAttempts,
  getAllSessions,
  getSessionWithAttempts,
  importDatabaseBackup,
  resetDatabase,
  saveAttempt,
} from "../index";
import { extractSelectColumnOrder, mapRowToArray } from "../sqliteProxy";

describe("Database persistence, crash recovery, and backup", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("maps SQLite row objects in exact SELECT column order", () => {
    const sql = 'select "id", "started_at", "ended_at", "category" from "sessions" where "id" = ?';
    const order = extractSelectColumnOrder(sql);
    expect(order).toEqual(["id", "started_at", "ended_at", "category"]);
    const mapped = mapRowToArray(
      { category: "tables", id: "s1", ended_at: null, started_at: 1000 },
      order,
    );
    expect(mapped).toEqual(["s1", 1000, null, "tables"]);
  });

  it("writes a finished session and all its attempts in a single transaction", async () => {
    await createSession({
      id: "sess-batch",
      startedAt: 1000,
      category: "tables",
      levels: [1],
      mode: "fixed",
      targetCount: 2,
      timeLimitMs: null,
    });

    await completeSessionWithAttempts(
      "sess-batch",
      [
        {
          id: "att-b1",
          sessionId: "sess-batch",
          problemId: "tables:1:tables-2x3:0",
          problemType: "tables",
          prompt: "2 × 3",
          expectedDisplay: "6",
          userInput: "6",
          result: "correct",
          timeMs: 800,
          answeredAt: 1800,
          localDate: "2026-12-03",
        },
        {
          id: "att-b2",
          sessionId: "sess-batch",
          problemId: "tables:1:tables-4x5:0",
          problemType: "tables",
          prompt: "4 × 5",
          expectedDisplay: "20",
          userInput: "20",
          result: "correct",
          timeMs: 900,
          answeredAt: 2700,
          localDate: "2026-12-03",
        },
      ],
      3000,
    );

    const { session, attempts } = await getSessionWithAttempts("sess-batch");
    expect(session?.status).toBe("completed");
    expect(session?.endedAt).toBe(3000);
    expect(attempts).toHaveLength(2);
    expect(attempts.map((a) => a.id)).toEqual(["att-b1", "att-b2"]);
  });

  it("recovers an active session with saved attempts", async () => {
    await createSession({
      id: "sess-crash",
      startedAt: 1000,
      category: "tables",
      levels: [1],
      mode: "fixed",
      targetCount: 10,
      timeLimitMs: null,
    });

    await saveAttempt({
      id: "att-1",
      sessionId: "sess-crash",
      problemId: "tables:1:tables-11x2:0",
      problemType: "tables",
      prompt: "11 × 2",
      expectedDisplay: "22",
      userInput: "22",
      result: "correct",
      timeMs: 950,
      answeredAt: 2000,
      localDate: "2026-11-30",
    });

    const recovered = await getActiveSession();
    expect(recovered).not.toBeNull();
    expect(recovered?.session.id).toBe("sess-crash");
    expect(recovered?.attemptCount).toBe(1);

    await abandonSession("sess-crash");
    const afterAbandon = await getActiveSession();
    expect(afterAbandon).toBeNull();
  });

  it("exports and imports all sessions and attempts faithfully", async () => {
    await createSession({
      id: "sess-1",
      startedAt: 1000,
      category: "algebra",
      levels: [1, 2],
      mode: "endless",
      targetCount: null,
      timeLimitMs: 30000,
    });
    await saveAttempt({
      id: "att-1",
      sessionId: "sess-1",
      problemId: "algebra:1:s1:1",
      problemType: "linear-equation",
      prompt: "Solve: x + 2 = 5",
      expectedDisplay: "3",
      userInput: "3",
      result: "correct",
      timeMs: 1400,
      answeredAt: 2400,
      localDate: "2026-11-30",
    });

    const exported = await exportDatabaseBackup();
    const json = JSON.stringify(exported);

    await resetDatabase();
    expect(await getAllSessions()).toHaveLength(0);
    expect(await getAllAttempts()).toHaveLength(0);

    const imported = await importDatabaseBackup(json);
    expect(imported.sessionsCount).toBe(1);
    expect(imported.attemptsCount).toBe(1);
    const { session, attempts } = await getSessionWithAttempts("sess-1");
    expect(session?.category).toBe("algebra");
    expect(attempts[0]?.userInput).toBe("3");
  });

  it("imports a v1 backup fixture from main without losing data", async () => {
    const imported = await importDatabaseBackup(JSON.stringify(v1Backup));
    expect(imported.sessionsCount).toBe(2);
    expect(imported.attemptsCount).toBe(5);
    const tables = await getSessionWithAttempts("v1-sess-tables");
    expect(tables.session?.status).toBe("completed");
    const allAttempts = await getAllAttempts();
    expect(allAttempts.find((a) => a.id === "v1-att-4")?.userInput).toBe("x = 5, y = 4");
  });
});
